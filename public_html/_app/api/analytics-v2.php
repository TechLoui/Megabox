<?php
declare(strict_types=1);

// Anonymous website measurements. Existing business records and legacy events
// are never rewritten; one cumulative record is kept for each page view.
function av2_path(mixed $value, bool $optional=false): string {
    $invalid=static function()use($optional):string{if($optional)return '';throw new ApiError('invalid_analytics_page',400);};
    if (!is_string($value) || strlen($value)>500 || !str_starts_with($value,'/') || str_starts_with($value,'//') || preg_match('/[\\\\\x00-\x1f]/',$value))return $invalid();
    $path=preg_split('/[?#]/',$value,2)[0];
    if(preg_match('/%(?![a-f0-9]{2})/i',$path))return $invalid();
    $path=rawurldecode($path);
    if(preg_match('/[\\\\?#\x00-\x1f]/',$path) || preg_match('~(?:^|/)\.{1,2}(?:/|$)~',$path))return $invalid();
    $path=preg_replace('~/+~','/',$path);$path=preg_replace('~/index\.html$~i','',$path);$path=rtrim($path,'/')?:'/';
    if($path==='/index.php')$path='/';
    if(strlen($path)>200 || !preg_match('~^/[A-Za-z0-9/_-]*$~',$path) || preg_match('~^/(?:login|painel|cadastro|recuperar|api|_system|_app|_next|404|_not-found)(?:/|$)~i',$path))return $invalid();
    return $path;
}
function av2_id(mixed $value): string {
    if (!is_string($value) || !preg_match('/^[A-Za-z0-9_-]{8,100}$/',$value)) throw new ApiError('invalid_analytics_id',400);
    return $value;
}
function av2_number(mixed $value, float $min, float $max, string $field): float {
    if ((!is_int($value) && !is_float($value)) || !is_finite((float)$value) || $value<$min || $value>$max) throw new ApiError('invalid_analytics_'.$field,400);
    return (float)$value;
}
function av2_campaign(mixed $value): string {
    if (!is_string($value)) return '';
    $candidate=analytics_string($value,100);return preg_match('/^[\p{L}\p{M}\p{N}_. ()-]*$/u',$candidate)?$candidate:'';
}
function av2_referrer(mixed $value): string {
    if (!is_string($value)) return '';
    $host=strtolower(trim($value));
    return strlen($host)<=160 && preg_match('/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/',$host) ? $host : '';
}
function av2_verify_geo(mixed $token, array $config, int $now):?array {
    if(!is_string($token)||strlen($token)>2048||!preg_match('/^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/',$token,$parts))return null;
    $key=str_replace('\\n',"\n",(string)($config['firebase_private_key']??''));
    if(!preg_match('/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+?-----END [A-Z ]*PRIVATE KEY-----/',$key,$pem))return null;
    $key=trim($pem[0])."\n";$derived=hash_hmac('sha256','megabox.analytics.location.v1',$key,true);
    $decode=static fn(string $value)=>base64_decode(strtr($value,'-_','+/').str_repeat('=',(4-strlen($value)%4)%4),true);
    $signature=$decode($parts[2]);if(!is_string($signature)||strlen($signature)!==32||!hash_equals(hash_hmac('sha256',$parts[1],$derived,true),$signature))return null;
    $raw=$decode($parts[1]);$claims=is_string($raw)?json_decode($raw,true):null;
    if(!is_array($claims)||($claims['v']??null)!==1)return null;
    $iat=$claims['iat']??null;$exp=$claims['exp']??null;
    if((!is_int($iat)&&!is_float($iat))||(!is_int($exp)&&!is_float($exp))||!is_finite((float)$iat)||!is_finite((float)$exp)||floor($iat)!=(float)$iat||floor($exp)!=(float)$exp||$iat>$now+60000||$exp<=$now||$exp<=$iat||$exp-$iat>86400000)return null;
    $geo=$claims['geo']??null;if(!is_array($geo)||!preg_match('/^[A-Z]{2}$/',(string)($geo['country']??''))||($geo['source']??null)!=='dbip-city-lite'||($geo['approximate']??false)!==true)return null;
    $country=$geo['country'];$state=analytics_string($geo['state']??null,32);$city=analytics_string($geo['city']??null,120);
    if(preg_match('/[\x00-\x1f\x7f]/',$state.$city))return null;
    if($country==='BR'&&$state!==''&&!in_array($state,['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'],true))return null;
    $lat=$geo['lat']??null;$lon=$geo['lon']??null;
    if($lat===null&&$lon===null){}elseif((is_int($lat)||is_float($lat))&&(is_int($lon)||is_float($lon))&&is_finite((float)$lat)&&is_finite((float)$lon)&&$lat>=-90&&$lat<=90&&$lon>=-180&&$lon<=180){$lat=round($lat,1);$lon=round($lon,1);}else return null;
    return ['country'=>$country,'state'=>$state,'city'=>$city,'lat'=>$lat,'lon'=>$lon,'source'=>'dbip-city-lite','approximate'=>true];
}
function av2_validate(array $body, int $now): array {
    if(($body['trackingVersion']??null)!==2)throw new ApiError('invalid_tracking_version',400);
    if (strlen(json_encode($body) ?: '')>16384) throw new ApiError('analytics_payload_too_large',413);
    $types=['page_view','page_engagement','scroll_depth','heat_click','quote_cta_click','quote_form_start','quote_form_submit','quote_form_whatsapp_click','site_whatsapp_click','catalog_whatsapp_click','catalog_details_open','catalog_details_close','catalog_photo_view'];
    $type=$body['type']??null;
    if (!is_string($type) || !in_array($type,$types,true)) throw new ApiError('invalid_analytics_type',400);
    $ts=(int)av2_number($body['viewStartedAt']??null,$now-86400000,$now+60000,'viewStartedAt');
    if((float)$ts!==(float)$body['viewStartedAt'])throw new ApiError('invalid_view_started_at',400);
    $event=['trackingVersion'=>2,'eventId'=>av2_id($body['eventId']??null),'pageViewId'=>av2_id($body['pageViewId']??null),'anonId'=>av2_id($body['anonId']??null),'sessionId'=>av2_id($body['sessionId']??null),'page'=>av2_path($body['page']??null),'type'=>$type,'ts'=>$now,'day'=>analytics_day($now),'viewStartedAt'=>$ts];
    $device=$body['device']??((is_int($body['viewportW']??null)||is_float($body['viewportW']??null))&&$body['viewportW']>=1024?'desktop':'mobile');
    if (!in_array($device,['desktop','mobile'],true)) throw new ApiError('invalid_analytics_device',400);
    $event['device']=$device;
    foreach(['previousPage','landingPage','quoteSourcePage'] as $key)$event[$key]=av2_path($body[$key]??null,true);
    $event['landingPage']=$event['landingPage']?:$event['page'];
    $event['referrerHost']=av2_referrer($body['referrerHost']??null);
    foreach(['utmSource','utmMedium','utmCampaign'] as $key)$event[$key]=av2_campaign($body[$key]??null);
    if(array_key_exists('reason',$body)){if(!is_string($body['reason'])||!preg_match('/^[a-zA-Z_-]{0,40}$/',$body['reason']))throw new ApiError('invalid_reason',400);$event['reason']=$body['reason'];}
    if(array_key_exists('activeDurationMs',$body) || ($type==='page_engagement'&&array_key_exists('durationMs',$body))){
        $raw=$body['activeDurationMs']??$body['durationMs'];
        $event['activeDurationMs']=(int)round(av2_number($raw,0,min(14400000,max(0,$now-$ts)+60000),'durationMs'));
    }
    if(in_array($type,['page_engagement','scroll_depth'],true) && array_key_exists('scrollPercent',$body))$event['scrollPercent']=round(av2_number($body['scrollPercent'],0,100,'scrollPercent'),2);
    foreach(['viewportW'=>[1,20000],'viewportH'=>[1,20000],'docH'=>[1,10000000],'clientX'=>[0,20000],'clientY'=>[0,20000],'scrollY'=>[0,10000000],'photoIndex'=>[0,1000]] as $key=>[$min,$max])if(array_key_exists($key,$body))$event[$key]=av2_number($body[$key],$min,$max,$key);
    if($type==='heat_click'){
        foreach(['viewportW','viewportH','docH','clientX','clientY','scrollY'] as $key)if(!isset($event[$key]))throw new ApiError('invalid_heat_coordinates',400);
        if($event['clientX']>$event['viewportW']||$event['clientY']>$event['viewportH']||$event['scrollY']+$event['clientY']>$event['docH']+1)throw new ApiError('invalid_heat_coordinates',400);
        $event['normX']=min(1,$event['clientX']/$event['viewportW']);$event['normY']=min(1,($event['clientY']+$event['scrollY'])/$event['docH']);
    }
    foreach(['itemId'=>200,'itemType'=>32,'itemName'=>140] as $key=>$max){$text=analytics_string($body[$key]??null,$max);if($text!=='')$event[$key]=$text;}
    if(isset($event['itemId']) && (!preg_match('/^[A-Za-z0-9_.-]{1,200}$/',$event['itemId'])||in_array($event['itemId'],['.','..'],true))) throw new ApiError('invalid_analytics_item',400);
    if($type!=='page_engagement' && array_key_exists('durationMs',$body))$event['durationMs']=(int)round(av2_number($body['durationMs'],0,14400000,'durationMs'));
    return $event;
}
/** A deliberate quotation request without behavioural identifiers or analytics events. */
function av2_collect_lead_only(ApiContext $ctx,array $body,?int $clock=null):array {
    $allowed=['privacyMode','type','eventId','page','lead','itemId','itemType','itemName'];
    if(($body['privacyMode']??null)!=='lead_only'||($body['type']??null)!=='quote_form_submit'||array_diff(array_keys($body),$allowed))throw new ApiError('invalid_lead_only_request',400);
    if(strlen(json_encode($body,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_LINE_TERMINATORS))>16384)throw new ApiError('analytics_payload_too_large',413);
    if(!is_string($body['eventId']??null)||!preg_match('/^[A-Za-z0-9_-]{8,100}$/D',$body['eventId']))throw new ApiError('invalid_eventId',400);
    $page=av2_path($body['page']??null);$payload=analytics_lead_payload($body);
    if(!is_array($body['lead']??null)||array_is_list($body['lead'])||!array_filter(array_intersect_key($payload,array_flip(['leadName','leadCompany','leadPhone','leadEmail'])),static fn($value)=>is_string($value)&&trim($value)!==''))throw new ApiError('empty_quotation_request',400);
    $content=['page'=>$page]+$payload;
    foreach(['itemId'=>200,'itemType'=>32,'itemName'=>140] as $key=>$max)if(($value=analytics_string($body[$key]??null,$max))!=='')$content[$key]=$value;
    $canonical=$content;ksort($canonical,SORT_STRING);$fingerprint=hash('sha256',json_encode($canonical,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_LINE_TERMINATORS));
    $now=$clock??(int)floor(microtime(true)*1000);$id='form_'.$body['eventId'];
    return $ctx->db->transaction(function($db)use($id,$content,$fingerprint,$now):array{
        $current=$db->get('analytics_leads/'.$id);
        if($current){if(($current['collectionFingerprint']??null)!==$fingerprint)throw new ApiError('lead_identity_conflict',409);return ['ok'=>true,'duplicate'=>true,'collectionMode'=>'lead_only'];}
        $db->create('analytics_leads',['leadType'=>'quote_form_submit','collectionMode'=>'lead_only','collectionFingerprint'=>$fingerprint,'ts'=>$now,'day'=>analytics_day($now)]+$content,$id);
        $db->increment('analytics_meta/site',['leadRevision'=>1],['lastLeadAt'=>$now,'updatedAt'=>gmdate('Y-m-d\TH:i:s',intdiv($now,1000)).'.'.str_pad((string)($now%1000),3,'0',STR_PAD_LEFT).'Z']);
        return ['ok'=>true,'duplicate'=>false,'collectionMode'=>'lead_only'];
    });
}
function av2_collect(ApiContext $ctx, array $body, ?int $clock=null): array {
    $now=$clock??(int)floor(microtime(true)*1000);
    $event=av2_validate($body,$now);
    if($geo=av2_verify_geo($body['geoToken']??null,$ctx->config,$now))$event['visitorGeo']=$geo;
    return $ctx->db->transaction(function($db)use($ctx,$event,$body,$now){
        $path='analytics_pageviews/'.$event['pageViewId'];$before=$db->get($path);
        $persistent=!in_array($event['type'],['page_engagement','scroll_depth','heat_click'],true);
        $existingEvent=$persistent?$db->get('analytics_events/v2_'.$event['eventId']):null;
        if($before){
            foreach(['page','device','anonId','sessionId'] as $key)if(($before[$key]??null)!==$event[$key])throw new ApiError('analytics_view_conflict',409);
            if(($before['ts']??null)!==$event['viewStartedAt'])throw new ApiError('analytics_view_conflict',409);
        }
        $seen=is_array($before['seenEvents']??null)?$before['seenEvents']:[];
        if(in_array($event['eventId'],$seen,true))return ['ok'=>true,'duplicate'=>true];
        if($existingEvent){if(($existingEvent['pageViewId']??null)!==$event['pageViewId'])throw new ApiError('event_identity_conflict',409);return ['ok'=>true,'duplicate'=>true];}
        if(count($seen)>=4000)throw new ApiError('analytics_view_event_limit',429);
        $view=$before?:['trackingVersion'=>2,'pageViewId'=>$event['pageViewId'],'page'=>$event['page'],'device'=>$event['device'],'anonId'=>$event['anonId'],'sessionId'=>$event['sessionId'],'ts'=>$event['viewStartedAt'],'day'=>analytics_day($event['viewStartedAt']),'receivedAt'=>$now,'durationMs'=>0,'durationMeasured'=>false,'scrollPercent'=>0,'scrollMeasured'=>false,'viewSeen'=>false,'final'=>false,'quoteCtaClicks'=>0,'quoteStarts'=>0,'quoteSubmits'=>0,'whatsappClicks'=>0,'heatClicks'=>0];
        unset($view['id']);
        if(empty($view['visitorGeo'])&&isset($event['visitorGeo']))$view['visitorGeo']=$event['visitorGeo'];
        if(!isset($event['visitorGeo'])&&isset($view['visitorGeo']))$event['visitorGeo']=$view['visitorGeo'];
        foreach(['previousPage','landingPage','quoteSourcePage','referrerHost','utmSource','utmMedium','utmCampaign'] as $key){if(empty($view[$key]) && $event[$key]!=='')$view[$key]=$event[$key];if(!empty($view[$key]))$event[$key]=$view[$key];}
        $firstQuoteStart=$event['type']==='quote_form_start'&&empty($view['quoteStarts']);
        $type=$event['type'];$view['viewSeen']=($view['viewSeen']??false)||$type==='page_view';
        if(isset($event['activeDurationMs'])){$view['durationMs']=max((int)($view['durationMs']??0),$event['activeDurationMs']);$view['durationMeasured']=true;}
        if(isset($event['scrollPercent'])){$view['scrollPercent']=max((float)($view['scrollPercent']??0),$event['scrollPercent']);$view['scrollMeasured']=true;}
        $final=in_array($event['reason']??'',['pagehide','navigation','exit'],true);
        $view['final']=($view['final']??false)||$final;
        if($final)$view['finalReason']=$event['reason'];
        $counter=['quote_cta_click'=>'quoteCtaClicks','quote_form_start'=>'quoteStarts','quote_form_submit'=>'quoteSubmits','quote_form_whatsapp_click'=>'whatsappClicks','site_whatsapp_click'=>'whatsappClicks','catalog_whatsapp_click'=>'whatsappClicks','heat_click'=>'heatClicks'][$type]??null;
        if($counter)$view[$counter]=$counter==='quoteStarts'?1:(int)($view[$counter]??0)+1;
        $view['lastActivityAt']=$now;
        $view['updatedAt']=gmdate('Y-m-d\TH:i:s',intdiv($now,1000)).'.'.str_pad((string)($now%1000),3,'0',STR_PAD_LEFT).'Z';
        $view['seenEvents']=[...$seen,$event['eventId']];
        $db->set($path,$view,false);
        if($type==='heat_click'){
            $x=min(59,max(0,(int)floor($event['clientX']/$event['viewportW']*60)));
            $y=min(39,max(0,(int)floor(($event['clientY']+$event['scrollY'])/$event['docH']*40)));
            $pageKey=analytics_page_key($event['page']);
            $db->increment('analytics_heatmap_bins/'.$pageKey.'_'.$event['device'].'_'.$event['day'],['hits'=>1,'counts.'.$x.'_'.$y=>1],['page'=>$event['page'],'pageKey'=>$pageKey,'device'=>$event['device'],'day'=>$event['day'],'gridW'=>60,'gridH'=>40,'updatedAt'=>$view['updatedAt']]);
        }
        if((($type==='page_view' && !($before['viewSeen']??false)) || !in_array($type,['page_view','page_engagement','scroll_depth','heat_click'],true)) && ($type!=='quote_form_start'||$firstQuoteStart)){
            $stored=$event;
            $db->create('analytics_events',$stored,'v2_'.$event['eventId']);
        }
        $itemCounter=['catalog_details_open'=>'detailsOpens','catalog_photo_view'=>'photoViews','catalog_whatsapp_click'=>'whatsappClicks'][$type]??null;
        if($itemCounter && isset($event['itemId'])){
            $base=['itemId'=>$event['itemId'],'updatedAt'=>$view['updatedAt']];
            foreach(['itemType','itemName'] as $key)if(isset($event[$key]))$base[$key]=$event[$key];
            $db->increment('analytics_item_totals/'.$event['itemId'],[$itemCounter=>1],$base);
        }
        if($type==='quote_form_submit'){
            $lead=['trackingVersion'=>2,'leadType'=>$type,'page'=>$event['page'],'device'=>$event['device'],'ts'=>$now,'day'=>$event['day'],'anonId'=>$event['anonId'],'sessionId'=>$event['sessionId'],'pageViewId'=>$event['pageViewId']];
            if(isset($event['visitorGeo']))$lead['visitorGeo']=$event['visitorGeo'];
            foreach(['itemId','itemType','itemName','previousPage','landingPage','quoteSourcePage','referrerHost','utmSource','utmMedium','utmCampaign'] as $key)if(isset($event[$key]))$lead[$key]=$event[$key];
            $db->create('analytics_leads',$lead+analytics_lead_payload($body),'v2_'.$event['eventId']);
            $db->increment('analytics_meta/site',['leadRevision'=>1],['lastLeadAt'=>$now]);
        }
        return ['ok'=>true,'duplicate'=>false];
    });
}
