<?php
declare(strict_types=1);
require_once __DIR__.'/analytics-v2.php';
require_once __DIR__.'/analytics-insights.php';

function analytics_string(mixed $value, int $max): string {
    if (!is_string($value)) return '';
    $value = trim($value);
    if (function_exists('mb_substr')) return mb_substr($value,0,$max,'UTF-8');
    if (!preg_match_all('/./us',$value,$characters)) return substr($value,0,$max);
    return implode('',array_slice($characters[0],0,$max));
}
function analytics_number(mixed $value): ?float {
    if ($value === null) return 0;
    if (is_bool($value)) return $value ? 1 : 0;
    if (is_array($value)) {
        if (!$value) return 0;
        if (array_is_list($value) && count($value) === 1) {
            $item=reset($value);
            return is_bool($item) ? null : analytics_number($item);
        }
        return null;
    }
    if (is_string($value)) {
        $value = trim($value);
        if ($value === '') return 0;
        if (preg_match('/^0x[0-9a-f]+$/i',$value)) return (float)hexdec(substr($value,2));
        if (preg_match('/^0b[01]+$/i',$value)) return (float)bindec(substr($value,2));
        if (preg_match('/^0o[0-7]+$/i',$value)) return (float)octdec(substr($value,2));
    }
    if (!is_numeric($value)) return null;
    $number = (float)$value;
    return is_finite($number) ? $number : null;
}
function analytics_field_number(array $data,string $key): ?float { return array_key_exists($key,$data) ? analytics_number($data[$key]) : null; }
function analytics_device(string $device,?float $viewport=null): string {
    $device = strtolower(trim($device));
    return in_array($device,['desktop','mobile'],true) ? $device : ($viewport !== null && $viewport >= 1024 ? 'desktop' : 'mobile');
}
function analytics_page_key(string $page): string {
    if ($page === '/') return 'home';
    $trimmed = preg_replace('~^/|/$~','',$page) ?? '';
    return strtolower(preg_replace('/[^a-zA-Z0-9]+/','-',$trimmed) ?? '') ?: 'page';
}
function analytics_day(int|float $milliseconds): string { return gmdate('Y-m-d',(int)floor($milliseconds/1000)); }
function analytics_lead_payload(array $body): array {
    $lead = is_array($body['lead']??null) ? $body['lead'] : [];
    $result = [];
    foreach (['name'=>120,'company'=>160,'phone'=>40,'email'=>200,'cnpj'=>32,'state'=>64,'city'=>80,'message'=>1200] as $key=>$max) {
        $field='lead'.ucfirst($key);
        $value=analytics_string($lead[$key]??$body[$field]??$body[$key]??null,$max);
        if ($value !== '') $result[$field]=$value;
    }
    $attachments=$lead['attachmentsCount']??$body['leadAttachmentsCount']??$body['attachmentsCount']??null;
    $hasAttachments=isset($lead['attachmentsCount'])||isset($body['leadAttachmentsCount'])||array_key_exists('attachmentsCount',$body);
    if ($hasAttachments && ($count=analytics_number($attachments)) !== null) $result['leadAttachmentsCount']=min(20,max(0,(int)floor($count+.5)));
    return $result;
}
function analytics_range(ApiContext $ctx): array {
    $query=$ctx->query;
    $from=analytics_string($query['fromDay']??null,10);
    $to=analytics_string($query['toDay']??null,10);
    if ($from !== '' && $to !== '') {
        $start=preg_match('/^\d{4}-\d{2}-\d{2}$/',$from) ? strtotime($from.'T00:00:00Z') : false;
        $end=preg_match('/^\d{4}-\d{2}-\d{2}$/',$to) ? strtotime($to.'T00:00:00Z') : false;
        if ($start === false || $end === false) $ctx->json(['error'=>'invalid_day_range'],400);
        if ($start>$end) [$start,$end]=[$end,$start];
        $days=(int)floor(($end-$start)/86400)+1;
        if ($days<1) $ctx->json(['error'=>'invalid_day_range'],400);
        if ($days>90) $ctx->json(['error'=>'range_too_long','maxDays'=>90],400);
        $startMs=$start*1000;
        $from=gmdate('Y-m-d',$start); $to=gmdate('Y-m-d',$end);
    } else {
        $raw=array_key_exists('days',$query) ? analytics_number($query['days']) : 7;
        $days=$raw===null ? 7 : min(90,max(1,$raw));
        $now=(int)floor(microtime(true)*1000);
        $startMs=$now-($days-1)*86400000;
        $from=analytics_day($startMs); $to=analytics_day($now);
    }
    $stamps=[];
    for($index=0;$index<(int)$days;$index++) $stamps[]=analytics_day($startMs+$index*86400000);
    return ['days'=>$days,'fromDay'=>$from,'toDay'=>$to,'stamps'=>$stamps];
}
function analytics_many(ApiContext $ctx,array $paths): array {
    return method_exists($ctx->db,'getAll') ? $ctx->db->getAll($paths) : array_map(fn($path)=>$ctx->db->get($path),$paths);
}
function analytics_series_zero(): array { return ['pageViewsHome'=>0,'pageViewsCatalog'=>0,'heatClicksHome'=>0,'heatClicksCatalog'=>0,'siteWhatsappClicks'=>0,'catalogWhatsappClicks'=>0,'quoteFormSubmits'=>0,'detailsOpens'=>0,'photoViews'=>0]; }
function analytics_report(ApiContext $ctx): never {
    $range=analytics_range($ctx);
    $limitRaw=array_key_exists('leadLimit',$ctx->query)?analytics_number($ctx->query['leadLimit']):200;
    $leadLimit=$limitRaw===null?200:(int)min(1000,max(0,$limitRaw));
    $series=[];
    foreach($range['stamps'] as $day) $series[$day]=['day'=>$day]+analytics_series_zero();
    $visitors=[];$sessions=[];$closeCount=0;$closeDuration=0;$itemMap=[];
    $events=$ctx->db->list('analytics_events',[['day','>=',$range['fromDay']],['day','<=',$range['toDay']]],null,'ASCENDING',0);
    foreach($events as $data) {
        $type=analytics_string($data['type']??null,64);$page=analytics_string($data['page']??null,200);$day=analytics_string($data['day']??null,16);
        if ($type===''||$page===''||!isset($series[$day])) continue;
        $anon=analytics_string($data['anonId']??null,80);$session=analytics_string($data['sessionId']??null,80);$itemId=analytics_string($data['itemId']??null,200);$itemType=analytics_string($data['itemType']??null,32);$itemName=analytics_string($data['itemName']??null,140);
        if ($type==='page_view') {
            if($anon!=='')$visitors[$anon]=true;if($session!=='')$sessions[$session]=true;
            if($page==='/')$series[$day]['pageViewsHome']++;if($page==='/catalogo')$series[$day]['pageViewsCatalog']++;
        }
        $counters=['site_whatsapp_click'=>'siteWhatsappClicks','catalog_whatsapp_click'=>'catalogWhatsappClicks','quote_form_submit'=>'quoteFormSubmits','catalog_details_open'=>'detailsOpens','catalog_photo_view'=>'photoViews'];
        if(isset($counters[$type]))$series[$day][$counters[$type]]++;
        if($type==='catalog_details_close'&&($duration=analytics_field_number($data,'durationMs'))!==null){$closeCount++;$closeDuration+=$duration;}
        if($itemId!==''&&in_array($type,['catalog_details_open','catalog_photo_view','catalog_whatsapp_click'],true)){
            $entry=$itemMap[$itemId]??['itemId'=>$itemId,'detailsOpens'=>0,'photoViews'=>0,'whatsappClicks'=>0,'quoteFormSubmits'=>0];
            if($itemType!=='')$entry['itemType']=$itemType;if($itemName!=='')$entry['itemName']=$itemName;
            $field=['catalog_details_open'=>'detailsOpens','catalog_photo_view'=>'photoViews','catalog_whatsapp_click'=>'whatsappClicks'][$type];$entry[$field]++;$itemMap[$itemId]=$entry;
        }
    }
    $paths=[];
    foreach($range['stamps'] as $day)foreach(['home','catalogo'] as $pageKey)foreach(['desktop','mobile'] as $device)$paths[]='analytics_heatmap_bins/'.$pageKey.'_'.$device.'_'.$day;
    foreach(analytics_many($ctx,$paths) as $data){
        if(!is_array($data))continue;$day=analytics_string($data['day']??null,16);$page=analytics_string($data['page']??null,200);$hits=analytics_field_number($data,'hits')??0;
        if(!isset($series[$day])||!$hits)continue;if($page==='/')$series[$day]['heatClicksHome']+=$hits;if($page==='/catalogo')$series[$day]['heatClicksCatalog']+=$hits;
    }
    $leads=[];
    if($leadLimit>0){
        $start=(int)strtotime($range['fromDay'].'T00:00:00Z')*1000;$end=(int)strtotime($range['toDay'].'T00:00:00Z')*1000+86399999;
        foreach($ctx->db->list('analytics_leads',[['ts','>=',$start],['ts','<=',$end]],'ts','DESCENDING',$leadLimit) as $data){
            $leadType=analytics_string($data['leadType']??null,64);if($leadType==='')continue;
            $ts=analytics_field_number($data,'ts')??(int)floor(microtime(true)*1000);
            $entry=['id'=>$data['id'],'leadType'=>$leadType,'page'=>analytics_string($data['page']??null,200),'device'=>analytics_device(analytics_string($data['device']??null,16)),'ts'=>$ts,'day'=>analytics_string($data['day']??null,16)?:analytics_day($ts)];
            foreach(['itemId'=>200,'itemType'=>32,'itemName'=>140,'leadName'=>120,'leadCompany'=>160,'leadPhone'=>40,'leadEmail'=>200,'leadCnpj'=>32,'leadState'=>64,'leadCity'=>80,'leadMessage'=>1200] as $key=>$max){$value=analytics_string($data[$key]??null,$max);if($value!=='')$entry[$key]=$value;}
            if(($attachments=analytics_field_number($data,'leadAttachmentsCount'))!==null)$entry['leadAttachmentsCount']=$attachments;
            $leads[]=$entry;
        }
    }
    $totals=analytics_series_zero();
    foreach($series as $entry)foreach(array_keys($totals) as $key)$totals[$key]+=$entry[$key];
    $totals+=['uniqueVisitors'=>count($visitors),'uniqueSessions'=>count($sessions),'avgDetailsDurationMs'=>$closeCount>0?(int)floor($closeDuration/$closeCount+.5):0];
    $items=array_values($itemMap);
    usort($items,fn($a,$b)=>($b['whatsappClicks']<=>$a['whatsappClicks'])?:($b['detailsOpens']<=>$a['detailsOpens'])?:strcmp($a['itemName']??$a['itemId'],$b['itemName']??$b['itemId']));
    unset($range['stamps']);
    $ctx->json($range+['totals'=>$totals,'series'=>array_values($series),'items'=>$items,'leads'=>$leads]);
}
function api_analytics(ApiContext $ctx): bool {
    if(!str_starts_with($ctx->path,'/api/analytics/'))return false;
    if($ctx->method==='GET'&&preg_match('~^/api/analytics/lead-records/([^/]+)$~D',$ctx->path,$match)){
        $ctx->requireRole(['admin']);
        if(!preg_match('/^[A-Za-z0-9_-]{1,200}$/D',$match[1]))throw new ApiError('invalid_lead_id',400);
        $row=$ctx->db->get('analytics_leads/'.$match[1]);if(!$row)throw new ApiError('lead_not_found',404);
        $normalized=av2_normalize_lead($row,(int)floor(microtime(true)*1000));if(!$normalized)throw new ApiError('lead_not_found',404);
        $lead=['id'=>$match[1],'ts'=>$normalized['ts'],'datePrecision'=>$normalized['datePrecision'],'page'=>$normalized['page']?:null,'device'=>in_array($normalized['device'],['desktop','mobile'],true)?$normalized['device']:null]+analytics_lead_payload($row);
        if(empty($lead['leadCity'])&&$normalized['leadCity']!=='')$lead['leadCity']=$normalized['leadCity'];
        if(empty($lead['leadState'])&&$normalized['leadState']!=='')$lead['leadState']=$normalized['leadState'];
        if(($itemId=analytics_string($row['itemId']??null,100))!=='')$lead['itemId']=$itemId;
        if(($itemName=analytics_string($row['itemName']??null,140))!=='')$lead['itemName']=$itemName;
        if(($normalized['trackingVersion']??null)===2)$lead['trackingVersion']=2;
        if(($normalized['collectionMode']??null)==='lead_only')$lead['collectionMode']='lead_only';
        $lead['historical']=($normalized['trackingVersion']??null)!==2&&($row['collectionMode']??null)!=='lead_only';
        $lead['attributionKnown']=($normalized['trackingVersion']??null)===2&&(bool)array_filter([$normalized['previousPage']??'',$normalized['landingPage']??'',$normalized['quoteSourcePage']??'']);
        header('Cache-Control: no-store, private');$ctx->json(['lead'=>$lead]);
    }
    // Native PHP has no local MMDB reader. It must never locate the reverse
    // proxy/hosting server or manufacture a city from a request header.
    if($ctx->path==='/api/analytics/location'&&$ctx->method==='GET')$ctx->json(['geo'=>null,'geoToken'=>null,'expiresAt'=>null]);
    if($ctx->path==='/api/analytics/events'&&$ctx->method==='POST'){
        if(array_key_exists('privacyMode',$ctx->body))$ctx->json(av2_collect_lead_only($ctx,$ctx->body),202);
        if(array_key_exists('trackingVersion',$ctx->body))$ctx->json(av2_collect($ctx,$ctx->body),202);
        $body=$ctx->body;$now=(int)floor(microtime(true)*1000);$day=analytics_day($now);
        $type=analytics_string($body['type']??null,64);$page=analytics_string($body['page']??null,200);
        if($type===''||$page==='')throw new ApiError('type and page are required',400);
        $values=[];foreach(['itemId'=>200,'itemType'=>32,'itemName'=>140,'anonId'=>80,'sessionId'=>80] as $key=>$max){$value=analytics_string($body[$key]??null,$max);if($value!=='')$values[$key]=$value;}
        $numbers=[];foreach(['viewportW','viewportH','clientX','clientY','scrollY','docH','durationMs','photoIndex'] as $key)$numbers[$key]=analytics_field_number($body,$key);
        $device=analytics_device(analytics_string($body['device']??null,16),$numbers['viewportW']);
        $normX=$numbers['clientX']!==null&&$numbers['viewportW']!==null&&$numbers['viewportW']>0?min(1,max(0,$numbers['clientX']/$numbers['viewportW'])):null;
        $normY=$numbers['clientY']!==null&&$numbers['scrollY']!==null&&$numbers['docH']!==null&&$numbers['docH']>0?min(1,max(0,($numbers['clientY']+$numbers['scrollY'])/$numbers['docH'])):null;
        if($type==='heat_click'&&$normX!==null&&$normY!==null){
            $pageKey=analytics_page_key($page);$key=min(59,max(0,(int)floor($normX*60))).'_'.min(39,max(0,(int)floor($normY*40)));
            $ctx->db->increment('analytics_heatmap_bins/'.$pageKey.'_'.$device.'_'.$day,['hits'=>1,'counts.'.$key=>1],['page'=>$page,'pageKey'=>$pageKey,'device'=>$device,'day'=>$day,'gridW'=>60,'gridH'=>40,'updatedAt'=>$ctx->now()]);
            $ctx->json(['ok'=>true],202);
        }
        $event=['type'=>$type,'page'=>$page,'ts'=>$now,'day'=>$day,'device'=>$device]+$values;
        foreach(['durationMs','photoIndex'] as $key)if($numbers[$key]!==null)$event[$key]=$numbers[$key];
        if($normX!==null&&$normY!==null){$event['normX']=$normX;$event['normY']=$normY;foreach(['viewportW','viewportH'] as $key)if($numbers[$key]!==null)$event[$key]=$numbers[$key];}
        $ctx->db->create('analytics_events',$event);
        $counter=['catalog_details_open'=>'detailsOpens','catalog_photo_view'=>'photoViews','catalog_whatsapp_click'=>'whatsappClicks'][$type]??null;
        if($counter&&!empty($values['itemId'])){
            $base=['itemId'=>$values['itemId'],'createdAt'=>$ctx->now(),'updatedAt'=>$ctx->now()];foreach(['itemType','itemName'] as $key)if(isset($values[$key]))$base[$key]=$values[$key];
            $ctx->db->increment('analytics_item_totals/'.$values['itemId'],[$counter=>1],$base);
        }
        if($type==='quote_form_submit')$ctx->db->transaction(function($db)use($type,$page,$device,$now,$day,$values,$body){$db->create('analytics_leads',['leadType'=>$type,'page'=>$page,'device'=>$device,'ts'=>$now,'day'=>$day]+$values+analytics_lead_payload($body));$db->increment('analytics_meta/site',['leadRevision'=>1],['lastLeadAt'=>$now]);});
        $ctx->json(['ok'=>true],202);
    }
    if($ctx->method!=='GET'||!in_array($ctx->path,['/api/analytics/items','/api/analytics/leads','/api/analytics/report','/api/analytics/heatmap','/api/analytics/insights','/api/analytics/revision'],true))return false;
    $ctx->requireRole(['admin']);
    if($ctx->path==='/api/analytics/revision'){$meta=$ctx->db->get('analytics_meta/site')??[];$last=$meta['lastLeadAt']??null;$ctx->json(['leadRevision'=>(int)av2_nonnegative($meta['leadRevision']??null,PHP_INT_MAX),'lastLeadAt'=>(is_int($last)||is_float($last))&&is_finite((float)$last)&&$last>=0?$last:null]);}
    if($ctx->path==='/api/analytics/insights')av2_insights($ctx);
    if($ctx->path==='/api/analytics/items')$ctx->json(['items'=>$ctx->db->list('analytics_item_totals',[],null,'ASCENDING',0)]);
    if($ctx->path==='/api/analytics/leads'){
        $raw=array_key_exists('limit',$ctx->query)?analytics_number($ctx->query['limit']):100;$limit=$raw===null?100:(int)min(500,max(1,$raw));
        $ctx->json(['leads'=>$ctx->db->list('analytics_leads',[],'ts','DESCENDING',$limit)]);
    }
    if($ctx->path==='/api/analytics/report')analytics_report($ctx);
    $range=analytics_range($ctx);$page=analytics_string($ctx->query['page']??null,200)?:'/';$device=analytics_device(analytics_string($ctx->query['device']??null,16));$pageKey=analytics_page_key($page);
    $paths=array_map(fn($day)=>'analytics_heatmap_bins/'.$pageKey.'_'.$device.'_'.$day,$range['stamps']);$counts=[];$hits=0;
    foreach(analytics_many($ctx,$paths) as $data){if(!is_array($data))continue;if(is_int($data['hits']??null)||is_float($data['hits']??null))$hits+=$data['hits'];foreach(is_array($data['counts']??null)?$data['counts']:[] as $key=>$value){$count=analytics_number($value);if($count!==null)$counts[$key]=($counts[$key]??0)+$count;}}
    unset($range['stamps']);
    $ctx->json(['page'=>$page,'device'=>$device]+$range+['gridW'=>60,'gridH'=>40,'hits'=>$hits,'max'=>$counts?max(0,...array_values($counts)):0,'counts'=>$counts?:new stdClass()]);
}
