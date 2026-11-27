<?php
declare(strict_types=1);

function accepts_lossless_webp(string $accept): bool {
    foreach(explode(',',$accept) as $part){
        $parameters=array_map('trim',explode(';',$part));
        if(strtolower(array_shift($parameters))!=='image/webp')continue;
        $quality=1.0;
        foreach($parameters as $parameter)if(preg_match('/^q\s*=\s*([0-9.]+)$/i',$parameter,$match))$quality=(float)$match[1];
        if($quality>0)return true;
    }
    return false;
}

/** Local preview counterpart of the generated Apache static rewrite rules. */
function serve_lossless_image(string $path): bool {
    if(!str_starts_with($path,'/imagens_megabox/'))return false;
    $manifestFile=__DIR__.'/image-variants.json';
    if(!is_file($manifestFile))return false;
    $manifest=json_decode(file_get_contents($manifestFile),true);
    $entry=$manifest['images'][$path]??null;
    if(!is_array($entry))return false;
    $root=dirname(__DIR__);
    $source=$root.$path;
    if(!is_file($source))return false;
    $useWebp=accepts_lossless_webp($_SERVER['HTTP_ACCEPT']??'');
    $variant=(string)($entry['variant']??'');
    if(!preg_match('~^assets/optimized-images/[a-f0-9]{64}\.webp$~',$variant)||!is_file($root.'/'.$variant))$useWebp=false;
    if(filemtime($source)>filemtime($manifestFile))$useWebp=false;
    $file=$useWebp?$root.'/'.$variant:$source;
    $etag='"'.($useWebp?$entry['variantSha256']:hash_file('sha256',$source)).'"';
    $size=filesize($file);$modified=filemtime($file);
    header('Content-Type: '.($useWebp?'image/webp':'image/png'));
    header('Vary: Accept');
    header('Cache-Control: public, max-age=86400');
    header('ETag: '.$etag);
    header('Last-Modified: '.gmdate('D, d M Y H:i:s',$modified).' GMT');
    header('Accept-Ranges: bytes');
    $incoming=$_SERVER['HTTP_IF_NONE_MATCH']??null;
    if($incoming!==null){foreach(explode(',',$incoming) as $candidate)if(trim($candidate)==='*'||preg_replace('~^W/~','',trim($candidate))===$etag){http_response_code(304);exit;}}
    elseif(isset($_SERVER['HTTP_IF_MODIFIED_SINCE'])&&($since=strtotime($_SERVER['HTTP_IF_MODIFIED_SINCE']))!==false&&$modified<=$since){http_response_code(304);exit;}
    $start=0;$end=$size-1;
    $range=$_SERVER['HTTP_RANGE']??'';
    $ifRange=$_SERVER['HTTP_IF_RANGE']??null;
    if($ifRange!==null&&$ifRange!==$etag){$date=strtotime($ifRange);if($date===false||$date<$modified)$range='';}
    if(preg_match('/^bytes=(\d*)-(\d*)$/',$range,$match)&&($match[1]!==''||$match[2]!=='')){
        if($match[1]==='')$start=max(0,$size-(int)$match[2]);
        else{$start=(int)$match[1];if($match[2]!=='')$end=min($end,(int)$match[2]);}
        if($start>$end||$start>=$size){http_response_code(416);header('Content-Range: bytes */'.$size);header('Content-Length: 0');exit;}
        http_response_code(206);header('Content-Range: bytes '.$start.'-'.$end.'/'.$size);
    }
    header('Content-Length: '.($end-$start+1));
    if(($_SERVER['REQUEST_METHOD']??'GET')==='HEAD')exit;
    $handle=fopen($file,'rb');fseek($handle,$start);$remaining=$end-$start+1;
    while($remaining>0&&!feof($handle)){$bytes=fread($handle,min(65536,$remaining));if($bytes===false)break;echo $bytes;$remaining-=strlen($bytes);}
    fclose($handle);
    exit;
}
