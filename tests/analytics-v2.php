<?php
declare(strict_types=1);
require __DIR__.'/native-support.php';
$checks=0;
function av2_check(bool $condition,string $message):void {global $checks;$checks++;if(!$condition)throw new RuntimeException($message);}
function av2_reject(callable $operation,int $status,string $message):void {try{$operation();}catch(ApiError $error){av2_check($error->status===$status,$message.' (status)');return;}throw new RuntimeException($message.' was accepted');}
function av2_fixture_event(string $type,string $eventId,array $extra=[]):array {return array_replace(['trackingVersion'=>2,'type'=>$type,'eventId'=>$eventId,'pageViewId'=>'view-fixture-1','anonId'=>'visitor-fixture','sessionId'=>'session-fixture','page'=>'/catalogo/','device'=>'desktop','viewStartedAt'=>1795773600000,'previousPage'=>'/paletes-em-goiania/','landingPage'=>'/paletes-em-goiania/','utmSource'=>'google','utmMedium'=>'cpc','utmCampaign'=>'operacao','referrerHost'=>'google.com'],$extra);}
$now=1795773660000;
$ctx=test_context('POST','/api/analytics/events',[],[],null);
$first=av2_collect($ctx,av2_fixture_event('page_view','event-view-0001'),$now);
av2_check($first['duplicate']===false,'Initial v2 view is accepted.');
$view=$ctx->db->get('analytics_pageviews/view-fixture-1');
av2_check($view['page']==='/catalogo'&&$view['viewSeen']===true,'Page is canonical and view is measured once.');
av2_check($view['durationMeasured']===false,'No duration is invented before the first engagement measurement.');
$repeat=av2_collect($ctx,av2_fixture_event('page_view','event-view-0001'),$now+100);
av2_check($repeat['duplicate']===true&&count($ctx->db->list('analytics_events'))===1,'Exact retries are idempotent.');
av2_collect($ctx,av2_fixture_event('page_view','event-view-0002'),$now+200);
av2_check(count($ctx->db->list('analytics_events'))===1,'A second page_view ID cannot duplicate the same view in legacy reports.');
av2_collect($ctx,av2_fixture_event('page_engagement','event-active-0001',['durationMs'=>15000,'scrollPercent'=>50,'reason'=>'pagehide']),$now+1000);
av2_collect($ctx,av2_fixture_event('page_engagement','event-active-0002',['durationMs'=>4000,'scrollPercent'=>25,'reason'=>'heartbeat']),$now+2000);
$view=$ctx->db->get('analytics_pageviews/view-fixture-1');
av2_check($view['durationMs']===15000&&$view['scrollPercent']===50.0,'Out-of-order cumulative snapshots use maxima.');
av2_check($view['durationMeasured']&&$view['scrollMeasured']&&$view['final'],'Final state and measured flags survive a later smaller snapshot.');
av2_check(count($ctx->db->list('analytics_events'))===1,'Heartbeats are not raw analytics event documents.');
av2_collect($ctx,av2_fixture_event('heat_click','event-click-0001',['viewportW'=>1000,'viewportH'=>700,'docH'=>2000,'clientX'=>500,'clientY'=>200,'scrollY'=>300]),$now+3000);
av2_collect($ctx,av2_fixture_event('heat_click','event-click-0001',['viewportW'=>1000,'viewportH'=>700,'docH'=>2000,'clientX'=>500,'clientY'=>200,'scrollY'=>300]),$now+4000);
$bins=$ctx->db->get('analytics_heatmap_bins/catalogo_desktop_'.analytics_day($now));
av2_check($bins['hits']===1&&$bins['counts']['30_10']===1,'Clicks increment existing aggregate bins atomically and exactly once.');
av2_check(count($ctx->db->list('analytics_events'))===1,'Individual heat clicks are not stored as raw event documents.');
av2_collect($ctx,av2_fixture_event('quote_form_submit','event-quote-0001',['quoteSourcePage'=>'/paletes-em-goiania/','lead'=>['name'=>'Pessoa exemplo','email'=>'contato@example.test','message'=>'Mensagem privada'],'itemId'=>'product-safe','itemName'=>'Palete']),$now+5000);
av2_collect($ctx,av2_fixture_event('quote_form_submit','event-quote-0001',['lead'=>['name'=>'Pessoa exemplo']]),$now+6000);
$leads=$ctx->db->list('analytics_leads');$events=$ctx->db->list('analytics_events');
av2_check(count($leads)===1&&$leads[0]['leadEmail']==='contato@example.test','Legacy lead fields remain in their existing private collection and retries do not duplicate leads.');
av2_check(!str_contains(json_encode($events),'contato@example.test')&&!str_contains(json_encode($ctx->db->get('analytics_pageviews/view-fixture-1')),'Mensagem privada'),'PII does not enter page views or event summaries.');
$snapshot=$ctx->db->records;
av2_reject(fn()=>av2_collect($ctx,av2_fixture_event('page_engagement','event-conflict-0001',['sessionId'=>'another-session','durationMs'=>19000]),$now+7000),409,'A view cannot change session identity');
av2_check($ctx->db->records===$snapshot,'A conflicting identity leaves all records unchanged.');
foreach(['/painel/cliente','/login','/api/catalog','https://foreign.test/page','/a/../b','//foreign.test/x','/%70ainel/cliente'] as $path)av2_reject(fn()=>av2_validate(av2_fixture_event('page_view','event-invalid-0001',['page'=>$path]),$now),400,'Unsafe or private page '.$path);
av2_check(av2_validate(av2_fixture_event('page_view','event-query-strip-1',['page'=>'/catalogo?email=private#details']),$now)['page']==='/catalogo','Queries and hashes are discarded before storing a public canonical page.');
foreach([NAN,INF,-1,86400001] as $duration)av2_reject(fn()=>av2_validate(av2_fixture_event('page_engagement','event-invalid-0002',['durationMs'=>$duration]),$now),400,'Invalid duration is rejected');
av2_reject(fn()=>av2_validate(av2_fixture_event('page_view','invalid.id'),$now),400,'Unsafe document ID is rejected');
av2_reject(fn()=>av2_validate(av2_fixture_event('page_view','event-invalid-0003',['viewStartedAt'=>$now-86400001]),$now),400,'Old forged view timestamp is rejected');
$before=$ctx->db->records;$ctx->db->records['analytics_events/v2_event-collision-1']=['ts'=>$now];$preCollision=$ctx->db->records;
av2_reject(fn()=>av2_collect($ctx,av2_fixture_event('quote_form_submit','event-collision-1'),$now),409,'A conflicting event document rolls back the transaction');
av2_check($ctx->db->records===$preCollision,'Failed event creation rolls back the view counter and ledger.');
$ctx->db->records=$before;$view=$ctx->db->get('analytics_pageviews/view-fixture-1');$view['seenEvents']=array_map(fn($i)=>'event-cap-'.str_pad((string)$i,8,'0',STR_PAD_LEFT),range(1,4000));unset($view['id']);$ctx->db->set('analytics_pageviews/view-fixture-1',$view,false);
av2_reject(fn()=>av2_collect($ctx,av2_fixture_event('quote_cta_click','event-over-cap-0001'),$now),429,'Bounded view ledger cannot grow indefinitely');

