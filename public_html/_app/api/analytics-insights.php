<?php
declare(strict_types=1);
require_once __DIR__.'/analytics-geography.php';

function av2_range(array $query, ?int $clock=null): array {
    $now=$clock??(int)floor(microtime(true)*1000);
    $period=$query['period']??'range';if($period==='')$period='range';if(!in_array($period,['all','range'],true))throw new ApiError('invalid_period',400);
    $from=$query['fromDay']??'';$to=$query['toDay']??'';
    if($period==='all'){
        if(array_key_exists('fromDay',$query)||array_key_exists('toDay',$query))throw new ApiError('ambiguous_day_range',400);
        $start=0;$end=(int)strtotime(analytics_day($now).'T00:00:00Z')*1000;$days=(int)(($end-$start)/86400000)+1;$from=analytics_day($start);$to=analytics_day($end);
    }elseif($from!=='' || $to!==''||array_key_exists('fromDay',$query)||array_key_exists('toDay',$query)){
        $parse=static function(mixed $value):int{
            if(!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/',$value))throw new ApiError('invalid_day_range',400);
            $date=DateTimeImmutable::createFromFormat('!Y-m-d',$value,new DateTimeZone('UTC'));
            if(!$date || $date->format('Y-m-d')!==$value)throw new ApiError('invalid_day_range',400);
            return $date->getTimestamp()*1000;
        };
        $start=$parse($from);$end=$parse($to);
        if($start>$end)throw new ApiError('invalid_day_range',400);
        $days=(int)(($end-$start)/86400000)+1;
        if($days>90)throw new ApiError('range_too_long',400,['maxDays'=>90]);
    }else{
        $raw=$query['days']??7;
        if(is_string($raw)&&preg_match('/^[0-9]+$/',$raw))$raw=(int)$raw;
        if(!is_int($raw)||$raw<1||$raw>90)throw new ApiError('invalid_days',400);
        $days=$raw;$end=(int)strtotime(analytics_day($now).'T00:00:00Z')*1000;$start=$end-($days-1)*86400000;
        $from=analytics_day($start);$to=analytics_day($end);
    }
    $page=$query['page']??'';
    $page=$page===''||$page==='all'?'':av2_path($page);
    $device=$query['device']??'all';if($device==='')$device='all';
    if(!in_array($device,['all','desktop','mobile'],true))throw new ApiError('invalid_device',400);
    $stamps=[];if($period!=='all')for($index=0;$index<$days;$index++)$stamps[]=analytics_day($start+$index*86400000);
    return ['period'=>$period,'days'=>$days,'fromDay'=>$from,'toDay'=>$to,'startTs'=>$start,'endTs'=>$end+86399999,'lookbackDay'=>analytics_day($start-86400000),'stamps'=>$stamps,'page'=>$page,'device'=>$device]+av2_geo_filter($query);
}
function av2_safe_path(mixed $value): string {try{return av2_path($value);}catch(ApiError){return '';}}
function av2_nonnegative(mixed $value,float $max=86400000): float {return (is_int($value)||is_float($value))&&is_finite((float)$value)?min($max,max(0,(float)$value)):0;}
function av2_percent(int|float $numerator,int|float $denominator): ?float {return $denominator>0?round($numerator/$denominator*100,2):null;}
function av2_bucket():array{return ['pageViews'=>0,'quoteCtaClicks'=>0,'quoteStarts'=>0,'quoteSubmits'=>0,'whatsappClicks'=>0,'heatClicks'=>0,'entries'=>0,'exits'=>0,'visitors'=>[],'sessions'=>[],'converted'=>[],'durationTotal'=>0,'measuredViews'=>0,'scrollTotal'=>0,'scrollSamples'=>0,'bounceSamples'=>0,'bounces'=>0];}
function av2_identity(array &$bucket,array $row):void {foreach(['anonId'=>'visitors','sessionId'=>'sessions'] as $field=>$target){$id=analytics_string($row[$field]??null,100);if($id!=='')$bucket[$target][$id]=true;}}
function av2_public_bucket(array $bucket,bool $exitKnown=true):array{
    return ['pageViews'=>$bucket['pageViews'],'views'=>$bucket['pageViews'],'visitors'=>count($bucket['visitors']),'sessions'=>count($bucket['sessions']),'measuredViews'=>$bucket['measuredViews'],'avgActiveDurationMs'=>$bucket['measuredViews']?(int)round($bucket['durationTotal']/$bucket['measuredViews']):null,'avgScrollPercent'=>$bucket['scrollSamples']?round($bucket['scrollTotal']/$bucket['scrollSamples'],2):null,'quoteCtaClicks'=>$bucket['quoteCtaClicks'],'quoteStarts'=>$bucket['quoteStarts'],'quoteSubmits'=>$bucket['quoteSubmits'],'convertedSessions'=>count($bucket['converted']),'conversionRate'=>av2_percent(count($bucket['converted']),count($bucket['sessions'])),'whatsappClicks'=>$bucket['whatsappClicks'],'heatClicks'=>$bucket['heatClicks'],'entries'=>$bucket['entries'],'exits'=>$exitKnown?$bucket['exits']:null];
}
function av2_insights(ApiContext $ctx): never {
    $now=(int)floor(microtime(true)*1000);$range=av2_range($ctx->query,$now);$limit=20000;$truncated=[];$data=[];$sizes=[];
    $meta=$ctx->db->get('analytics_meta/site')??[];$last=$meta['lastLeadAt']??null;
    $revision=['leadRevision'=>(int)av2_nonnegative($meta['leadRevision']??null,PHP_INT_MAX),'lastLeadAt'=>(is_int($last)||is_float($last))&&is_finite((float)$last)&&$last>=0?$last:null];
    $cacheFile=null;
    if($ctx->db instanceof FirestoreRest && is_string($ctx->config['storage_path']??null)){
        $cacheDir=rtrim($ctx->config['storage_path'],'/\\').'/analytics-cache';
        if(is_dir($cacheDir)||@mkdir($cacheDir,0700,true)){
            $cacheFile=$cacheDir.'/'.hash('sha256',json_encode(['lead-records-v3',$ctx->config['firebase_project_id']??'',$range['period'],$range['fromDay'],$range['toDay'],$range['page'],$range['device'],$range['geoBasis'],$range['city'],$range['state'],$revision['leadRevision']])).'.json';
            if(is_file($cacheFile) && filemtime($cacheFile)>time()-300){$cached=json_decode((string)@file_get_contents($cacheFile),true);if(is_array($cached)&&($cached['schemaVersion']??null)===2)$ctx->json($cached);}
        }
    }
    foreach(['views'=>'analytics_pageviews','events'=>'analytics_events','bins'=>'analytics_heatmap_bins','leads'=>'analytics_leads'] as $key=>$collection){
        if($key==='leads')$rows=$ctx->db->list($collection,[],'__name__','ASCENDING',$limit+1);
        elseif($key==='bins')$rows=$ctx->db->list($collection,[['day','>=',$range['fromDay']],['day','<=',$range['toDay']]],'day','DESCENDING',$limit+1);
        else{$context=in_array($key,['views','events'],true);$rows=$ctx->db->list($collection,[['ts','>=',$range['startTs']-($context?86400000:0)],['ts','<=',$range['endTs']+($context?86400000:0)]],'ts','DESCENDING',$limit+1);}
        $sizes[$key]=min(count($rows),$limit);if(count($rows)>$limit)$truncated[]=$collection;$data[$key]=array_slice($rows,0,$limit);
    }
    $result=av2_build_insights($data['views'],$data['events'],$data['bins'],$range,$now,['truncatedCollections'=>$truncated,'limit'=>$limit,'readCounts'=>$sizes],$data['leads']);
    $result+=['revision'=>$revision,'generatedAt'=>gmdate('Y-m-d\TH:i:s',intdiv($now,1000)).'.'.str_pad((string)($now%1000),3,'0',STR_PAD_LEFT).'Z','cacheTtlSeconds'=>300];
    if($cacheFile){
        $encoded=json_encode($result,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
        if(is_string($encoded)&&strlen($encoded)<5242880){$temporary=$cacheFile.'.'.bin2hex(random_bytes(5)).'.tmp';if(@file_put_contents($temporary,$encoded,LOCK_EX)!==false){@chmod($temporary,0600);if(!@rename($temporary,$cacheFile))@unlink($temporary);}}
        $files=glob(dirname($cacheFile).'/*.json')?:[];
        if(count($files)>50){usort($files,fn($a,$b)=>filemtime($a)<=>filemtime($b));foreach(array_slice($files,0,count($files)-50) as $expired)@unlink($expired);}
    }
    $ctx->json($result);
}
function av2_row_device(array $row):string {return in_array($row['device']??null,['desktop','mobile'],true)?$row['device']:((is_int($row['viewportW']??null)||is_float($row['viewportW']??null))?($row['viewportW']>=1024?'desktop':'mobile'):'unknown');}
function av2_row_time(array $row):?float {return (is_int($row['ts']??null)||is_float($row['ts']??null))&&is_finite((float)$row['ts'])&&$row['ts']>=0?(float)$row['ts']:null;}
/** Read-only interpretation of historic lead dates. Never substitutes the current time. */
function av2_lead_timestamp_value(mixed $value,int $now):?array {
    $ts=null;$precision='unknown';
    if($value instanceof DateTimeInterface){$ts=$value->getTimestamp()*1000+(int)$value->format('v');$precision='millisecond';}
    elseif(is_array($value)){
        $seconds=$value['seconds']??$value['_seconds']??null;$nanos=$value['nanoseconds']??$value['_nanoseconds']??0;
        if((is_int($seconds)||is_float($seconds)||(is_string($seconds)&&preg_match('/^-?\d+$/D',$seconds)))&&(is_int($nanos)||is_float($nanos)||(is_string($nanos)&&preg_match('/^\d+$/D',$nanos)))){$sec=(float)$seconds;$ns=(float)$nanos;if(is_finite($sec)&&floor($sec)===$sec&&is_finite($ns)&&floor($ns)===$ns&&$ns>=0&&$ns<1000000000){$ts=(int)floor($sec*1000+$ns/1000000);$precision=$ns?'millisecond':'second';}}
    }elseif(is_int($value)||is_float($value)||(is_string($value)&&preg_match('/^\d+(?:\.\d+)?$/D',$value))){
        $number=(float)$value;if(is_finite($number)){$seconds=$number<100000000000;$ts=(int)round($number*($seconds?1000:1),0,PHP_ROUND_HALF_UP);$precision=$seconds?'second':'millisecond';}
    }elseif(is_string($value)){
        $text=trim($value);$dayOnly=preg_match('/^\d{4}-\d{2}-\d{2}$/D',$text)===1;
        if($dayOnly||preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})$/D',$text)){
            try{$date=new DateTimeImmutable($dayOnly?$text.'T00:00:00Z':$text);$errors=DateTimeImmutable::getLastErrors();if($errors===false||($errors['warning_count']===0&&$errors['error_count']===0)){$ts=$date->getTimestamp()*1000+(int)$date->format('v');$precision=$dayOnly?'day':'millisecond';}}catch(Throwable){}
        }
    }
    return is_int($ts)&&$ts>=946684800000&&$ts<=$now+86400000?['ts'=>$ts,'datePrecision'=>$precision]:null;
}
function av2_lead_page(mixed $value):string {
    if(!is_string($value)||strlen($value)>1000)return '';if(str_starts_with($value,'/'))return av2_safe_path($value);$value=trim($value);
    if(!preg_match('~^https?://~i',$value))return '';$parts=parse_url($value);if(!$parts||isset($parts['user'])||isset($parts['pass'])||!in_array(strtolower($parts['host']??''),['grupomegabox.com','www.grupomegabox.com','grupomegabox.com.br','www.grupomegabox.com.br'],true))return '';
    return av2_safe_path($parts['path']??'/');
}
function av2_public_id(mixed $value):string {$raw=analytics_string($value,1500);return preg_match('/^[A-Za-z0-9_-]{1,200}$/D',$raw)?$raw:($raw!==''?'historical_'.substr(hash('sha256',$raw),0,32):'');}
/** Projection only: contact values remain in the private lead endpoint, never in metric records. */
function av2_normalize_lead(array $row,int $now):?array {
    if(array_key_exists('leadType',$row)&&$row['leadType']!==''&&$row['leadType']!=='quote_form_submit')return null;
    $time=null;$field=null;foreach(['ts','createdAt','created_at','timestamp','date','day'] as $key)if(array_key_exists($key,$row)&&($candidate=av2_lead_timestamp_value($row[$key],$now))!==null){$time=$candidate;$field=$key;break;}
    $page='';foreach(['page','pagePath','pathname','page_url'] as $key)if(($candidate=av2_lead_page($row[$key]??null))!==''){$page=$candidate;break;}
    $nested=is_array($row['lead']??null)?$row['lead']:[];
    $firstText=static function(array $values,int $max=100):string{foreach($values as $value)if($value!==null&&$value!==false&&$value!==0&&$value!==0.0&&$value!=='')return analytics_string($value,$max);return '';};
    $device=in_array($row['device']??null,['desktop','mobile'],true)?$row['device']:((is_int($row['viewportW']??null)||is_float($row['viewportW']??null))&&is_finite((float)$row['viewportW'])&&$row['viewportW']>0?($row['viewportW']>=1024?'desktop':'mobile'):'unknown');
    $result=['id'=>analytics_string($row['id']??null,1500),'leadType'=>'quote_form_submit','type'=>'quote_form_submit','ts'=>$time['ts']??null,'page'=>$page,'device'=>$device,'leadCity'=>$firstText([$row['leadCity']??null,$row['city']??null,$nested['city']??null,$row['lead.city']??null,$row['cidade']??null]),'leadState'=>$firstText([$row['leadState']??null,$row['state']??null,$nested['state']??null,$row['lead.state']??null,$row['estado']??null]),'recordOrigin'=>'lead_record','timestampField'=>$field,'datePrecision'=>$time['datePrecision']??'unknown'];
    if(($row['trackingVersion']??null)===2)$result['trackingVersion']=2;
    if(($row['collectionMode']??null)==='lead_only')$result['collectionMode']='lead_only';
    foreach(['sessionId','anonId','pageViewId','eventId'] as $key){$value=analytics_string($row[$key]??null,200);if(preg_match('/^[A-Za-z0-9_-]{1,200}$/D',$value))$result[$key]=$value;}
    foreach(['previousPage','landingPage','quoteSourcePage'] as $key)if(($value=av2_lead_page($row[$key]??null))!=='')$result[$key]=$value;
    if(is_array($row['visitorGeo']??null))$result['visitorGeo']=$row['visitorGeo'];
    foreach(['utmSource','utmMedium','utmCampaign'] as $key){$value=av2_campaign($row[$key]??null);if($value!==''||analytics_string($row[$key]??null,100)==='')$result[$key]=$value;}
    if(($value=av2_referrer($row['referrerHost']??null))!=='')$result['referrerHost']=$value;
    return $result;
}
function av2_source(array $row,?array $view=null):array {
    if(($row['trackingVersion']??null)!==2 && !$view)return ['source'=>'not_recorded','medium'=>'not_recorded','campaign'=>''];
    $source=av2_campaign($row['utmSource']??null)?:av2_campaign($view['utmSource']??null);$medium=av2_campaign($row['utmMedium']??null)?:av2_campaign($view['utmMedium']??null);$host=av2_referrer($row['referrerHost']??null)?:av2_referrer($view['referrerHost']??null);
    return ['source'=>$source?:($host?:'direct'),'medium'=>$medium?:($host?'referral':($source?'(not set)':'(none)')),'campaign'=>av2_campaign($row['utmCampaign']??null)?:av2_campaign($view['utmCampaign']??null)];
}
function av2_build_insights(array $inputViews,array $inputEvents,array $bins,array $range,int $now,array $quality=[],array $inputLeads=[]):array {
    $normalize=static function(array $rows,bool $v2=false):array{$result=[];foreach($rows as $row){$page=av2_safe_path($row['page']??null);if(!$page||av2_row_time($row)===null||($v2&&($row['trackingVersion']??null)!==2))continue;$row['page']=$page;$row['device']=av2_row_device($row);$result[]=$row;}return $result;};
    $allLeads=[];foreach($inputLeads as $row)if(is_array($row)&&($lead=av2_normalize_lead($row,$now))!==null)$allLeads[]=$lead;
    $allViews=$normalize($inputViews,true);$events=$normalize($inputEvents);foreach($events as $index=>&$event)$event['_analyticsEventIndex']=$index;unset($event);
    if(($range['period']??'range')==='all'){
        $times=[];foreach([...$allViews,...$events,...$allLeads] as $row)if(($ts=av2_row_time($row))!==null&&$ts<=$range['endTs'])$times[]=$ts;
        foreach($bins as $bin){$stamp=analytics_string($bin['day']??null,10);$date=DateTimeImmutable::createFromFormat('!Y-m-d',$stamp,new DateTimeZone('UTC'));if($date&&$date->format('Y-m-d')===$stamp&&($ts=$date->getTimestamp()*1000)>=0&&$ts<=$range['endTs'])$times[]=$ts;}
        $start=(int)floor(($times?min($times):$now)/86400000)*86400000;$range['startTs']=$start;$range['days']=(int)round(($range['endTs']+1-$start)/86400000);$range['fromDay']=analytics_day($start);$range['stamps']=[];
        if($range['days']>90){$cursor=new DateTimeImmutable(substr($range['fromDay'],0,7).'-01T00:00:00Z');while($cursor->getTimestamp()*1000<=$range['endTs']){$range['stamps'][]=$cursor->format('Y-m-d');$cursor=$cursor->modify('+1 month');}}
        else for($ts=$start;$ts<=$range['endTs'];$ts+=86400000)$range['stamps'][]=analytics_day($ts);
    }
    $seriesGranularity=($range['period']??'range')==='all'&&$range['days']>90?'month':'day';$seriesKey=static fn(int|float $ts):string=>$seriesGranularity==='month'?substr(analytics_day($ts),0,7).'-01':analytics_day($ts);
    $viewById=[];foreach($allViews as $view)$viewById[$view['pageViewId']??'']=$view;
    $leadById=[];$legacyLeadIndex=[];foreach($allLeads as $index=>$lead){$leadById[$lead['id']]=$index;$legacyLeadIndex[av2_lead_fingerprint($lead)][]=$index;}
    $eventTuples=[];$explicitEventLeads=[];foreach($events as $index=>$event)if(($event['type']??'')==='quote_form_submit')$eventTuples[av2_lead_fingerprint($event)][]=$index;
    foreach($allLeads as $index=>$lead)if(analytics_string($lead['eventId']??null,100)!=='')$explicitEventLeads[$lead['eventId']][]=$index;
    $matchedLeads=[];$eventLead=[];$ambiguousMatches=0;
    foreach($events as $index=>$event){if(($event['type']??'')!=='quote_form_submit')continue;$candidates=[];
        foreach([$event['leadId']??null,$event['id']??null,!empty($event['eventId'])?'v2_'.$event['eventId']:null] as $key)if(is_string($key)&&array_key_exists($key,$leadById))$candidates[$leadById[$key]]=true;
        $explicit=$explicitEventLeads[$event['eventId']??'']??[];if(count($explicit)===1)$candidates[$explicit[0]]=true;elseif(count($explicit)>1)$ambiguousMatches++;
        $leadIndex=count($candidates)===1?array_key_first($candidates):null;if(count($candidates)>1)$ambiguousMatches++;
        if($leadIndex===null&&$candidates===[]&&($event['trackingVersion']??null)!==2){$tuple=av2_lead_fingerprint($event);$legacy=$legacyLeadIndex[$tuple]??[];if(count($legacy)===1&&count($eventTuples[$tuple]??[])===1)$leadIndex=$legacy[0];elseif($legacy)$ambiguousMatches++;}
        if($leadIndex!==null&&!isset($matchedLeads[$leadIndex])){$eventLead[$index]=$leadIndex;$matchedLeads[$leadIndex]=true;}elseif($leadIndex!==null)$ambiguousMatches++;
    }
    $leadFor=static function(array $row)use($allLeads,$leadById,$eventLead):?array{if(($row['recordOrigin']??null)==='lead_record'){if(is_string($row['leadId']??null)&&array_key_exists($row['leadId'],$leadById))return $allLeads[$leadById[$row['leadId']]];return $row;}$index=$row['_analyticsEventIndex']??null;return $index!==null&&isset($eventLead[$index])?$allLeads[$eventLead[$index]]:null;};
    $placeFor=static function(array $row,string $basis)use($leadFor,&$viewById):?array{if($basis==='lead')return av2_lead_place($leadFor($row));if($basis==='page')return av2_page_place(($row['type']??$row['leadType']??'')==='quote_form_submit'?av2_quote_origin($row,$viewById):av2_safe_path($row['page']??null));$view=$viewById[$row['pageViewId']??'']??[];return av2_visitor_place($row['visitorGeo']??null)?:av2_visitor_place($view['visitorGeo']??null);};
    $inRange=static fn(array $row):bool=>av2_row_time($row)!==null&&$row['ts']>=$range['startTs']&&$row['ts']<=$range['endTs'];
    $baseMatches=static fn(array $row):bool=>($range['page']===''||$row['page']===$range['page'])&&($range['device']==='all'||av2_row_device($row)===$range['device']);
    $matches=static fn(array $row):bool=>$baseMatches($row)&&av2_matches_place($placeFor($row,$range['geoBasis']??'visitor'),$range);
    $views=array_values(array_filter($allViews,fn($v)=>($v['viewSeen']??false)===true&&$inRange($v)&&$matches($v)));
    $legacyViews=array_values(array_filter($events,fn($v)=>($v['type']??'')==='page_view'&&($v['trackingVersion']??null)!==2&&$inRange($v)&&$matches($v)));
    $commercial=['quote_cta_click','quote_form_start','quote_form_submit','quote_form_whatsapp_click','site_whatsapp_click','catalog_whatsapp_click','catalog_details_open','catalog_details_close','catalog_photo_view'];
    $actions=array_values(array_filter($events,fn($e)=>in_array($e['type']??'',$commercial,true)&&$inRange($e)&&$matches($e)));
    $orphanLeads=[];foreach($allLeads as $index=>$lead)if(!isset($matchedLeads[$index]))$orphanLeads[]=$lead;
    foreach($orphanLeads as $lead)if(($inRange($lead)||(($range['period']??'range')==='all'&&$lead['ts']===null))&&$matches($lead))$actions[]=array_replace($lead,['id'=>'lead_'.av2_public_id($lead['id']),'leadId'=>$lead['id'],'recordOrigin'=>'lead_record']);
    $totals=av2_bucket();$pages=[];$sources=[];$series=[];$scrollValues=[];
    foreach($range['stamps'] as $stamp)$series[$stamp]=['day'=>$stamp,'pageViews'=>0,'quoteSubmits'=>0];
    $sourceKey=static function(array $row)use(&$sources,$viewById):string{$src=av2_source($row,$viewById[$row['pageViewId']??'']??null);$key=json_encode($src);if(!isset($sources[$key]))$sources[$key]=av2_bucket()+$src;return $key;};
    foreach([...$views,...$legacyViews] as $view){
        $path=$view['page'];$pages[$path]??=av2_bucket();$key=$sourceKey($view);
        foreach([&$totals,&$pages[$path],&$sources[$key]] as &$bucket){$bucket['pageViews']++;av2_identity($bucket,$view);}unset($bucket);
        $series[$seriesKey($view['ts'])]['pageViews']++;
        if(($view['trackingVersion']??null)===2){
            if(($view['durationMeasured']??false)===true && isset($view['durationMs'])&&(is_int($view['durationMs'])||is_float($view['durationMs']))&&is_finite((float)$view['durationMs'])&&$view['durationMs']>=0&&$view['durationMs']<=14400000){foreach([&$totals,&$pages[$path]] as &$bucket){$bucket['durationTotal']+=$view['durationMs'];$bucket['measuredViews']++;}unset($bucket);}
            if(($view['scrollMeasured']??false)===true && isset($view['scrollPercent'])&&(is_int($view['scrollPercent'])||is_float($view['scrollPercent']))&&is_finite((float)$view['scrollPercent'])&&$view['scrollPercent']>=0&&$view['scrollPercent']<=100){$scrollValues[]=$view['scrollPercent'];foreach([&$totals,&$pages[$path]] as &$bucket){$bucket['scrollTotal']+=$view['scrollPercent'];$bucket['scrollSamples']++;}unset($bucket);}
            if(!av2_safe_path($view['previousPage']??null)){$totals['entries']++;$pages[$path]['entries']++;}
        }
    }
    $quotes=[];
    foreach($actions as $event){
        $path=$event['page'];if($path!=='')$pages[$path]??=av2_bucket();$key=$sourceKey($event);$targets=[&$totals,&$sources[$key]];if($path!=='')$targets[]=&$pages[$path];
        foreach($targets as &$bucket){
            $recordOnly=($event['recordOrigin']??null)==='lead_record';if(!$recordOnly)av2_identity($bucket,$event);$type=$event['type'];
            $field=['quote_cta_click'=>'quoteCtaClicks','quote_form_start'=>'quoteStarts','quote_form_submit'=>'quoteSubmits','quote_form_whatsapp_click'=>'whatsappClicks','site_whatsapp_click'=>'whatsappClicks','catalog_whatsapp_click'=>'whatsappClicks'][$type]??null;
            if($field)$bucket[$field]++;
            if($type==='quote_form_submit'&&analytics_string($event['sessionId']??null,100)!==''&&(!$recordOnly||isset($bucket['sessions'][$event['sessionId']])))$bucket['converted'][$event['sessionId']]=true;
        }unset($bucket);
        if($event['type']==='quote_form_submit'){$quotes[]=$event;if(av2_row_time($event)!==null)$series[$seriesKey($event['ts'])]['quoteSubmits']++;}
    }
    foreach($quotes as $quote){$view=$viewById[$quote['pageViewId']??'']??[];$known=false;foreach(['quoteSourcePage','previousPage','landingPage'] as $key)if(av2_safe_path($quote[$key]??null)||av2_safe_path($view[$key]??null)){$known=true;break;}if($known){$origin=av2_quote_origin($quote,$viewById);$pages[$origin]??=av2_bucket();$pages[$origin]['attributedQuotes']=($pages[$origin]['attributedQuotes']??0)+1;}}
    $geoFiltered=!empty($range['state'])||!empty($range['city']);
    foreach($bins as $bin){$path=av2_safe_path($bin['page']??null);$stamp=analytics_string($bin['day']??null,10);if(!$path||$stamp<$range['fromDay']||$stamp>$range['toDay']||!$baseMatches(array_replace($bin,['page'=>$path])))continue;if($geoFiltered&&(($range['geoBasis']??'visitor')!=='page'||!av2_matches_place(av2_page_place($path),$range)))continue;$count=av2_nonnegative($bin['hits']??null,PHP_INT_MAX);$totals['heatClicks']+=$count;$pages[$path]??=av2_bucket();$pages[$path]['heatClicks']+=$count;}
    $sessions=[];foreach($allViews as $view)if(($view['viewSeen']??false)===true && analytics_string($view['sessionId']??null,100)!=='')$sessions[$view['sessionId']][]=$view;
    foreach($sessions as &$sessionViews)usort($sessionViews,fn($a,$b)=>($a['ts']<=>$b['ts'])?:strcmp((string)($a['pageViewId']??''),(string)($b['pageViewId']??'')));unset($sessionViews);
    $ended=0;$bounced=0;$truncatedCollections=$quality['truncatedCollections']??[];$completeSessions=!in_array('analytics_pageviews',$truncatedCollections,true)&&!in_array('analytics_events',$truncatedCollections,true)&&!in_array('analytics_leads',$truncatedCollections,true);
    $lastQuoteTs=[];foreach($events as $event)if(($event['type']??'')==='quote_form_submit'&&analytics_string($event['sessionId']??null,100)!=='')$lastQuoteTs[$event['sessionId']]=max($lastQuoteTs[$event['sessionId']]??0,$event['ts']);
    foreach($sessions as $sessionId=>$sessionViews){
        $first=$sessionViews[0];$last=$sessionViews[count($sessionViews)-1];
        $activity=$last['lastActivityAt']??(isset($last['updatedAt'])?(strtotime($last['updatedAt'])*1000):($last['receivedAt']??$last['ts']));
        if(!$completeSessions||!$inRange($last)||!$matches($last)||!is_numeric($activity)||$now-$activity<1800000)continue;
        $knownStart=!av2_safe_path($first['previousPage']??null)&&av2_safe_path($first['landingPage']??null)===$first['page'];
        if(!$knownStart || (count($sessionViews)===1&&($last['durationMeasured']??false)!==true))continue;
        $totals['exits']++;$pages[$last['page']]??=av2_bucket();$pages[$last['page']]['exits']++;$ended++;
        $hadConversion=($lastQuoteTs[$sessionId]??0)>=$first['ts'];
        if(count($sessionViews)===1&&($last['durationMs']??0)<10000&&!$hadConversion)$bounced++;
    }
    $exitKnown=$completeSessions&&$ended>0;
    $transitions=[];$transition=static function(string $from,string $to)use(&$transitions):string{$key=$from."\n".$to;$transitions[$key]??=['from'=>$from,'to'=>$to,'count'=>0,'quoteSubmits'=>0];return $key;};
    foreach($views as $view){$prior=av2_safe_path($view['previousPage']??null);if($prior&&$prior!==$view['page']){$key=$transition($prior,$view['page']);$transitions[$key]['count']++;}}
    foreach($quotes as $event){$view=$viewById[$event['pageViewId']??'']??[];$prior=av2_safe_path($event['previousPage']??null)?:av2_safe_path($view['previousPage']??null);if($event['page']!==''&&$prior&&$prior!==$event['page']){$key=$transition($prior,$event['page']);$transitions[$key]['quoteSubmits']++;}}
    $journeys=[];
    $journeyQuotes=array_values(array_filter($quotes,fn($row)=>$row['page']!==''&&av2_row_time($row)!==null));usort($journeyQuotes,fn($a,$b)=>$b['ts']<=>$a['ts']);
    foreach(array_slice($journeyQuotes,0,100) as $event){
        $view=$viewById[$event['pageViewId']??'']??null;$previous=av2_safe_path($event['previousPage']??null)?:av2_safe_path($view['previousPage']??null);$landing=av2_safe_path($event['landingPage']??null)?:av2_safe_path($view['landingPage']??null);$quoteSource=av2_safe_path($event['quoteSourcePage']??null)?:av2_safe_path($view['quoteSourcePage']??null);
        $steps=[];foreach($sessions[$event['sessionId']??'']??[] as $step)if($step['ts']<=$event['ts'])$steps[]=['page'=>$step['page'],'ts'=>$step['ts']];
        $journeys[]=['id'=>av2_public_id($event['id']??null)?:av2_public_id($event['eventId']??null),'ts'=>$event['ts'],'page'=>$event['page'],'previousPage'=>$previous?:null,'landingPage'=>$landing?:null,'quoteSourcePage'=>$quoteSource?:null,'device'=>av2_row_device($event),'source'=>av2_source($event,$view)['source'],'attributionKnown'=>($event['trackingVersion']??null)===2&&$view!==null,'steps'=>array_slice($steps,-20),'truncatedSteps'=>count($steps)>20];
    }
    usort($journeys,fn($a,$b)=>$b['ts']<=>$a['ts']);
    $viewPages=array_fill_keys(array_column($views,'page'),true);
    $pageRows=[];foreach($pages as $path=>$bucket){$metadata=av2_page_metadata($path);unset($metadata['path']);$pageRows[]=['page'=>$path]+$metadata+av2_public_bucket($bucket,$exitKnown&&isset($viewPages[$path]))+['attributedQuotes'=>$bucket['attributedQuotes']??0];if($geoFiltered&&($range['geoBasis']??'visitor')!=='page')$pageRows[count($pageRows)-1]['heatClicks']=null;}
    usort($pageRows,fn($a,$b)=>($b['pageViews']<=>$a['pageViews'])?:($b['quoteSubmits']<=>$a['quoteSubmits'])?:strcmp($a['page'],$b['page']));
    $sourceRows=[];foreach($sources as $bucket)$sourceRows[]=['source'=>$bucket['source'],'medium'=>$bucket['medium'],'campaign'=>$bucket['campaign']]+av2_public_bucket($bucket,false);
    usort($sourceRows,fn($a,$b)=>($b['sessions']<=>$a['sessions'])?:($b['quoteSubmits']<=>$a['quoteSubmits']));$transitionRows=array_values($transitions);usort($transitionRows,fn($a,$b)=>($b['count']<=>$a['count'])?:($b['quoteSubmits']<=>$a['quoteSubmits']));
    $depth=[];foreach([25,50,75,100] as $percent){$reached=count(array_filter($scrollValues,fn($value)=>$value>=$percent));$depth[]=['percent'=>$percent,'views'=>$reached,'sampleViews'=>count($scrollValues),'rate'=>av2_percent($reached,count($scrollValues))];}
    $unknown=0;foreach([...$views,...$legacyViews,...$actions] as $row)if(analytics_string($row['sessionId']??null,100)==='')$unknown++;
    $geoQuality=[];$geoBuckets=[];$measuredSessions=[];foreach([...$views,...$legacyViews,...$actions] as $row)if(($row['recordOrigin']??null)!=='lead_record'&&($session=analytics_string($row['sessionId']??null,100))!=='')$measuredSessions[$session]=true;
    foreach(['visitor','page','lead'] as $basis)$geoQuality[$basis]=['locatedViews'=>0,'unlocatedViews'=>0,'foreignViews'=>0,'locatedQuotes'=>0,'unlocatedQuotes'=>0,'foreignQuotes'=>0];
    $geoRecord=static function(array $row,string $basis,string $metric)use(&$geoQuality,&$geoBuckets,$placeFor,$measuredSessions):void{
        $place=$placeFor($row,$basis);$suffix=$metric==='pageViews'?'Views':'Quotes';
        if(!$place||($place['country']==='BR'&&$place['state']==='')){$geoQuality[$basis]['unlocated'.$suffix]++;return;}
        if($place['country']!=='BR'){$geoQuality[$basis]['foreign'.$suffix]++;return;}
        $geoQuality[$basis]['located'.$suffix]++;$key=json_encode([$basis,$place['country'],$place['state'],$place['city']]);$geoBuckets[$key]??=['place'=>$place,'basis'=>$basis,'pageViews'=>0,'quoteSubmits'=>0,'sessions'=>[]];$geoBuckets[$key][$metric]++;$session=analytics_string($row['sessionId']??null,100);if($session!==''&&(($row['recordOrigin']??null)!=='lead_record'||isset($measuredSessions[$session])))$geoBuckets[$key]['sessions'][$session]=true;
    };
    foreach([...$views,...$legacyViews] as $view)foreach(['visitor','page'] as $basis)$geoRecord($view,$basis,'pageViews');
    foreach($quotes as $quote)foreach(['visitor','page'] as $basis)$geoRecord($quote,$basis,'quoteSubmits');
    foreach($quotes as $quote)$geoRecord($quote,'lead','quoteSubmits');
    $geoRows=[];foreach($geoBuckets as $bucket)$geoRows[]=$bucket['place']+['basis'=>$bucket['basis'],'pageViews'=>$bucket['basis']==='lead'?null:$bucket['pageViews'],'quoteSubmits'=>$bucket['quoteSubmits'],'sessions'=>count($bucket['sessions'])];
    usort($geoRows,fn($a,$b)=>($b['quoteSubmits']<=>$a['quoteSubmits'])?:(($b['pageViews']??0)<=>($a['pageViews']??0))?:strcmp($a['city'],$b['city']));
    foreach(['locatedViews','unlocatedViews','foreignViews'] as $key)$geoQuality['lead'][$key]=null;
    $undated=array_values(array_filter($orphanLeads,fn($lead)=>$lead['ts']===null&&$matches($lead)));
    $selectedLeads=$quotes;if(($range['period']??'range')!=='all')foreach($undated as $lead)$selectedLeads[]=array_replace($lead,['id'=>'lead_'.av2_public_id($lead['id']),'leadId'=>$lead['id'],'recordOrigin'=>'lead_record','outsidePeriod'=>true]);
    $leadRows=[];foreach($selectedLeads as $row){$lead=$leadFor($row);$place=av2_lead_place($lead);$view=$viewById[$row['pageViewId']??'']??null;$originalId=$lead['id']??$row['leadId']??null;$eventIndex=$row['_analyticsEventIndex']??null;
        $leadRows[]=['id'=>av2_public_id($row['id']??null)?:av2_public_id($row['eventId']??null),'leadId'=>is_string($originalId)&&preg_match('/^[A-Za-z0-9_-]{1,200}$/D',$originalId)?$originalId:null,'ts'=>av2_row_time($row),'page'=>$row['page']?:null,'device'=>av2_row_device($row),'city'=>$place['city']??null,'state'=>$place['state']??null,'provenance'=>($row['recordOrigin']??null)==='lead_record'?'lead_record':'tracked_event','eventMatched'=>$eventIndex!==null&&isset($eventLead[$eventIndex]),'trackingKnown'=>($row['trackingVersion']??null)===2&&$view!==null,'historical'=>($row['trackingVersion']??null)!==2&&($row['collectionMode']??null)!=='lead_only','datePrecision'=>$row['datePrecision']??$lead['datePrecision']??'millisecond','outsidePeriod'=>($row['outsidePeriod']??false)===true];
    }
    usort($leadRows,fn($a,$b)=>(($b['ts']??-1)<=>($a['ts']??-1))?:strcmp($a['id'],$b['id']));
    $selectedTimes=[];$observedEventSubmits=0;$matchedEvents=0;$historicalWithoutEvent=0;$withoutPage=0;$withoutDevice=0;$withoutLocation=0;
    foreach($quotes as $row){if(($time=av2_row_time($row))!==null)$selectedTimes[]=$time;if(($row['recordOrigin']??null)!=='lead_record')$observedEventSubmits++;if(isset($row['_analyticsEventIndex'])&&isset($eventLead[$row['_analyticsEventIndex']]))$matchedEvents++;if(($row['recordOrigin']??null)==='lead_record'&&($row['trackingVersion']??null)!==2&&($row['collectionMode']??null)!=='lead_only')$historicalWithoutEvent++;if($row['page']==='')$withoutPage++;if(av2_row_device($row)==='unknown')$withoutDevice++;if(!av2_lead_place($leadFor($row)))$withoutLocation++;}
    $leadSummary=['total'=>count($quotes),'matchedEvents'=>$matchedEvents,'historicalWithoutEvent'=>$historicalWithoutEvent,'recordOnlySubmits'=>count($quotes)-$observedEventSubmits,'observedEventSubmits'=>$observedEventSubmits,'withoutDate'=>count($undated),'withoutPage'=>$withoutPage,'withoutDevice'=>$withoutDevice,'withoutLocation'=>$withoutLocation,'earliestAt'=>$selectedTimes?min($selectedTimes):null,'latestAt'=>$selectedTimes?max($selectedTimes):null,'ambiguousMatches'=>$ambiguousMatches];
    $totalMetrics=av2_public_bucket($totals,$exitKnown)+['bounceRate'=>av2_percent($bounced,$ended),'endedSessions'=>$ended];
    if($geoFiltered&&($range['geoBasis']??'visitor')!=='page')$totalMetrics['heatClicks']=null;
    return ['schemaVersion'=>2,'timezone'=>'UTC','period'=>$range['period']??'range','seriesGranularity'=>$seriesGranularity,'days'=>$range['days'],'fromDay'=>$range['fromDay'],'toDay'=>$range['toDay'],'filter'=>['page'=>$range['page']?:'all','device'=>$range['device'],'geoBasis'=>$range['geoBasis']??'visitor','city'=>$range['city']??'','state'=>$range['state']??''],'totals'=>$totalMetrics,'pages'=>$pageRows,'series'=>array_values($series),'sources'=>$sourceRows,'transitions'=>$transitionRows,'quoteJourneys'=>$journeys,'scrollDepth'=>$depth,'leads'=>$leadRows,'leadSummary'=>$leadSummary,'geography'=>$geoRows,'geo'=>$geoQuality,'quality'=>['legacyViews'=>count($legacyViews),'v2Views'=>count($views),'durationSamples'=>$totals['measuredViews'],'scrollSamples'=>count($scrollValues),'legacyQuotes'=>count(array_filter($quotes,fn($q)=>($q['trackingVersion']??null)!==2&&($q['collectionMode']??null)!=='lead_only')),'attributedQuotes'=>count(array_filter($quotes,fn($q)=>($q['trackingVersion']??null)===2&&isset($viewById[$q['pageViewId']??'']))),'unidentifiedSessions'=>$unknown,'bounceSamples'=>$ended,'quoteJourneysTruncated'=>count($quotes)>100,'sessionWindowComplete'=>$completeSessions,'truncated'=>(bool)$truncatedCollections,'truncatedCollections'=>$truncatedCollections,'limit'=>20000],'definitions'=>av2_definitions()];
}
function av2_definitions():array{return [
    'pageViews'=>'Visualizações registradas, incluindo o histórico compatível. Recarregar a página conta uma nova visualização.',
    'sessions'=>'IDs de sessão observados em visualizações ou ações comerciais no período; a sessão do coletor expira após 30 minutos sem atividade.',
    'avgActiveDurationMs'=>'Média do tempo ativo cumulativo medido por visualização v2. Abas ocultas e tempo sem atividade não são somados. Histórico sem medição fica fora da média.',
    'avgScrollPercent'=>'Média da maior profundidade alcançada por visualização com medição de rolagem.',
    'conversionRate'=>'Sessões com formulário de cotação enviado / sessões observadas, em percentual de 0 a 100. Não representa venda nem confirmação de recebimento no WhatsApp.',
    'quoteSubmits'=>'Cotações registradas: união dos eventos de envio observados e dos documentos de lead sem evento correspondente, com reconciliação por identificadores ou tupla legada única. Não cria visitas, tempo ativo ou vendas.',
    'leadSummary'=>'Total de cotações no recorte e cobertura dos registros de origem. Sem data é identificado separadamente; no histórico completo entra no total, mas nunca ganha uma data artificial na série.',
    'attributedQuotes'=>'Cotações associadas à página de origem: quoteSourcePage, página anterior, página de entrada ou página do formulário, nessa ordem. Separadas de envios que aconteceram literalmente naquela URL.',
    'sources'=>'Origem registrada na sessão; dados antigos sem origem permanecem como not_recorded.',
    'exits'=>'Última página observada de sessões v2 com início conhecido e sem nova atividade há pelo menos 30 minutos. Sem amostra completa ou com dados truncados, o resultado fica indisponível.',
    'bounceRate'=>'Entre sessões v2 encerradas e mensuráveis: uma visualização, menos de 10 segundos ativos e nenhuma cotação enviada. Percentual de 0 a 100.',
    'scrollDepth'=>'Percentual de visualizações com rolagem medida que alcançaram cada profundidade; não mede leitura do conteúdo.',
    'journeys'=>'Passos v2 conhecidos até cada cotação, limitados aos 20 mais recentes. Sem reconstrução inventada do histórico.',
    'range'=>'Dias completos em UTC, inclusive as duas datas. Permanência pertence à data de início da visualização; ações comerciais à data de envio.',
    'geography'=>'visitor: localização aproximada estimada por IP e assinada pelo servidor, sem guardar o IP. page: município da página acessada ou de origem da cotação. lead: cidade/UF declaradas no formulário; não informam a localização dos demais visitantes. Ausência de localização permanece desconhecida.',
    'heatClicks'=>'Cliques agregados existentes não podem ser segmentados por localização do visitante ou da declaração do lead; esse recorte permanece indisponível.',
    'truncation'=>'Quando quality.truncated=true, os resultados descrevem somente os registros carregados, nunca o total completo do período.'
];}
