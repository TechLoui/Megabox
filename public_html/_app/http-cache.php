<?php
declare(strict_types=1);

/** Revalidate public markup while always fetching live data through /api. */
function public_html_not_modified(string $html, int $modified): bool {
    header('Cache-Control: public, max-age=0, must-revalidate');
    $etag='W/"'.hash('sha256',$html).'"';
    header('ETag: '.$etag);
    if($modified>0)header('Last-Modified: '.gmdate('D, d M Y H:i:s',$modified).' GMT');
    if(!in_array($_SERVER['REQUEST_METHOD']??'GET',['GET','HEAD'],true)||http_response_code()!==200)return false;
    $incoming=$_SERVER['HTTP_IF_NONE_MATCH']??null;
    if($incoming!==null){
        foreach(explode(',',$incoming) as $candidate){
            $candidate=trim($candidate);
            if($candidate==='*')return true;
            // Apache may append its encoding suffix to the same weak validator.
            $candidate=preg_replace('~^W/~','',$candidate);
            $candidate=preg_replace('~-(?:gzip|br)"$~','"',$candidate);
            if(hash_equals(substr($etag,2),$candidate))return true;
        }
        return false;
    }
    $since=isset($_SERVER['HTTP_IF_MODIFIED_SINCE'])?strtotime($_SERVER['HTTP_IF_MODIFIED_SINCE']):false;
    return $modified>0&&$since!==false&&$modified<=$since;
}
