// Keep the original rendering code's storage interface, but persist by garment.
const fields=['annot','cat','dates','meta','rev','se','second','sg'];
const storageKey=field=>'wardrobe_'+field+'_v1';
const cacheKey='cloud-cursor-v1';

function unpack(doc){
  const data={...doc.sections,wardrobe_new_v1:[],wardrobe_del_v1:[]};
  for(const [id,record] of Object.entries(doc.garments).reverse()){
    data.wardrobe_new_v1.push(record.item);
    if(record.deleted) data.wardrobe_del_v1.push(id);
    for(const field of fields){
      if(field in record) (data[storageKey(field)]??={})[id]=record[field];
    }
  }
  return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]));
}

function pack(state){
  const sections=Object.fromEntries(Object.entries(state).map(([k,v])=>[k,JSON.parse(v)]));
  const garments=Object.create(null);
  const deleted=new Set(sections.wardrobe_del_v1||[]);
  for(const item of sections.wardrobe_new_v1||[]){
    const row={item,deleted:deleted.has(item.i)};
    for(const field of fields){
      const attrs=sections[storageKey(field)];
      if(attrs && Object.hasOwn(attrs,item.i)) row[field]=attrs[item.i];
    }
    garments[item.i]=row;
  }
  for(const key of [...fields,'new','del']) delete sections[storageKey(key)];
  return {garments,sections};
}

async function loadCloud(){
  let cached;
  try{cached=JSON.parse(sessionStorage.getItem(cacheKey));}catch{}
  const query=cached?'?uid='+cached.uid+'&since='+cached.revision:'';
  const doc=await request('wardrobe/sync'+query);
  if(!doc.reset){
    for(const group of ['garments','sections']) doc[group]={...cached[group],...doc[group]};
  }
  // Only cache an acknowledged snapshot. Always revalidate the session on reload.
  try{sessionStorage.setItem(cacheKey,JSON.stringify(doc));}catch{}
  return {...doc,state:unpack(doc)};
}

function forgetCache(){
  try{sessionStorage.removeItem(cacheKey);}catch{}
}

function uploader(uid){
  const refs=new Map();
  async function replace(value){
    if(typeof value==='string' && /^data:image\/(jpeg|png|webp);base64,/i.test(value)){
      if(!refs.has(value)){
        const bytes=Uint8Array.from(atob(value.split(',')[1]),c=>c.charCodeAt(0));
        const r=await fetch('/api/wardrobe/images?uid='+uid,{method:'POST',body:bytes});
        if(!r.ok) throw r.status;
        refs.set(value,(await r.json()).url);
      }
      return refs.get(value);
    }
    if(value && typeof value==='object'){
      for(const k of Object.keys(value)) value[k]=await replace(value[k]);
    }
    return value;
  }
  return replace;
}

function differences(old,next){
  const patch={garments:{},sections:{}};
  for(const group of Object.keys(patch)){
    for(const [key,value] of Object.entries(next[group])){
      if(JSON.stringify(old[group][key])!==JSON.stringify(value)) patch[group][key]=value;
    }
  }
  return Object.keys(patch.garments).length||Object.keys(patch.sections).length ? patch : null;
}