// Strict reporting ranges and filters are validated independently of storage.
$range=av2_range(['fromDay'=>'2026-11-01','toDay'=>'2026-11-07','page'=>'/catalogo/','device'=>'mobile'],$now);
av2_check($range['days']===7&&$range['page']==='/catalogo'&&$range['device']==='mobile','A valid report range is canonical and inclusive.');
foreach([['fromDay'=>'2026-02-30','toDay'=>'2026-03-02'],['fromDay'=>'2026-11-07','toDay'=>'2026-11-01'],['fromDay'=>'2026-11-01'],['days'=>'7.5'],['days'=>0],['days'=>91],['device'=>'tablet'],['page'=>'/painel/administrador']] as $query)av2_reject(fn()=>av2_range($query,$now),400,'Invalid report query is rejected');

$fixtureNow=$now+10800000;$stamp=analytics_day($now);$reportRange=av2_range(['fromDay'=>$stamp,'toDay'=>$stamp],$fixtureNow);
$viewSeed=['trackingVersion'=>2,'viewSeen'=>true,'device'=>'desktop','durationMeasured'=>true,'scrollMeasured'=>true,'lastActivityAt'=>$now,'day'=>$stamp];
$reportViews=[
    $viewSeed+['pageViewId'=>'journey-city-1','anonId'=>'journey-user-1','sessionId'=>'journey-session-1','page'=>'/paletes-em-goiania','previousPage'=>'','landingPage'=>'/paletes-em-goiania','ts'=>$now-60000,'durationMs'=>20000,'scrollPercent'=>100,'utmSource'=>'google','utmMedium'=>'cpc'],
    $viewSeed+['pageViewId'=>'journey-home-1','anonId'=>'journey-user-1','sessionId'=>'journey-session-1','page'=>'/','previousPage'=>'/paletes-em-goiania','landingPage'=>'/paletes-em-goiania','ts'=>$now-30000,'durationMs'=>40000,'scrollPercent'=>50,'utmSource'=>'google','utmMedium'=>'cpc'],
    $viewSeed+['pageViewId'=>'bounce-view-1','anonId'=>'bounce-user-1','sessionId'=>'bounce-session-1','page'=>'/catalogo','previousPage'=>'','landingPage'=>'/catalogo','ts'=>$now-20000,'durationMs'=>3000,'scrollPercent'=>25]
];
$reportEvents=[
    ['id'=>'legacy-view-1','type'=>'page_view','page'=>'/quem-somos','ts'=>$now,'day'=>$stamp,'anonId'=>'legacy-user-1','sessionId'=>'legacy-session-1','device'=>'mobile','durationMs'=>990000],
    ['id'=>'ignored-v2-event','trackingVersion'=>2,'type'=>'page_view','page'=>'/','ts'=>$now,'day'=>$stamp,'sessionId'=>'journey-session-1','device'=>'desktop'],
    ['id'=>'quote-insight-1','trackingVersion'=>2,'type'=>'quote_form_submit','pageViewId'=>'journey-home-1','page'=>'/','previousPage'=>'/paletes-em-goiania','landingPage'=>'/paletes-em-goiania','quoteSourcePage'=>'/paletes-em-goiania','ts'=>$now+1000,'day'=>$stamp,'sessionId'=>'journey-session-1','anonId'=>'journey-user-1','device'=>'desktop','leadEmail'=>'must-not-leak@example.test']
];
$report=av2_build_insights($reportViews,$reportEvents,[['page'=>'/paletes-em-goiania','device'=>'desktop','day'=>$stamp,'hits'=>12]],$reportRange,$fixtureNow);
av2_check($report['totals']['pageViews']===4&&$report['totals']['sessions']===3,'Insights combine legacy page views with cumulative v2 views without duplicate v2 event counting.');
av2_check($report['totals']['avgActiveDurationMs']===21000&&$report['totals']['avgScrollPercent']===58.33,'Averages use only actual v2 measurement samples.');
av2_check($report['totals']['quoteSubmits']===1&&$report['totals']['conversionRate']===33.33,'Conversions use known session identifiers and separate actual quote events.');
av2_check($report['totals']['heatClicks']===12.0,'Legacy aggregate click bins remain available.');
av2_check($report['totals']['bounceRate']===50.0&&$report['totals']['exits']===2,'Only ended and measurable v2 sessions contribute to bounce and exits.');
av2_check($report['quoteJourneys'][0]['quoteSourcePage']==='/paletes-em-goiania'&&count($report['quoteJourneys'][0]['steps'])===2,'Quote origin and actual preceding page steps are attributed without invented history.');
av2_check(!str_contains(json_encode($report),'must-not-leak'),'Insights never expose private lead fields.');
av2_check($report['quality']['legacyViews']===1&&$report['quality']['durationSamples']===3,'Coverage distinguishes legacy views and measured duration.');
$legacyOnly=av2_build_insights([],[$reportEvents[0]],[],$reportRange,$fixtureNow);
av2_check($legacyOnly['totals']['avgActiveDurationMs']===null&&$legacyOnly['totals']['bounceRate']===null&&$legacyOnly['totals']['exits']===null,'Unavailable historical time, bounce and exits stay unknown rather than zero.');
$truncated=av2_build_insights($reportViews,$reportEvents,[],$reportRange,$fixtureNow,['truncatedCollections'=>['analytics_pageviews']]);
av2_check($truncated['quality']['truncated']&&$truncated['totals']['exits']===null&&$truncated['totals']['bounceRate']===null,'Truncated reads cannot pretend to provide complete exit metrics.');
foreach([null,'seller','client'] as $role){$denied=test_context('GET','/api/analytics/insights',[],[],$role);$response=native_test_dispatch($denied);av2_check($response['status']===($role===null?401:403),'Insights preserve administrator-only authorization.');}
$revision=test_context('GET','/api/analytics/revision');$revision->db=$ctx->db;$revisionResult=native_test_dispatch($revision);
av2_check($revisionResult['status']===200&&$revisionResult['data']['leadRevision']===1,'Live revision increments once for an idempotent quote.');

