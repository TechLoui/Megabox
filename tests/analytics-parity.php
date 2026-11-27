<?php
declare(strict_types=1);
// Test-only pure reporting bridge. Accepts fixture JSON on stdin; never contacts
// a service, obtains credentials, or writes a document or output file.
require __DIR__.'/native-support.php';
$fixture=json_decode((string)file_get_contents('php://stdin'),true,512,JSON_THROW_ON_ERROR);
if(!is_array($fixture)||!is_array($fixture['queries']??null)||!is_int($fixture['now']??null))throw new RuntimeException('Invalid analytics parity fixture.');
$results=[];
foreach($fixture['queries'] as $query){
    $range=av2_range($query,$fixture['now']);
    $results[]=av2_build_insights($fixture['views']??[],$fixture['events']??[],$fixture['bins']??[],$range,$fixture['now'],['truncatedCollections'=>$fixture['truncatedCollections']??[]],$fixture['leads']??[]);
}
echo json_encode($results,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES).PHP_EOL;
