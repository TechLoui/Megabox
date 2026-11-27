import fs from "node:fs";
import path from "node:path";
import { buildAnalyticsInsights, insightsRange } from "../src/analytics/v2";

// Explicitly fictional, deterministic data for documentation, local UI review
// and PHP/Node contract comparison. This script never creates a provider.
const now=Date.parse("2026-11-27T15:00:00Z");
const views:any[]=[],events:any[]=[],leads:any[]=[],bins:any[]=[];
const cities=[
  {city:"Goiânia",state:"GO",lat:-16.7,lon:-49.3,page:"/paletes-em-goiania"},
  {city:"São Paulo",state:"SP",lat:-23.5,lon:-46.6,page:"/paletes-em-sao-paulo"},
  {city:"Curitiba",state:"PR",lat:-25.4,lon:-49.3,page:"/paletes-em-curitiba"},
  {city:"Belo Horizonte",state:"MG",lat:-19.9,lon:-43.9,page:"/paletes-em-belo-horizonte"},
  {city:"Brasília",state:"DF",lat:-15.8,lon:-47.9,page:"/paletes-em-brasilia"},
  {city:"Recife",state:"PE",lat:-8.1,lon:-34.9,page:"/paletes-em-recife"},
  {city:"Manaus",state:"AM",lat:-3.1,lon:-60,page:"/paletes-em-manaus"},
  {city:"Porto Alegre",state:"RS",lat:-30.0,lon:-51.2,page:"/paletes-em-porto-alegre"}
];
for(let index=0;index<24;index++) {
  const city=cities[index%cities.length],started=now-(index%7)*86400000-(index+1)*360000;
  const sessionId="fictional_session_"+index,anonId="fictional_visitor_"+(index%18),pageViewId="fictional_view_"+index;
  const device=index%3===0?"desktop":"mobile",day=new Date(started).toISOString().slice(0,10);
  const visitorGeo={country:"BR",state:city.state,city:city.city,lat:city.lat,lon:city.lon,source:"dbip-city-lite",approximate:true};
  const metadata={trackingVersion:2,device,anonId,sessionId,visitorGeo,utmSource:index%3===0?"google":index%3===1?"instagram":"",utmMedium:index%3===0?"cpc":index%3===1?"social":"",utmCampaign:index%3===0?"paletes-exemplo":"",landingPage:city.page};
  views.push({id:pageViewId,pageViewId,page:city.page,ts:started,day,viewSeen:true,durationMeasured:true,durationMs:12000+index*2300,scrollMeasured:true,scrollPercent:[25,50,75,100][index%4],lastActivityAt:started+100000,previousPage:"",...metadata});
  bins.push({page:city.page,device,day,hits:3+index,counts:{"20_10":3+index},gridW:60,gridH:40});
  if(index%4===0) {
    const quoteView="fictional_quote_view_"+index,eventId="fictional_quote_event_"+index;
    views.push({id:quoteView,pageViewId:quoteView,page:"/",ts:started+60000,day,viewSeen:true,durationMeasured:true,durationMs:45000,scrollMeasured:true,scrollPercent:100,lastActivityAt:started+120000,previousPage:city.page,quoteSourcePage:city.page,...metadata});
    const base={page:"/",pageViewId:quoteView,ts:started+90000,day,previousPage:city.page,quoteSourcePage:city.page,...metadata};
    events.push({id:eventId+"_cta",eventId:eventId+"_cta",type:"quote_cta_click",...base},{id:eventId+"_start",eventId:eventId+"_start",type:"quote_form_start",...base},{id:"v2_"+eventId,eventId,type:"quote_form_submit",...base},{id:eventId+"_whatsapp",eventId:eventId+"_whatsapp",type:"quote_form_whatsapp_click",...base});
    leads.push({id:"v2_"+eventId,leadType:"quote_form_submit",leadCity:city.city,leadState:city.state,...base});
  }
}
events.push({id:"fictional_legacy_view",type:"page_view",page:"/catalogo",device:"desktop",ts:now-7200000,day:"2026-11-27",anonId:"fictional_legacy_visitor",sessionId:"fictional_legacy_session"},{id:"fictional_legacy_quote",type:"quote_form_submit",page:"/",device:"desktop",ts:now-7100000,day:"2026-11-27",sessionId:"fictional_legacy_session"});
leads.push({id:"fictional_legacy_lead",leadType:"quote_form_submit",page:"/",device:"desktop",ts:now-7100000,day:"2026-11-27",sessionId:"fictional_legacy_session",leadCity:"Campinas",leadState:"SP"});
const fixture={fictional:true,now,query:{fromDay:"2026-11-21",toDay:"2026-11-27"},input:{views,events,leads,bins}};
const result=buildAnalyticsInsights(fixture.input,insightsRange(fixture.query,now),now);
const target=path.resolve(__dirname,"../../docs/analytics");
fs.mkdirSync(target,{recursive:true});
fs.writeFileSync(path.join(target,"insights-fixture.json"),JSON.stringify(fixture,null,2)+"\n");
fs.writeFileSync(path.join(target,"insights-example.json"),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({fictional:true,views:result.totals.pageViews,quotes:result.totals.quoteSubmits,geographyRows:result.geography.length,files:["docs/analytics/insights-fixture.json","docs/analytics/insights-example.json"]}));