// Coarse geography is accepted only from the server-signed, short-lived token.
$geoKey="-----BEGIN PRIVATE KEY-----\nfixture-only-key\n-----END PRIVATE KEY-----\n";
$geoClaims=['v'=>1,'iat'=>$now-1000,'exp'=>$now+86400000-1000,'geo'=>['country'=>'BR','state'=>'GO','city'=>'Goiânia','lat'=>-16.67,'lon'=>-49.25,'source'=>'dbip-city-lite','approximate'=>true]];
$geoSign=static function(array $claims)use($geoKey):string{$body=GoogleServiceClient::b64(json_encode($claims,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));$derived=hash_hmac('sha256','megabox.analytics.location.v1',$geoKey,true);return $body.'.'.GoogleServiceClient::b64(hash_hmac('sha256',$body,$derived,true));};
$geoToken=$geoSign($geoClaims);$verified=av2_verify_geo($geoToken,['firebase_private_key'=>str_replace("\n",'\\n',$geoKey)],$now);
av2_check($verified!==null&&$verified['city']==='Goiânia'&&$verified['lat']===-16.7,'A valid token is verified using the normalized PEM key and retains only rounded coarse geography.');
av2_check(av2_verify_geo($geoToken.'x',['firebase_private_key'=>$geoKey],$now)===null,'Tampered geography is ignored.');
$expired=$geoClaims;$expired['exp']=$now-1;
av2_check(av2_verify_geo($geoSign($expired),['firebase_private_key'=>$geoKey],$now)===null,'Expired geography is ignored.');
$invalidGeo=$geoClaims;$invalidGeo['geo']['state']='XX';
av2_check(av2_verify_geo($geoSign($invalidGeo),['firebase_private_key'=>$geoKey],$now)===null,'Invalid Brazilian state claims are ignored even in a signed test token.');
av2_check(av2_verify_geo($geoToken,['firebase_private_key'=>''],$now)===null,'Native mode without its private signing key leaves geography unknown.');
$geoCtx=test_context('POST','/api/analytics/events',[],[],null);$geoCtx->config['firebase_private_key']=$geoKey;
av2_collect($geoCtx,av2_fixture_event('page_view','event-geo-view-0001',['geoToken'=>$geoToken]),$now);
av2_collect($geoCtx,av2_fixture_event('quote_form_submit','event-geo-quote-001'),$now+1000);
$geoView=$geoCtx->db->get('analytics_pageviews/view-fixture-1');$geoQuote=$geoCtx->db->get('analytics_events/v2_event-geo-quote-001');
av2_check($geoView['visitorGeo']===$verified&&$geoQuote['visitorGeo']===$verified,'A quote can inherit already verified coarse geography from its own view.');
av2_check(!str_contains(json_encode($geoCtx->db->records),$geoToken)&&!str_contains(json_encode($geoCtx->db->records),'geoToken'),'Neither the token nor IP addresses are copied into measurement documents.');

