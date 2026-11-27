// Reproducible public DB-IP City Lite asset. Never send visitor IPs to DB-IP.
// Database is too large for GitHub; install the pinned verified release at build.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {promisify}=require('node:util');
const TARGET=path.resolve(__dirname,'../data/dbip-city-lite.mmdb');
const URL='https://download.db-ip.com/free/dbip-city-lite-2026-11.mmdb.gz';
const HASH='5f64491f77c2c78b56cd83a88db4ea6c4666874322da38805498bbb754ccc735';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function main(){
 try{const current=await fs.readFile(TARGET);if(sha(current)===HASH){console.log('DB-IP City Lite 2026-11: verified local asset.');return;}}catch(error){if(error.code!=='ENOENT')throw error;}
 const response=await fetch(URL,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('DB-IP download failed: '+response.status);
 const declared=Number(response.headers.get('content-length'));if(declared>100*1024*1024)throw Error('Unexpected database download size');
 const chunks=[];let received=0;for await(const chunk of response.body){received+=chunk.length;if(received>100*1024*1024)throw Error('Database download exceeds limit');chunks.push(chunk);}
 const data=await promisify(zlib.gunzip)(Buffer.concat(chunks),{maxOutputLength:180*1024*1024});
 if(sha(data)!==HASH)throw Error('DB-IP database SHA256 mismatch');
 await fs.mkdir(path.dirname(TARGET),{recursive:true});const temporary=TARGET+'.download';await fs.writeFile(temporary,data);await fs.rename(temporary,TARGET);
 console.log('DB-IP City Lite 2026-11: downloaded and SHA256 verified.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
