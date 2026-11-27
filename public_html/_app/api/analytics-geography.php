<?php
declare(strict_types=1);

// Geography bases are deliberately distinct: signed approximate visitor
// location, location named by a public page, and location declared by a lead.
function av2_geo_key(string $value):string {
    if(class_exists('Normalizer'))$value=Normalizer::normalize($value,Normalizer::FORM_D)?:$value;
    $value=preg_replace('/\p{M}/u','',$value)??$value;
    $value=strtr($value,['Á'=>'A','À'=>'A','Â'=>'A','Ã'=>'A','Ä'=>'A','á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','É'=>'E','È'=>'E','Ê'=>'E','Ë'=>'E','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','Í'=>'I','Ì'=>'I','Î'=>'I','Ï'=>'I','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','Ó'=>'O','Ò'=>'O','Ô'=>'O','Õ'=>'O','Ö'=>'O','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','Ú'=>'U','Ù'=>'U','Û'=>'U','Ü'=>'U','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','Ç'=>'C','ç'=>'c']);
    return preg_replace('/[^a-z0-9]/','',strtolower($value))??'';
}
function av2_geo_catalog():array {
    static $catalog=null;if($catalog!==null)return $catalog;
    $public=dirname(__DIR__,2);$pages=json_decode((string)@file_get_contents($public.'/assets/analytics-pages.json'),true)?:[];$municipalities=json_decode((string)@file_get_contents($public.'/assets/br-cities.json'),true)?:[];
    $catalog=['pages'=>[],'states'=>[],'cities'=>[]];
    foreach($pages['pages']??[] as $page)if(is_string($page['path']??null))$catalog['pages'][$page['path']]=$page;
    foreach($pages['states']??[] as $state)foreach([$state['code']??'',$state['name']??''] as $label)if($label!=='')$catalog['states'][av2_geo_key($label)]=$state;
    foreach($municipalities['cities']??[] as $city)$catalog['cities'][av2_geo_key($city['state']??'').':'.av2_geo_key($city['city']??'')]=$city;
    return $catalog;
}
function av2_place_name(mixed $value):string {$name=analytics_string($value,100);return preg_match('/^[\p{L}\p{M}\s.\x27()-]*$/u',$name)?$name:'';}
function av2_coordinate(mixed $value,float $min,float $max):?float{return (is_int($value)||is_float($value))&&is_finite((float)$value)&&$value>=$min&&$value<=$max?(float)$value:null;}
function av2_visitor_place(mixed $value):?array {
    if(!is_array($value))return null;$country=strtoupper(analytics_string($value['country']??null,2));if(!preg_match('/^[A-Z]{2}$/',$country))return null;
    $catalog=av2_geo_catalog();$state=$country==='BR'?($catalog['states'][av2_geo_key(analytics_string($value['state']??null,100))]??null):null;$rawCity=av2_place_name($value['city']??null);$city=$state?($catalog['cities'][av2_geo_key($state['code']).':'.av2_geo_key($rawCity)]??null):null;
    return ['country'=>$country,'state'=>$state['code']??'','city'=>$city['city']??$rawCity,'lat'=>av2_coordinate($value['lat']??null,-90,90),'lon'=>av2_coordinate($value['lon']??null,-180,180),'source'=>'dbip-city-lite','approximate'=>true];
}
function av2_page_metadata(string $page):array {return av2_geo_catalog()['pages'][$page]??['title'=>$page];}
function av2_page_place(string $page):?array {
    $catalog=av2_geo_catalog();$data=$catalog['pages'][$page]??null;if(!$data)return null;$state=$catalog['states'][av2_geo_key($data['state']??'')]??null;if(!$state)return null;$rawCity=av2_place_name($data['city']??null);$city=$catalog['cities'][av2_geo_key($state['code']).':'.av2_geo_key($rawCity)]??null;
    // Administrative regions and neighborhoods retain a known UF and their
    // own label; they are never moved onto another municipality's coordinates.
    return ['country'=>'BR','state'=>$state['code'],'city'=>$city['city']??$rawCity,'lat'=>$city['lat']??($rawCity?null:$state['lat']),'lon'=>$city['lon']??($rawCity?null:$state['lon']),'source'=>'page','approximate'=>false];
}
function av2_lead_place(?array $lead):?array {
    if(!$lead)return null;$catalog=av2_geo_catalog();$state=$catalog['states'][av2_geo_key(analytics_string($lead['leadState']??$lead['state']??null,100))]??null;if(!$state)return null;$rawCity=av2_place_name($lead['leadCity']??$lead['city']??null);$city=$catalog['cities'][av2_geo_key($state['code']).':'.av2_geo_key($rawCity)]??null;
    return ['country'=>'BR','state'=>$state['code'],'city'=>$city['city']??$rawCity,'lat'=>$city['lat']??($rawCity?null:$state['lat']),'lon'=>$city['lon']??($rawCity?null:$state['lon']),'source'=>'lead_declared','approximate'=>false];
}
function av2_geo_filter(array $query):array {
    $basis=$query['geoBasis']??'visitor';if($basis==='')$basis='visitor';if(!in_array($basis,['visitor','page','lead'],true))throw new ApiError('invalid_geography_filter',400);
    foreach(['state','city'] as $key)if(array_key_exists($key,$query)&&!is_string($query[$key]))throw new ApiError('invalid_geography_filter',400);
    $stateValue=analytics_string($query['state']??null,100);$city=av2_place_name($query['city']??null);$catalog=av2_geo_catalog();$state=$stateValue!==''?($catalog['states'][av2_geo_key($stateValue)]??null):null;
    if(($stateValue!==''&&!$state)||(!empty($query['city'])&&($city===''||preg_match_all('/./us',$query['city'])>100)))throw new ApiError('invalid_geography_filter',400);
    return ['geoBasis'=>$basis,'state'=>$state['code']??'','city'=>$city];
}
function av2_matches_place(?array $place,array $filter):bool {if(empty($filter['state'])&&empty($filter['city']))return true;return $place!==null&&$place['country']==='BR'&&(empty($filter['state'])||$place['state']===$filter['state'])&&(empty($filter['city'])||av2_geo_key($place['city'])===av2_geo_key($filter['city']));}
function av2_lead_fingerprint(array $row):string {return analytics_string($row['sessionId']??null,100).'|'.(string)($row['ts']??'').'|'.av2_safe_path($row['page']??null);}
function av2_lead_index(array $leads):array {
    $result=['id'=>[],'fingerprint'=>[]];foreach($leads as $lead){if(!empty($lead['id']))$result['id'][$lead['id']]=$lead;$result['fingerprint'][av2_lead_fingerprint($lead)][]=$lead;}return $result;
}
function av2_event_lead(array $row,array $index):?array {
    if(($row['leadType']??'')==='quote_form_submit')return $row;
    if(($row['trackingVersion']??null)===2){$id=$row['id']??'';return $index['id'][$id]??$index['id']['v2_'.($row['eventId']??'')]??null;}
    $matches=$index['fingerprint'][av2_lead_fingerprint($row)]??[];return count($matches)===1?$matches[0]:null;
}
function av2_quote_origin(array $row,array $views):string {
    $view=$views[$row['pageViewId']??'']??[];
    foreach(['quoteSourcePage','previousPage','landingPage'] as $key){$page=av2_safe_path($row[$key]??null)?:av2_safe_path($view[$key]??null);if($page)return $page;}
    return av2_safe_path($row['page']??null);
}
function av2_row_place(array $row,string $basis,array $views,array $leadIndex):?array {
    if($basis==='lead')return av2_lead_place(av2_event_lead($row,$leadIndex));
    if($basis==='page')return av2_page_place(($row['type']??$row['leadType']??'')==='quote_form_submit'?av2_quote_origin($row,$views):av2_safe_path($row['page']??null));
    $view=$views[$row['pageViewId']??'']??[];return av2_visitor_place($row['visitorGeo']??null)?:av2_visitor_place($view['visitorGeo']??null);
}
