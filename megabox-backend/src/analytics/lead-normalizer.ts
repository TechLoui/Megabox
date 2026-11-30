import { createHash } from "node:crypto";

type Row=Record<string,any>;
const MIN_DATE=Date.UTC(2000,0,1),DAY=86400000;
const text=(value:unknown,max=200)=>typeof value==="string"?value.trim().slice(0,max):"";
const validTime=(value:number,now:number)=>Number.isFinite(value)&&value>=MIN_DATE&&value<=now+DAY;
const id=(value:unknown)=>text(value,1500);
export const publicAnalyticsId=(value:unknown)=>{
  const raw=id(value);return /^[A-Za-z0-9_-]{1,200}$/.test(raw)?raw:raw?"historical_"+createHash("sha256").update(raw).digest("hex").slice(0,32):"";
};
export function analyticsTimestamp(value:unknown,now:number):{ts:number|null;precision:string} {
  try {
    if(value instanceof Date){const ts=value.getTime();return validTime(ts,now)?{ts,precision:"millisecond"}:{ts:null,precision:"unknown"};}
    if(value&&typeof value==="object"){
      const object=value as Row;
      if(typeof object.toMillis==="function")return analyticsTimestamp(object.toMillis(),now);
      const seconds=object.seconds??object._seconds,nanos=object.nanoseconds??object._nanoseconds??0;
      if((typeof seconds==="number"||typeof seconds==="string"&&/^-?\d+$/.test(seconds))&&(typeof nanos==="number"||typeof nanos==="string"&&/^\d+$/.test(nanos))){
        const sec=Number(seconds),ns=Number(nanos),ts=Math.floor(sec*1000+ns/1000000);
        if(Number.isInteger(sec)&&Number.isInteger(ns)&&ns>=0&&ns<1000000000&&validTime(ts,now))return {ts,precision:ns?"millisecond":"second"};
      }
      return {ts:null,precision:"unknown"};
    }
    if(typeof value==="number"||typeof value==="string"&&/^\d+(?:\.\d+)?$/.test(value)){
      const number=Number(value),seconds=number<100000000000,ts=Math.round(number*(seconds?1000:1));
      return validTime(ts,now)?{ts,precision:seconds?"second":"millisecond"}:{ts:null,precision:"unknown"};
    }
    if(typeof value==="string"){
      const input=value.trim(),match=input.match(/^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2}))?$/);
      if(match){
        const calendar=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3])));
        if(calendar.getUTCFullYear()!==Number(match[1])||calendar.getUTCMonth()!==Number(match[2])-1||calendar.getUTCDate()!==Number(match[3]))return {ts:null,precision:"unknown"};
        const ts=Date.parse(input.length===10?input+"T00:00:00Z":input);
        if(validTime(ts,now))return {ts,precision:input.length===10?"day":"millisecond"};
      }
    }
  }catch{}
  return {ts:null,precision:"unknown"};
}
function ownPage(value:unknown,normalize:(value:unknown)=>string):string {
  if(typeof value!=="string")return "";
  if(value.startsWith("/"))return normalize(value);
  try {const url=new URL(value);if(["http:","https:"].includes(url.protocol)&&!url.username&&!url.password&&["grupomegabox.com","www.grupomegabox.com","grupomegabox.com.br","www.grupomegabox.com.br"].includes(url.hostname.toLowerCase()))return normalize(url.pathname);}catch{}
  return "";
}
/** A read-only, allowlisted interpretation of an existing analytics_leads document. */
export function normalizeLead(row:Row,normalizePage:(value:unknown)=>string,now:number):Row|null {
  if(!row||typeof row!=="object"||Array.isArray(row))return null;
  if(row.leadType!==undefined&&row.leadType!==""&&row.leadType!=="quote_form_submit")return null;
  let timestamp:{ts:number|null;precision:string}={ts:null,precision:"unknown"},timestampField:string|null=null;
  for(const field of ["ts","createdAt","created_at","timestamp","date","day"]){const parsed=analyticsTimestamp(row[field],now);if(parsed.ts!==null){timestamp=parsed;timestampField=field;break;}}
  let page="";for(const field of ["page","pagePath","pathname","page_url"]){page=ownPage(row[field],normalizePage);if(page)break;}
  const device=row.device==="desktop"||row.device==="mobile"?row.device:typeof row.viewportW==="number"&&Number.isFinite(row.viewportW)&&row.viewportW>0?(row.viewportW>=1024?"desktop":"mobile"):"unknown";
  const city=text(row.leadCity||row.city||row.lead?.city||row["lead.city"]||row.cidade,100),state=text(row.leadState||row.state||row.lead?.state||row["lead.state"]||row.estado,100);
  const normalized:Row={id:id(row.id),leadType:"quote_form_submit",type:"quote_form_submit",ts:timestamp.ts,page,device,leadCity:city,leadState:state,recordOrigin:"lead_record",timestampField,datePrecision:timestamp.precision};
  if(row.trackingVersion===2)normalized.trackingVersion=2;
  if(row.collectionMode==="lead_only")normalized.collectionMode="lead_only";
  for(const field of ["sessionId","anonId","pageViewId","eventId"]){const value=text(row[field],200);if(/^[A-Za-z0-9_-]{1,200}$/.test(value))normalized[field]=value;}
  for(const field of ["previousPage","landingPage","quoteSourcePage"]){const value=ownPage(row[field],normalizePage);if(value)normalized[field]=value;}
  for(const field of ["utmSource","utmMedium","utmCampaign"]){const value=text(row[field],100);if(/^[\p{L}\p{M}\p{N}_. ()-]*$/u.test(value))normalized[field]=value;}
  const ref=text(row.referrerHost,160).toLowerCase();if(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(ref))normalized.referrerHost=ref;
  if(row.visitorGeo&&typeof row.visitorGeo==="object")normalized.visitorGeo=row.visitorGeo;
  return normalized;
}
