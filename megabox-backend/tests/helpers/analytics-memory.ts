const copy=<T>(value:T):T=>structuredClone(value);
const valueAt=(data:any,key:string)=>key.split(".").reduce((value,part)=>value?.[part],data);
const merge=(before:any,incoming:any,merging:boolean):any=>{
  if(incoming?.constructor?.name==="NumericIncrementTransform")return (typeof before==="number"?before:0)+incoming.operand;
  if(Array.isArray(incoming))return copy(incoming);
  if(incoming&&typeof incoming==="object"){
    const next:any=merging&&before&&typeof before==="object"?copy(before):{};
    for(const [key,value]of Object.entries(incoming))next[key]=merge(before?.[key],value,merging);
    return next;
  }
  return incoming;
};
class Snapshot {
  id:string;exists:boolean;
  constructor(public ref:Ref,private value:any){this.id=ref.id;this.exists=value!==undefined;}
  data(){return this.exists?copy(this.value):undefined;}
}
class Ref {
  id:string;
  constructor(public store:AnalyticsMemory,public path:string){this.id=path.split("/").at(-1)!;}
  async get(){this.store.docReads++;return new Snapshot(this,this.store.rows.get(this.path));}
  async set(data:any,options?:any){this.store.write(this.path,data,!!options?.merge);}
  async create(data:any){if(this.store.rows.has(this.path))throw Object.assign(new Error("ALREADY_EXISTS"),{code:6});this.store.write(this.path,data,false);}
}
class Query {
  constructor(public store:AnalyticsMemory,public path:string,private filters:any[]=[],private cap=Infinity,private order?:[string,string],private fields?:string[]){}
  where(field:string,op:string,value:any){return new Query(this.store,this.path,[...this.filters,[field,op,value]],this.cap,this.order,this.fields);}
  limit(cap:number){return new Query(this.store,this.path,this.filters,cap,this.order,this.fields);}
  orderBy(field:string,direction="asc"){return new Query(this.store,this.path,this.filters,this.cap,[field,direction],this.fields);}
  select(...fields:string[]){return new Query(this.store,this.path,this.filters,this.cap,this.order,fields);}
  doc(id="auto_"+String(++this.store.ids).padStart(8,"0")){return new Ref(this.store,this.path+"/"+id);}
  async add(data:any){const ref=this.doc();await ref.create(data);return ref;}
  async get(){
    this.store.queryReads++;
    let records=[...this.store.rows].filter(([path,data])=>path.startsWith(this.path+"/")&&!path.slice(this.path.length+1).includes("/")&&this.filters.every(([field,op,expected])=>{const actual=valueAt(data,field);return op==="=="?actual===expected:op===">="?actual>=expected:op==="<="?actual<=expected:false;}));
    if(this.order){const [field,direction]=this.order;records.sort((a,b)=>{const av=valueAt(a[1],field),bv=valueAt(b[1],field);return (av<bv?-1:av>bv?1:0)*(direction.toLowerCase()==="desc"?-1:1);});}
    const docs=records.slice(0,this.cap).map(([path,data])=>new Snapshot(this.store.doc(path),this.fields?Object.fromEntries(this.fields.filter(field=>valueAt(data,field)!==undefined).map(field=>[field,valueAt(data,field)])):data));
    return {docs,size:docs.length,empty:docs.length===0};
  }
}
export class AnalyticsMemory {
  rows=new Map<string,any>();ids=0;queryReads=0;docReads=0;
  private tail:Promise<unknown>=Promise.resolve();
  constructor(seed:Record<string,any>={}){for(const [path,value]of Object.entries(seed))this.rows.set(path,copy(value));}
  collection(path:string){return new Query(this,path);}
  doc(path:string){return new Ref(this,path);}
  async getAll(...refs:Ref[]){return Promise.all(refs.map(ref=>ref.get()));}
  write(path:string,data:any,merging:boolean){this.rows.set(path,merge(this.rows.get(path),data,merging));}
  async runTransaction<T>(callback:(transaction:any)=>Promise<T>):Promise<T>{
    const operation=this.tail.then(async()=>{
      const writes:any[]=[];let writing=false;
      const transaction:any={get:async(ref:Ref)=>{if(writing)throw new Error("Read after transaction write");return ref.get();}};
      for(const method of ["set","create"])transaction[method]=(ref:Ref,data:any,options?:any)=>{writing=true;writes.push([method,ref,data,options]);return transaction;};
      const value=await callback(transaction);
      for(const [method,ref]of writes)if(method==="create"&&this.rows.has(ref.path))throw new Error("ALREADY_EXISTS");
      for(const [method,ref,data,options]of writes)this.write(ref.path,data,method==="set"&&!!options?.merge);
      return value;
    });
    this.tail=operation.catch(()=>undefined);return operation;
  }
  batch(){const writes:any[]=[];const result:any={};for(const method of ["set","create"])result[method]=(ref:Ref,data:any,options?:any)=>{writes.push([method,ref,data,options]);return result;};result.commit=async()=>this.runTransaction(async(tx:any)=>{for(const [method,ref,data,options]of writes)tx[method](ref,data,options);});return result;}
}
