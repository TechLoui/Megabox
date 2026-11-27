import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),supportSource=await readFile(new URL('public_html/assets/client-portal-support.js',root),'utf8');
const chunks='public_html/_next/static/chunks/';
let checks=0;const check=(value,message)=>{assert.ok(value,message);checks++;};
const store=new Map();const storage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
const form={responsavel:'Responsável',email:'cliente@example.test',telefone:'1100000000',razaoSocial:'Empresa',cnpj:'00000000000100',endereco:'Rua exemplo',password:'typed-password',confirmPassword:'typed-password'};
const reply=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
function environment({role='unknown',uid='new-client',email=form.email,request=async()=>reply({ok:true}),createError=null,signInError=null}={}){
 const events=[],user={uid,email,getIdToken:async(force)=>{events.push(['idToken',force]);return 'private-id-token';}};
 const firebase={createUserWithEmailAndPassword:async(auth,mail,password)=>{events.push(['create',mail,password]);if(createError)throw createError;return {user};},signInWithEmailAndPassword:async(auth,mail,password)=>{events.push(['signIn',mail,password]);if(signInError)throw signInError;return {user};},getIdTokenResult:async()=>({claims:{role}}),signOut:async()=>{events.push(['signOut']);},deleteUser:async()=>{throw Error('Account deletion must never occur');}};
 const window={fetch:async(...args)=>{events.push(['request',...args]);return request(...args);},sessionStorage:storage,location:{href:'https://example.test/cadastro/cliente/?token=private-invite',replace:value=>events.push(['replace',value]),assign:value=>events.push(['assign',value]),reload:()=>events.push(['reload'])}};
 const context=vm.createContext({window,globalThis:null,console,URLSearchParams,AbortController,Error,Date,setTimeout,clearTimeout,document:{documentElement:{dataset:{}}},fetch:window.fetch});context.globalThis=context;
 vm.runInContext(supportSource,context);
 return {context,window,firebase,user,events,support:window.MegaboxClientSupport};
}
async function factory(env,file,id,imports){vm.runInContext(await readFile(new URL(chunks+file,root),'utf8'),env.context);const entry=env.context.TURBOPACK.at(-1);const index=entry.indexOf(id);assert.ok(index>0,'factory found');const exports={};entry[index+1]({i:id=>imports[id]||{},s:values=>{for(let i=0;i<values.length;i+=2)exports[values[i]]=values[i+1]();}});return exports;}
const jsx=(type,props)=>({type,props});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const find=(node,predicate)=>{if(!node||typeof node!=='object')return null;if(predicate(node))return node;for(const value of Object.values(node.props||{})){for(const child of Array.isArray(value)?value:[value]){const found=find(child,predicate);if(found)return found;}}return null;};
async function signupFactory(env){let index=0;const states=['private-invite',form,null,false],setters=[];const React={useState:initial=>{const i=index++;return [states[i]??initial,value=>{states[i]=value;setters.push([i,value]);}];},useEffect:()=>{}};class FirebaseError extends Error{};
 const exports=await factory(env,'87549cb0fae3c0db.js',98222,{43476:{jsx,jsxs:jsx},31809:{useLocalizeNode:()=>value=>value},746:{firebaseAuth:{}},18357:env.firebase,76510:{FirebaseError},18566:{useRouter:()=>({replace:value=>env.events.push(['router',value])})},71645:React});
 const tree=exports.default();const renderedForm=find(tree,node=>node.type==='form');check(renderedForm.props.method==='post','registration fallback form cannot serialize passwords into URL');return {submit:renderedForm.props.onSubmit,states,setters};
}
// Run the actual registration module factory, then reload all JS in a fresh VM.
store.clear();let env=environment({request:async()=>{throw TypeError('network down');}});let signup=await signupFactory(env);await signup.submit({preventDefault(){}});
check(env.events.filter(event=>event[0]==='create').length===1,'first attempt creates exactly one Firebase account');
check(store.size===1,'a pending registration can survive reload');
const hint=JSON.parse([...store.values()][0]);assert.deepEqual(Object.keys(hint).sort(),['createdAt','email','uid']);checks++;
check(!JSON.stringify([...store]).includes(form.password)&&!JSON.stringify([...store]).includes('private-invite')&&!JSON.stringify([...store]).includes('private-id-token'),'no password, invite token or ID token is persisted');
env=environment({request:async url=>url.endsWith('/branches')?reply({error:'not active'},403):reply({ok:true})});signup=await signupFactory(env);await signup.submit({preventDefault(){}});
check(env.events.some(event=>event[0]==='signIn'&&event[2]===form.password),'cold reload resumes only after password authentication');
check(!env.events.some(event=>event[0]==='create'),'cold resume never creates a second account');
check(env.events.filter(event=>event[0]==='request').map(event=>event[1]).join('|')==='/api/clients/me/branches|/api/auth/register','resume verifies existing branches before posting registration');
check(store.size===0&&env.events.some(event=>event[0]==='replace'&&event[1]==='/login/cliente/'),'successful registration clears pending hint and reaches login');
// HTTP failures, including definitive validation errors, never delete an account.
for(const status of [400,410,429,500]){store.clear();env=environment({request:async()=>reply({message:'Falha controlada'},status)});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(store.size===1&&signup.states[2]?.includes('Falha controlada'),'HTTP '+status+' preserves account and offers a retry');}
// Completed transaction followed by lost response: retry must not use the invite again.
env=environment({role:'client',request:async url=>url.endsWith('/branches')?reply({items:[{id:'branch-existing',accountId:'new-client'}]}):Promise.reject(Error('registration must not be repeated'))});signup=await signupFactory(env);await signup.submit({preventDefault(){}});
check(env.events.filter(event=>event[0]==='request').length===1&&store.size===0,'completed profile is recognized without reusing invite or overwriting existing data');
// A hint can never grant access: password, UID, current role and ownership matter.
function seed(uid='new-client',createdAt=Date.now()){store.set('megabox:registration:pending',JSON.stringify({uid,email:form.email,createdAt}));}
seed();env=environment({signInError:Error('Senha inválida')});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(!env.events.some(event=>event[0]==='request'),'wrong password cannot register or read profile');
seed('someone-else');env=environment();signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(!env.events.some(event=>event[0]==='request')&&env.events.some(event=>event[0]==='signOut'),'forged UID hint is rejected before API requests');
for(const role of ['admin','seller']){seed();env=environment({role});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(!env.events.some(event=>event[0]==='request'),'staff role '+role+' cannot be linked as client');}
seed();env=environment({role:'client',request:async()=>reply({items:[]})});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(env.events.filter(event=>event[0]==='request').length===1,'active profile without branches is not overwritten');
seed('new-client',Date.now()-25*60*60*1000);env=environment({createError:Object.assign(Error('already exists'),{code:'auth/email-already-in-use'})});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(!env.events.some(event=>event[0]==='signIn'||event[0]==='request'),'expired hint cannot link an existing account');
store.clear();env=environment({createError:Object.assign(Error('already exists'),{code:'auth/email-already-in-use'})});signup=await signupFactory(env);await signup.submit({preventDefault(){}});check(!env.events.some(event=>event[0]==='signIn'||event[0]==='request'),'ordinary existing account requires normal login');
// Exercise the actual portal factory and its loader callback, with deferred races.
env=environment();const callbacks=[],stateValues=[],stateEvents=[];let stateIndex=0;const react={useState:initial=>{const i=stateIndex++;stateValues[i]=initial;return [initial,value=>{stateValues[i]=typeof value==='function'?value(stateValues[i]):value;stateEvents.push([i,stateValues[i]]);}];},useRef:initial=>({current:initial}),useCallback:fn=>{callbacks.push(fn);return fn;},useMemo:fn=>fn(),useEffect:()=>{}};
const requests=[];env.context.fetch=async(url,init)=>new Promise(resolve=>requests.push({url,init,resolve}));
const portal=await factory(env,'7233ab4cb7798741.railwayfix1.js',9125,{47167:{default:{env:{}}},43476:{jsx,jsxs:jsx,Fragment:'fragment'},57688:{default:'image'},22016:{default:'link'},71645:react,18566:{useRouter:()=>({replace(){}}),useSearchParams:()=>new URLSearchParams()},26895:{useAuth:()=>({getToken:async()=>'fixture',signOutUser:async()=>{},user:{uid:'client',email:form.email}})}});
portal.default();const branchLoad=callbacks.find(fn=>String(fn).includes('MegaboxClientSupport.loadBranch'));check(typeof branchLoad==='function','actual portal factory delegates to guarded loader');
const oldRequest=branchLoad('branch old');await tick();const newerRequest=branchLoad('branch/new');await tick();
check(stateValues[0].length===0&&Object.keys(stateValues[10]).length===0,'switch immediately hides previous shipment and profile data');
check(requests[0].init.signal.aborted,'previous branch network requests are aborted');
check(requests[2].url.includes('branchId=branch%2Fnew'),'branch IDs stay URL encoded');
requests[2].resolve(reply({items:[{id:'shipment-new',code:'NEW'}]}));requests[3].resolve(reply({branchName:'Current branch',email:'current@example.test'}));await newerRequest;
requests[0].resolve(reply({items:[{id:'shipment-old',code:'OLD'}]}));requests[1].resolve(reply({branchName:'Old branch'}));await oldRequest;
check(stateValues[0][0].id==='shipment-new'&&stateValues[10].branchName==='Current branch','late response cannot replace current branch data');
const failure=branchLoad('failure');await tick();requests[4].resolve(reply({error:'unavailable'},500));requests[5].resolve(reply({branchName:'must not appear'}));await assert.rejects(failure,/filial selecionada/);checks++;
check(stateValues[0].length===0&&Object.keys(stateValues[10]).length===0,'one failed endpoint cannot mix successful profile with empty shipments');
// Unknown role renders a useful recovery state instead of an indefinite null.
let effects=[];env=environment();const guard=await factory(env,'94d2a6712199a13d.js',94376,{43476:{jsx,Fragment:'fragment'},71645:{useEffect:fn=>effects.push(fn)},18566:{useRouter:()=>({replace:value=>env.events.push(['router',value])})},26895:{useAuth:()=>({user:{uid:'fixture'},role:'unknown',loading:false,signOutUser:async()=>{env.events.push(['logout']);}})}});
const unknown=guard.default?guard.default({role:'client',fallback:'/login/cliente/',children:'private'}):Object.values(guard)[0]({role:'client',fallback:'/login/cliente/',children:'private'});
check(unknown?.type==='main'&&JSON.stringify(unknown).includes('Vamos retomar seu acesso'),'unresolved profile has actionable visible state');
const exit=find(unknown,node=>node.type==='button'&&node.props.children==='Sair e entrar novamente');await exit.props.onClick();check(env.events.some(event=>event[0]==='logout')&&env.events.some(event=>event[0]==='assign'),'unresolved account can leave safely');
console.log(JSON.stringify({ok:true,checks,verified:['actual compiled registration and portal factories','cold reload registration resume','password/UID/staff/expired-hint rejection','HTTP and lost-response retry without account deletion','no secret persistence','branch race/abort/encoding/atomic failure','useful unknown-role state']},null,2));