$geoViews=$reportViews;$geoViews[0]['visitorGeo']=$verified;$geoViews[1]['visitorGeo']=$verified;
$geoLeads=[['id'=>'quote-insight-1','trackingVersion'=>2,'leadType'=>'quote_form_submit','pageViewId'=>'journey-home-1','page'=>'/','previousPage'=>'/paletes-em-goiania','landingPage'=>'/paletes-em-goiania','quoteSourcePage'=>'/paletes-em-goiania','ts'=>$now+1000,'day'=>$stamp,'sessionId'=>'journey-session-1','device'=>'desktop','leadCity'=>'São Paulo','leadState'=>'São Paulo','leadEmail'=>'private@example.test']];
$geoReport=av2_build_insights($geoViews,$reportEvents,[],$reportRange,$fixtureNow,[],$geoLeads);
$geoRows=$geoReport['geography'];$geoByBasis=[];foreach($geoRows as $row)$geoByBasis[$row['basis']][]=$row;
av2_check($geoReport['geo']['visitor']['locatedViews']===2&&$geoReport['geo']['visitor']['unlocatedViews']===2,'Visitor geography coverage distinguishes signed locations and unknown history.');
av2_check($geoByBasis['visitor'][0]['city']==='Goiânia'&&$geoByBasis['visitor'][0]['quoteSubmits']===1,'A quote inherits verified geography from its own page view.');
av2_check($geoByBasis['page'][0]['city']==='Goiânia'&&$geoByBasis['page'][0]['quoteSubmits']===1,'Page geography attributes the quote to the actual origin city page.');
av2_check($geoByBasis['lead'][0]['state']==='SP'&&$geoByBasis['lead'][0]['pageViews']===null&&$geoReport['geo']['lead']['locatedViews']===null,'Declared lead geography never fabricates visitor page views.');
av2_check(!str_contains(json_encode($geoReport),'private@example.test'),'Geography does not return private lead contact data.');
$pageGeoRange=av2_range(['fromDay'=>$stamp,'toDay'=>$stamp,'geoBasis'=>'page','state'=>'goias','city'=>'goiania'],$fixtureNow);
$pageGeoReport=av2_build_insights($geoViews,$reportEvents,[['page'=>'/paletes-em-goiania','day'=>$stamp,'device'=>'desktop','hits'=>12]],$pageGeoRange,$fixtureNow,[],$geoLeads);
av2_check($pageGeoReport['totals']['pageViews']===1&&$pageGeoReport['totals']['quoteSubmits']===1&&$pageGeoReport['totals']['heatClicks']===12.0,'Page-city filters match accented names and still count the quote submitted on Home.');
$cityPage=array_values(array_filter($pageGeoReport['pages'],fn($page)=>$page['page']==='/paletes-em-goiania'))[0];
av2_check($cityPage['attributedQuotes']===1&&$cityPage['quoteSubmits']===0,'Origin attribution is separate from the literal submission URL.');
$visitorGeoRange=av2_range(['fromDay'=>$stamp,'toDay'=>$stamp,'geoBasis'=>'visitor','state'=>'GO'],$fixtureNow);
$visitorGeoReport=av2_build_insights($geoViews,$reportEvents,[],$visitorGeoRange,$fixtureNow,[],$geoLeads);
av2_check($visitorGeoReport['totals']['pageViews']===2&&$visitorGeoReport['totals']['heatClicks']===null,'Aggregate click bins do not pretend to support an IP-city segment.');
$leadGeoRange=av2_range(['fromDay'=>$stamp,'toDay'=>$stamp,'geoBasis'=>'lead','city'=>'sao paulo','state'=>'SP'],$fixtureNow);
$leadGeoReport=av2_build_insights($geoViews,$reportEvents,[],$leadGeoRange,$fixtureNow,[],$geoLeads);
av2_check($leadGeoReport['totals']['pageViews']===0&&$leadGeoReport['totals']['quoteSubmits']===1,'Declared-city filters include the known lead and do not retroactively geolocate other visits.');
$unrecognized=av2_lead_place(['leadCity'=>'Município inexistente','leadState'=>'SP']);
av2_check($unrecognized!==null&&$unrecognized['lat']===null&&$unrecognized['city']==='Município inexistente','An unrecognized declared city keeps its label without a guessed point.');
foreach([['geoBasis'=>'precise-gps'],['state'=>'XX'],['city'=>['not-a-string']]] as $invalidFilter)av2_reject(fn()=>av2_range($invalidFilter,$fixtureNow),400,'Invalid geography filter is rejected');

