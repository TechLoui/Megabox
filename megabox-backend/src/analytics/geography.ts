import { ANALYTICS_PAGES } from "./pages";
import { BRAZIL_CITIES, BRAZIL_STATES } from "./municipalities";

export type GeoBasis = "visitor" | "page" | "lead";
export type AnalyticsPlace = {country:string;state:string;city:string;lat:number|null;lon:number|null;source:string;approximate:boolean};
const key = (value:string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const states = new Map(BRAZIL_STATES.flatMap(state=>[[key(state.code),state],[key(state.name),state]] as const));
const cities = new Map(BRAZIL_CITIES.map(city=>[key(city.state)+":"+key(city.city),city]));
const text = (value:unknown,max=100) => typeof value==="string" ? value.trim().slice(0,max) : "";
const coordinate = (value:unknown,min:number,max:number) => typeof value==="number"&&Number.isFinite(value)&&value>=min&&value<=max ? value : null;
const placeName = (value:unknown) => {const name=text(value);return /^[\p{L}\p{M}\s.'()-]*$/u.test(name)?name:"";};

export function placeFromVisitor(value:unknown): AnalyticsPlace|null {
  if(!value||typeof value!=="object")return null;
  const data=value as Record<string,unknown>,country=text(data.country,2).toUpperCase();
  if(!/^[A-Z]{2}$/.test(country))return null;
  const state=country==="BR"?states.get(key(text(data.state))):null;
  const rawCity=placeName(data.city),city=state?cities.get(key(state.code)+":"+key(rawCity)):null;
  return {country,state:state?.code||"",city:city?.city||rawCity,lat:coordinate(data.lat,-90,90),lon:coordinate(data.lon,-180,180),source:"dbip-city-lite",approximate:true};
}

export function placeFromPage(page:string): AnalyticsPlace|null {
  const data=ANALYTICS_PAGES[page];
  if(!data)return null;
  if((data as Record<string,unknown>).unverifiedState)return null;
  const state=states.get(key(data.state||""));
  if(!state)return null;
  const city=cities.get(key(state.code)+":"+key(data.city||""));
  // Districts/neighborhoods with a verified UF remain useful at state level,
  // without borrowing coordinates from a same-named municipality elsewhere.
  const rawCity=placeName(data.city);
  return {country:"BR",state:state.code,city:city?.city||rawCity,lat:city?.lat??(rawCity?null:state.lat),lon:city?.lon??(rawCity?null:state.lon),source:"page",approximate:false};
}

export function placeFromLead(lead:Record<string,any>|undefined): AnalyticsPlace|null {
  if(!lead)return null;
  const state=states.get(key(text(lead.leadState||lead.state))),rawCity=placeName(lead.leadCity||lead.city);
  if(!state)return null;
  const city=cities.get(key(state.code)+":"+key(rawCity));
  // Valid state-only declarations remain state-level; an unrecognized city is
  // preserved as text without assigning a different municipality's coordinates.
  return {country:"BR",state:state.code,city:city?.city||rawCity,lat:city?.lat??(rawCity?null:state.lat),lon:city?.lon??(rawCity?null:state.lon),source:"lead_declared",approximate:false};
}

export function normalizeGeoFilter(query:Record<string,any>) {
  const basis:GeoBasis=query.geoBasis===undefined||query.geoBasis===""?"visitor":query.geoBasis;
  if(!["visitor","page","lead"].includes(basis))return null;
  const stateRaw=query.state,cityRaw=query.city;
  if(stateRaw!==undefined&&typeof stateRaw!=="string"||cityRaw!==undefined&&typeof cityRaw!=="string")return null;
  const stateValue=text(stateRaw,100),cityValue=placeName(cityRaw);
  if(stateValue&&!states.has(key(stateValue)))return null;
  if(cityRaw&&(!cityValue||String(cityRaw).length>100))return null;
  return {geoBasis:basis,state:stateValue?states.get(key(stateValue))!.code:"",city:cityValue};
}

export function matchesPlace(place:AnalyticsPlace|null,filter:{state:string;city:string}) {
  if(!filter.state&&!filter.city)return true;
  return !!place&&place.country==="BR"&&(!filter.state||place.state===filter.state)&&(!filter.city||key(place.city)===key(filter.city));
}

export function pageMetadata(page:string) { return ANALYTICS_PAGES[page]||{title:page}; }
