import {createHash} from "node:crypto";
import {FieldValue} from "firebase-admin/firestore";
import {AnalyticsInputError,analyticsPage} from "./v2";

/** Explicit quotation requests remain collectable without behavioural tracking. */
export async function recordLeadOnly(db:any,body:any,leadPayload:Record<string,unknown>,now=Date.now()) {
  const allowed=new Set(["privacyMode","type","eventId","page","lead","itemId","itemType","itemName"]);
  if(!body||typeof body!=="object"||Array.isArray(body)||body.privacyMode!=="lead_only"||body.type!=="quote_form_submit"||Object.keys(body).some(key=>!allowed.has(key)))throw new AnalyticsInputError("invalid_lead_only_request");
  if(Buffer.byteLength(JSON.stringify(body),"utf8")>16384)throw new AnalyticsInputError("analytics_payload_too_large",413);
  if(typeof body.eventId!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(body.eventId))throw new AnalyticsInputError("invalid_eventId");
  const page=analyticsPage(body.page);if(!page)throw new AnalyticsInputError("invalid_analytics_page");
  if(!body.lead||typeof body.lead!=="object"||Array.isArray(body.lead)||!["leadName","leadCompany","leadPhone","leadEmail"].some(key=>typeof leadPayload[key]==="string"&&(leadPayload[key] as string).trim()!==""))throw new AnalyticsInputError("empty_quotation_request");
  const content:Record<string,unknown>={page,...leadPayload};
  for(const [key,max]of [["itemId",200],["itemType",32],["itemName",140]] as const)if(typeof body[key]==="string"&&body[key].trim())content[key]=body[key].trim().slice(0,max);
  const canonical=Object.fromEntries(Object.entries(content).sort(([a],[b])=>a<b?-1:a>b?1:0));
  const fingerprint=createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
  const ref=db.collection("analytics_leads").doc("form_"+body.eventId);
  return db.runTransaction(async(tx:any)=>{
    const current=await tx.get(ref);
    if(current.exists){if(current.data().collectionFingerprint!==fingerprint)throw new AnalyticsInputError("lead_identity_conflict",409);return {ok:true,duplicate:true,collectionMode:"lead_only"};}
    tx.create(ref,{leadType:"quote_form_submit",collectionMode:"lead_only",collectionFingerprint:fingerprint,ts:now,day:new Date(now).toISOString().slice(0,10),...content});
    tx.set(db.collection("analytics_meta").doc("site"),{leadRevision:FieldValue.increment(1),lastLeadAt:now,updatedAt:new Date(now).toISOString()},{merge:true});
    return {ok:true,duplicate:false,collectionMode:"lead_only"};
  });
}