$adminInsights=test_context('GET','/api/analytics/insights',[],['days'=>'7']);$response=native_test_dispatch($adminInsights);
av2_check($response['status']===200&&$response['data']['schemaVersion']===2&&isset($response['data']['revision']),'The complete native insights endpoint executes with bounded store reads and revision metadata.');
$locationResponse=native_test_dispatch(test_context('GET','/api/analytics/location',[],[],null));
av2_check($locationResponse['status']===200&&$locationResponse['data']['geo']===null&&$locationResponse['data']['geoToken']===null,'Native mode without a local geolocation database returns unknown rather than locating a proxy host.');
$district=av2_page_place('/paletes-em-ceilandia');
av2_check($district!==null&&$district['state']==='DF'&&$district['lat']===null&&$district['lon']===null,'A known administrative district preserves its UF without inventing municipality coordinates.');
$startCtx=test_context('POST','/api/analytics/events',[],[],null);
av2_collect($startCtx,av2_fixture_event('page_view','event-start-view-1'),$now);
av2_collect($startCtx,av2_fixture_event('quote_form_start','event-start-first-1'),$now+1000);
av2_collect($startCtx,av2_fixture_event('quote_form_start','event-start-other-1'),$now+2000);
$starts=array_values(array_filter($startCtx->db->list('analytics_events'),fn($event)=>$event['type']==='quote_form_start'));
av2_check(count($starts)===1,'Remounting a quote form does not duplicate its start stage in the same page view.');
av2_collect($startCtx,av2_fixture_event('quote_form_submit','event-meta-quote-1',['utmSource'=>'conflicting-source','previousPage'=>'/quem-somos','landingPage'=>'/catalogo']),$now+3000);
$stable=$startCtx->db->get('analytics_events/v2_event-meta-quote-1');
av2_check($stable['utmSource']==='google'&&$stable['previousPage']==='/paletes-em-goiania'&&$stable['landingPage']==='/paletes-em-goiania','Commercial events retain the immutable source and journey metadata already established by their view.');
$invalidVersion=native_test_dispatch(test_context('POST','/api/analytics/events',['trackingVersion'=>'2','type'=>'page_view','page'=>'/'],[],null));
av2_check($invalidVersion['status']===400,'An explicitly invalid v2 version cannot bypass validation through the legacy route.');
$bounded=test_context('GET','/api/analytics/insights',[],['fromDay'=>$stamp,'toDay'=>$stamp]);
for($i=0;$i<20001;$i++)$bounded->db->records['analytics_events/old-view-'.$i]=['type'=>'page_view','page'=>'/','ts'=>$now-100000+$i,'day'=>$stamp,'device'=>'desktop','sessionId'=>'bounded-session'];
$bounded->db->records['analytics_events/newest-quote']=['type'=>'quote_form_submit','page'=>'/','ts'=>$now+20000,'day'=>$stamp,'device'=>'desktop','sessionId'=>'bounded-session'];
$boundedResult=native_test_dispatch($bounded);
av2_check($boundedResult['status']===200&&$boundedResult['data']['totals']['quoteSubmits']===1,'A new quote remains visible when a report reaches its bounded event window.');
av2_check($boundedResult['data']['quality']['truncated']&&$boundedResult['data']['totals']['exits']===null,'A capped report explicitly reports partial data and keeps unavailable exit metrics unknown.');
av2_check(av2_campaign('São Paulo - cotação')==='São Paulo - cotação'&&av2_campaign('private@example.test')==='','Campaign labels preserve Portuguese accents while rejecting contact-like values.');

echo json_encode(['ok'=>true,'checks'=>$checks,'verified'=>['cumulative engagement','exactly-once heat bins and leads','private payload isolation','immutable view identity','atomic rollback','bounded ledger','strict UTC ranges']],JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE).PHP_EOL;
