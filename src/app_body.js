<script>
/* ===== 00_head.js · 全局状态与初始化：ITEMS 组装、SEED、localStorage 键、通用小工具 ===== */
const BASE_ITEMS = __ITEMS__;
const SEED = __SEED__;
const LS_NEW = 'wardrobe_new_v1';
const NEW_ITEMS = lsGet(LS_NEW, (SEED&&SEED.items)||[]);
const LS_DEL = 'wardrobe_del_v1';
const LS_CAT = 'wardrobe_cat_v1';
const CATOVR = lsGet(LS_CAT, (SEED&&SEED.cat)||{});
const LS_SUBDEF = 'wardrobe_subdef_v1';
const SUBDEF = lsGet(LS_SUBDEF, (SEED&&SEED.sdef)||{});
const LS_SUBORD = 'wardrobe_subord_v1';
const SUBORD = lsGet(LS_SUBORD, (SEED&&SEED.sord)||{});
const LS_SECOND = 'wardrobe_second_v1';
const SECOND = lsGet(LS_SECOND, (SEED&&SEED.second)||{});
function arr(v){ return Array.isArray(v) ? v : (v ? [v] : []); }
function secondOf(rid){ return ((itemById(rid)||{}).s2||[]).concat(SECOND[rid]||[]); }
let DEL = lsGet(LS_DEL, []);
const LS_SE = 'wardrobe_se_v1';
const SEO = lsGet(LS_SE, (SEED&&SEED.seo)||{});
function saveSEO(){ try{ lsSet(LS_SE, SEO); }catch(e){} }
const ITEMS = NEW_ITEMS.concat(BASE_ITEMS);
ITEMS.forEach(x=>{ x.kc = x.k; x.k = normCat(x.k); if(x.se1||x.se2) x.se = [x.se1,x.se2].filter(Boolean); else if(SEO[x.i]) x.se = SEO[x.i]; if(DEL.indexOf(x.i)>=0) x.del=1; });
window.ITEMS = ITEMS;

const SEED_CHECKS = __CHECKS__;

/* ===== 04_idb.js · 打卡照片仓库（IndexedDB）===== */
/* 背景：打卡照片原本是 canvas 的 data URI，直接整条塞进 localStorage，
   localStorage 每域只有约 5MB，十几张就把配额撑爆（实测抛 QuotaExceededError），
   而 lsSet 失败是静默的 → "打卡打完、刷新就没了"。
   现在照片改存 IndexedDB（额度几十 MB 起），localStorage 里只留一个 'idb:key' 引用。
   兼容：老记录里的 data URI 原样还能显示；07_ck_slim 会把它们一次性搬进 IDB。 */

const IDB_NAME = 'wardrobe_ph_v1', IDB_STORE = 'ph';
let IDB_P = null;

function idbOpen(){
  if(IDB_P) return IDB_P;
  IDB_P = new Promise((res, rej)=>{
    try{
      if(!window.indexedDB) return rej(new Error('no-indexeddb'));
      const r = indexedDB.open(IDB_NAME, 1);
      r.onupgradeneeded = ()=>{
        const db = r.result;
        if(!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      r.onsuccess = ()=>res(r.result);
      r.onerror = ()=>rej(r.error || new Error('idb-open-fail'));
    }catch(e){ rej(e); }
  });
  return IDB_P;
}
function idbPut(key, val){
  return idbOpen().then(db=>new Promise((res, rej)=>{
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(val, key);
    tx.oncomplete = ()=>res(key);
    tx.onerror = ()=>rej(tx.error || new Error('idb-put-fail'));
    tx.onabort = ()=>rej(tx.error || new Error('idb-abort'));
  }));
}
function idbGet(key){
  return idbOpen().then(db=>new Promise((res, rej)=>{
    const tx = db.transaction(IDB_STORE, 'readonly');
    const rq = tx.objectStore(IDB_STORE).get(key);
    rq.onsuccess = ()=>res(rq.result == null ? '' : rq.result);
    rq.onerror = ()=>rej(rq.error || new Error('idb-get-fail'));
  }));
}
function idbDel(key){
  return idbOpen().then(db=>new Promise((res, rej)=>{
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = ()=>res(1);
    tx.onerror = ()=>rej(tx.error || new Error('idb-del-fail'));
  }));
}
function idbSize(){
  return idbOpen().then(db=>new Promise((res)=>{
    const tx = db.transaction(IDB_STORE, 'readonly');
    const rq = tx.objectStore(IDB_STORE).count();
    rq.onsuccess = ()=>res(rq.result || 0);
    rq.onerror = ()=>res(-1);
  })).catch(()=>-1);
}

/* ---- 引用格式 ---- */
function isIdbPh(ph){ return typeof ph === 'string' && ph.slice(0, 4) === 'idb:'; }
function phKeyOf(ph){ return String(ph).slice(4); }

/* dataURI → Blob（老照片进 IDB 用） */
function dataURLtoBlob(d){
  const parts = String(d).split(',');
  const head = (parts[0] || '').match(/:(.*?);/);
  const bstr = atob(parts[1] || '');
  const u8 = new Uint8Array(bstr.length);
  for(let i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
  return new Blob([u8], { type: head ? head[1] : 'image/jpeg' });
}

/* ---- 渲染：HTML 片段 + 异步回填 ---- */
const PH_URL_CACHE = {};
function idbURL(key){
  if(PH_URL_CACHE[key]) return Promise.resolve(PH_URL_CACHE[key]);
  return idbGet(key).then(v=>{
    if(!v) return '';
    try{
      const u = (typeof v === 'string') ? URL.createObjectURL(dataURLtoBlob(v)) : URL.createObjectURL(v);
      PH_URL_CACHE[key] = u;
      return u;
    }catch(e){ return ''; }
  }).catch(()=>'');
}
/* 传 ph 值，返回 <img> 片段；IDB 引用先占位，由 hydratePh 异步补 src */
function phImg(ph, cls, lazy){
  if(!ph) return '';
  const c = cls || '';
  if(isIdbPh(ph)){
    return `<img class="${c}" data-phk="${esc(phKeyOf(ph))}"${lazy ? ' loading="lazy"' : ''} alt="">`;
  }
  return `<img class="${c}" src="${ph}"${lazy ? ' loading="lazy"' : ''} alt="">`;
}
function hydratePh(){
  const nodes = document.querySelectorAll('img[data-phk]');
  for(let i = 0; i < nodes.length; i++){
    const el = nodes[i];
    if(el._phDone) continue;
    el._phDone = 1;
    idbURL(el.getAttribute('data-phk')).then(u=>{
      if(u) el.src = u;
      else el.setAttribute('data-phmiss', '1');
    });
  }
}

/* 页面里任何地方新渲染出 <img data-phk>，自动从 IndexedDB 取图回填。
   用一个 debounce 的 MutationObserver 兜住所有渲染入口，不用逐个页面改。 */
(function(){
  if(!window.MutationObserver) return;
  let t = null;
  const mo = new MutationObserver(()=>{
    if(t) return;
    t = setTimeout(()=>{ t = null; hydratePh(); }, 120);
  });
  const start = ()=>mo.observe(document.documentElement, { childList:true, subtree:true });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* ===== 05_tags.js · 标签体系：品类 / 风格 / 场景 / 季节 词表与归一 ===== */
/* ---------- 全局标签（品类 / 风格 / 场景）--------- */
const LS_TAGS = 'wardrobe_tags_v1';
const DEFAULT_TAGS = {
  cats: ['T恤','衬衫','针织','吊带','外套','裤装','裙子','鞋','包','配饰'],
  styles: ['知性','千金','休闲','帅气','复古','明亮','清冷','温柔','少女','文艺','通勤','街头','法式','中性','度假','运动','正式','居家','其他'],
  scenes: [],
  alias: {}
};
let TAGS = Object.assign({}, DEFAULT_TAGS, (SEED&&SEED.tags)||{}, lsGet(LS_TAGS, {}));
TAGS.cats   = (Array.isArray(TAGS.cats) && TAGS.cats.length) ? TAGS.cats : DEFAULT_TAGS.cats.slice();
TAGS.styles = (Array.isArray(TAGS.styles) && TAGS.styles.length) ? TAGS.styles : DEFAULT_TAGS.styles.slice();
TAGS.scenes = Array.isArray(TAGS.scenes) ? TAGS.scenes : [];
TAGS.alias  = TAGS.alias || {};
function saveTags(){ try{ lsSet(LS_TAGS, TAGS); }catch(e){} }
function saveSEO(){ try{ lsSet(LS_SE, SEO); }catch(e){} }
let CATS = ['全部'].concat(TAGS.cats);
const L1 = ['外套','针织','裤装','裙子','T恤','衬衫','吊带','鞋','包','配饰'];
const SUBRULES = {
  '外套':[['皮衣',/皮/],['羽绒服',/羽绒/],['大衣',/大衣|呢|风衣/],['棉服',/棉服|棉衣|花苞|棉/],['西装',/西装/],['夹克',/夹克|机车|冲锋|机能|防风|bomber/],['马甲',/马甲|背心式/],['防晒衣',/防晒/]],
  '针织':[['开衫',/开衫/],['毛衣',/毛衣|套头|针织衫|打底衫|面膜纱/],['针织背心',/背心/]],
  '裤装':[['牛仔裤',/牛仔/],['打底裤',/打底|羊毛裤|毛裤/],['工装裤',/工装|机能|伞兵/],['短裤',/短裤/],['阔腿裤',/阔腿|弯刀|超模|聪明裤|喇叭|直筒|烟管/],['西裤',/西装/],['休闲裤',/休闲|速干|冰丝|运动|卫裤|登山/]],
  '裙子':[['短裙',/短裙/],['半裙',/半裙/],['长裙',/长裙/],['连衣裙',/连衣裙/]],
  'T恤':[['短袖',/短袖/],['长袖',/长袖|罩衫/]],
  '衬衫':[['牛仔衬衫',/牛仔/],['丝质',/真丝|缎|醋酸/]],
  '吊带':[['针织',/针织/],['丝质',/丝|缎/]],
  '鞋':[['靴',/靴/],['单鞋',/单鞋|玛丽珍|乐福/],['运动鞋',/运动|跑|球鞋/]],
};
const RE_DRESS = /连衣裙|吊带裙|背心裙|浴衣|和服|礼服/;
const RE_SHORT = /短裙|短款|短裤裙|42裙|JK/i;
const RE_LONG = /长裙|长款|及踝|马面|大摆|拖地/;
function normCat(k){ return (k==='裙装'||k==='连衣裙') ? '裙子' : k; }
function catOf(it){ const o=CATOVR[it.i]; return normCat((o&&o.k) ? o.k : (it.kc||it.k)); }
function subOf(it){
  const o=CATOVR[it.i];
  if(o && o.sub) return o.sub;
  if(it.sub) return it.sub;
  const k = catOf(it), n = it.n||'';
  if(k==='裙子'){
    if((it.kc||it.k)==='连衣裙' || RE_DRESS.test(n)) return '连衣裙';
    if(RE_SHORT.test(n)) return '短裙';
    if(RE_LONG.test(n)) return '长裙';
    return '半裙';
  }
  const rs = SUBRULES[k] || []; for(const [nn,re] of rs){ if(re.test(n)) return nn; }
  return '其他';
}
function subNames(k){
  return (SUBRULES[k]||[]).map(r=>r[0]).concat(SUBDEF[k]||[], ['其他']).filter((v,i,a)=>a.indexOf(v)===i);
}
const RETIRED = '已淘汰';
function isRet(it){ return it.st===RETIRED || !!it.del; }
/* sg：季节筛选键（'全部'/'冬'/'春秋'/'夏'/'未标'），不传或'全部'＝不按季节过滤。
   衣橱左栏的数字必须跟当前季节筛选同步，否则会出现"筛了秋但数字还是全年"。 */
function catCount(c, sg){
  const pass = x => !sg || sg==='全部' || sgMatch(x, sg);
  if(c==='全部') return ITEMS.filter(x=>!isRet(x) && pass(x)).length;
  if(c===RETIRED) return ITEMS.filter(isRet).length;
  return ITEMS.filter(x=>!isRet(x) && catOf(x)===c && pass(x)).length;
}
function orderedSubNames(k){
  const base = subNames(k); const o = SUBORD[k] || [];
  return base.slice().sort((a,b)=>{
    const ia=o.indexOf(a), ib=o.indexOf(b);
    if(ia<0 && ib<0) return 0;
    if(ia<0) return 1;
    if(ib<0) return -1;
    return ia-ib;
  });
}
function subList(c, sg){
  const pass = x => !sg || sg==='全部' || sgMatch(x, sg);
  const base = (c==='全部' ? ITEMS.filter(x=>!isRet(x)) : ITEMS.filter(x=>!isRet(x) && catOf(x)===c)).filter(pass);
  const order = orderedSubNames(c);
  const cnt = {};
  base.forEach(x=>{ const s=subOf(x); cnt[s]=(cnt[s]||0)+1; });
  return order.filter(s=>cnt[s]).map(s=>({s, n:cnt[s]}));
}
/* App 只露气质词（2026-12-24 用户定：场合不打标、App 里也不要看到场合词）。
   场合标签仍留在飞书 Base 的存量数据里，不在这里出现。 */
const ITEM_STY = ['休闲通勤','文艺复古','知性优雅','千金','明媚少女','时尚酷感','利落正式','功能型'];
const STY_ALIAS = {'休闲':'休闲通勤','通勤':'休闲通勤','街头':'时尚酷感','运动':'休闲通勤','正式':'利落正式','度假':'休闲通勤','居家':'休闲通勤','松弛':'休闲通勤','文艺':'文艺复古','复古':'文艺复古','学院':'文艺复古','知性':'知性优雅','优雅':'知性优雅','中性':'知性优雅','利落':'利落正式','帅气':'时尚酷感','清冷':'知性优雅','温柔':'明媚少女','明媚':'明媚少女','明亮':'明媚少女','少女':'明媚少女'};
/* 旧词（已从词表移除的场合/气质词）不再占位：读时视为空，并把有效词前移 */
function styNorm(it){
  if(!it) return it;
  let a = ITEM_STY.includes(it.se1)?it.se1:'';
  let b = ITEM_STY.includes(it.se2)?it.se2:'';
  if(!a && b){ a=b; b=''; }
  it.se1=a; it.se2=b; it.se=[a,b].filter(Boolean);
  return it;
}
const SCENES = ['通勤','约会','居家','运动','正式场合'];
const LS_CK = 'wardrobe_checks_v2';
const LS_AN = 'wardrobe_annot_v1';
const LS_DT = 'wardrobe_dates_v1';
const WD = ['一','二','三','四','五','六','日'];

const S = { tab:'wardrobe', cat:'全部', sub:'全部', sort:'def', sortView:'cat', mxYear:null, mxCell:null, stSeasons:[], q:'', picked:[], scene:'通勤', feel:'', inspSg:[], inspSty:'', inspSty2:'',
  recDate:'', ckAsk:null, pickerCat:'全部', pickerSel:[], pickerBack:'record', limit:30, nameEdit:null, rend:0,
  lsub:'look', lookMode:'scene', anchor:null, anchorWhy:'', anchorTags:[], spendYear:null, spendSel:null, open:{},  inspText:'', inspIds:[], inspPh:'', inspPhs:[], inspRep:-1, inspSc:'通勤', iSg:'全部', iSty:'全部', iLink:false, lSty:[], lSg:'', lEv:'', lFlags:{}, wE:null, wCat:'', wCl:'', wMt:'', wUrl:'', wPrice:'', wTimes:'', wWhy:'', dCat:'针织', dName:'', dPrice:'', dTimes:'', dPh:'', decResult:null,
  ym:{y:new Date().getFullYear(), m:new Date().getMonth()+1}, sel:'', fselSes:[], incShoes:false, budFold:!!lsGet('wd_budfold',0), budOpen:!!lsGet('wd_budopen',0), budSg:[], budYear:null, budDrill:null };

function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function money(n){ if(n==null||n==='') return '—'; const v=Number(n); return '¥'+v.toLocaleString('zh-CN',{maximumFractionDigits:v<100?2:0}); }
function pad(n){ return String(n).padStart(2,'0'); }
function lsGet(k,d){ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } }
/* 轻提示：内嵌浏览器里 alert/confirm 常常静默失效，改用页面内提示 */
let TOAST_T = null;
function toast(msg, ms){
  let el = document.getElementById('toastBox');
  if(!el){ el = document.createElement('div'); el.id='toastBox'; el.className='toastbox'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(TOAST_T);
  TOAST_T = setTimeout(()=>{ el.classList.remove('on'); }, ms||2200);
}
/* 任何图片加载失败：换成米色占位卡，不再露破图问号 */
const IMG_FALLBACK = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="#F2EDE6"/><text x="120" y="154" font-size="12" fill="#AAAAAA" text-anchor="middle" font-family="sans-serif">图片没加载出来</text><text x="120" y="176" font-size="11" fill="#C4C4C4" text-anchor="middle" font-family="sans-serif">重新传一张就好</text></svg>');
document.addEventListener('error', e=>{
  const t = e.target;
  if(t && t.tagName === 'IMG' && !t.dataset.fb){ t.dataset.fb = '1'; t.src = IMG_FALLBACK; }
}, true);
function todayStr(){ const d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }

let ANNOT = lsGet(LS_AN, (SEED&&SEED.annot)||{});
/* ANNOT 的唯一写盘出口。历史上按钮没带 data-r 时 ANNOT[undefined] 会变成字符串键 "undefined"，
   还会留下 {fe:''} 这种清空感受后的空壳。这里在落盘前统一挡掉脏键、清掉空壳。 */
const LS_CLEARED = 'wardrobe_cleared_v1';
let CLEARED = lsGet(LS_CLEARED, []);
function saveAnnot(){
  const emptied = [];
  Object.keys(ANNOT).forEach(k=>{
    if(k==='undefined' || k==='null' || k==='NaN'){ delete ANNOT[k]; return; }
    const o = ANNOT[k];
    if(!o || typeof o!=='object'){ delete ANNOT[k]; return; }
    const alive = Object.keys(o).some(x=>{
      const v = o[x];
      if(v==null || v==='') return false;
      if(Array.isArray(v) && !v.length) return false;
      return true;
    });
    if(!alive){ emptied.push(k); delete ANNOT[k]; }
  });
  /* 2026-12-24 修：整条被清空的件必须留痕。
     原来直接 delete，结果导出里这一条凭空消失，回写时无法区分
     「这件从没打过标」和「她主动清空了所有标注」，Base 里的旧值就永远清不掉。
     现在记进 CLEARED，导出成 clr:[...]，回写时按"清空"处理。 */
  if(emptied.length){
    const set = new Set(CLEARED);
    emptied.forEach(k=>set.add(k));
    CLEARED = Array.from(set);
  }
  if(CLEARED.length){
    const live = new Set(Object.keys(ANNOT));
    const keep = CLEARED.filter(k=>!live.has(k));   /* 又改回有值的，从清空清单里撤掉 */
    if(keep.length!==CLEARED.length) CLEARED = keep;
  }
  lsSet(LS_CLEARED, CLEARED);
  return lsSet(LS_AN, ANNOT);
}
/* 一次性：清掉只存在于本地、对应单品已从衣橱删除的孤儿标注 */
(()=>{
  const K='wardrobe_orphan_clean_v1';
  if(lsGet(K,'')==='1') return;
  saveAnnot(); lsSet(K,'1');
})();
let DATEOV = lsGet(LS_DT, (SEED&&SEED.dates)||{});
let LOCAL_CK = lsGet(LS_CK, (SEED&&SEED.checks)||[]);
/* 已删除的打卡：本地一条墓碑，既挡住表里带回来的旧种子，也让导出的 ckDel 能在回写时删 Base 记录。
   键＝日期|单品ID集合|感受，和 Base 记录的天然身份一致，不依赖 record_id。 */
const LS_CKDEL = 'wardrobe_ck_del_v1';
let CKDEL = lsGet(LS_CKDEL, []);
function ckK(c){ return (c.d||'')+'|'+((c.ids||[]).slice().sort().join(','))+'|'+(c.fe||''); }
function ckDeleted(c){ return CKDEL.indexOf(ckK(c))>=0; }
function dropCheck(c){
  const k = ckK(c);
  if(CKDEL.indexOf(k)<0){ CKDEL.push(k); lsSet(LS_CKDEL, CKDEL); }
  const at = LOCAL_CK.findIndex(x=>ckK(x)===k);
  if(at>=0){ LOCAL_CK.splice(at,1); lsSet(LS_CK, LOCAL_CK); }
  delete STARS[ckKey(c)]; lsSet(LS_OOTD, STARS);
}
const LS_OOTD = 'wardrobe_ootd_v1';
let STARS = lsGet(LS_OOTD, {});
function ckKey(c){ return (c.d||'')+'|'+((c.ids||[]).slice().sort().join(',')); }
function isStar(c){ const k=ckKey(c); return STARS[k]!==undefined ? !!STARS[k] : !!c.star; }
function setStar(c,v){ STARS[ckKey(c)] = v; lsSet(LS_OOTD, STARS); }
/* 法式 19 件已在 Base 清空、等用户重打：localStorage 里的旧风格值不许复活。
   只清旧词（含'法式'），她重打写进的新 5 词照常保留。 */
const STY_STALE_RESET = new Set([]);
function styStale(rid,v){ return !!v && STY_STALE_RESET.has(rid) && (v==='法式' || !!STY_ALIAS[v]); }
const BASEV = {};
ITEMS.forEach(it=>{ BASEV[it.i] = {s:it.s||'', f:it.f||'', fe:it.fe||'', st:it.st||'', dt:it.dt||''}; });
ITEMS.forEach(it=>{ const a=ANNOT[it.i]; if(a){
  if(a.s) it.s=a.s; if(a.f) it.f=a.f; if(a.fe) it.fe=a.fe; if(a.st) it.st=a.st;
  if(a.n) it.n=a.n; if(a.k) it.k=normCat(a.k); if(a.sub) it.sub=a.sub;
  /* 主/副风格也必须回灌：92_router 打标时写进 ANNOT[rid].se1/se2，但这里长期只回灌 s/f 那几项，
     结果刷新页面后 it.se1 还是快照里的空值，界面上已标的风格全部"消失"（数据在 localStorage 里，
     只是没被应用回来）。se1/se2 为空字符串代表"主动清空"，所以 se2 用 !==undefined 判断。 */
  if(a.se1!==undefined) it.se1 = styStale(it.i,a.se1) ? '' : (STY_ALIAS[a.se1] || a.se1 || '');
  if(a.se2!==undefined) it.se2 = styStale(it.i,a.se2) ? '' : (STY_ALIAS[a.se2] || a.se2 || '');
  if(a.se1!==undefined || a.se2!==undefined) it.se=[it.se1,it.se2].filter(Boolean);
} const d=DATEOV[it.i]; if(d) it.dt=d; });

/* 真正待同步 = 与表内快照不一致的本地改动（历史上传过的旧记录不算） */
function pendState(){
  const ids = new Set();
  Object.keys(ANNOT).forEach(i=>{
    const a=ANNOT[i]||{}, b=BASEV[i];
    if(!b) return;
    if((a.s&&a.s!==b.s) || (a.f&&a.f!==b.f) || (a.fe&&a.fe!==b.fe) || (a.st&&a.st!==b.st)) ids.add(i);
  });
  Object.keys(DATEOV).forEach(i=>{ const b=BASEV[i]; if(b && DATEOV[i] && DATEOV[i]!==b.dt) ids.add(i); });
  const key=c=>c.d+'|'+(c.ids||[]).slice().sort().join(',')+'|'+(c.fe||'');
  const seedKeys = new Set(SEED_CHECKS.map(key));
  const ckPend = LOCAL_CK.filter(c=>!seedKeys.has(key(c)));
  return {ids:[...ids], ck:ckPend.length, ckAll:LOCAL_CK.length, newN:NEW_ITEMS.length, del:DEL.length, annotAll:Object.keys(ANNOT).length};
}

function pic(it, cls){
  if(it.img) return `<img class="${cls}" src="${it.img}" alt="${esc(it.c)}" loading="lazy" decoding="async" onerror="this.style.opacity=0">`;
  return `<div class="${cls} ph"><span>${esc(it.c)}</span></div>`;
}
function itemById(rid){ return ITEMS.find(x=>x.i===rid); }
function allChecks(){ return SEED_CHECKS.concat(LOCAL_CK).filter(c=>!ckDeleted(c)); }
function checkOn(date){ return allChecks().filter(c=>c.d===date); }

/* ===== 06_tab.js · 顶部 Tab 与视图切换 ===== */
/* ---------- Tab ---------- */
const TABS = [
  {k:'wardrobe', n:'衣橱', p:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'},
  {k:'cal', n:'日历', p:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>'},
  {k:'look', n:'搭配', p:'<path d="M12 3l2.2 4.5 5 .7-3.6 3.5.85 5-4.45-2.35-4.45 2.35.85-5-3.6-3.5 5-.7z"/>'},
  {k:'me', n:'分析', p:'<path d="M3.5 3.5v17h17"/><path d="M7.5 15.5l3.7-4.6 3 2.9 5.3-6.6"/>'}
];
document.body.insertAdjacentHTML('beforeend','<button class="fab" id="fab" data-act="additem" aria-label="录入单品">＋</button>');
document.getElementById('tabbar').innerHTML = TABS.map(t=>
  `<button class="tab${t.k===S.tab?' on':''}" data-act="tab" data-k="${t.k}">
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${t.p}</svg>
     <span>${t.n}</span></button>`).join('');

/* ===== 07_ck_slim.js · 本地用量读数 + 老打卡照片一次性搬进 IndexedDB ===== */
/* 背景：打卡照片原本是 canvas 出来的 data URI，整条塞进 localStorage；
   localStorage 每域只有约 5MB，十几张就写满，而 lsSet 失败是静默的，
   表现为"打卡打完、刷新就没了"。
   现在：①新照片直接进 IndexedDB（见 04_idb.js / saveCheck）
        ②这里把存量 data URI 一次性搬进 IDB，localStorage 只留 'idb:key' 引用。 */
function lsUsage(){
  let n = 0;
  try{
    for(let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      n += k.length + (localStorage.getItem(k) || '').length;
    }
  }catch(e){}
  return n;
}

(function(){
  const K = 'wardrobe_ck_idb_v1';
  if(lsGet(K, '') === '1') return;
  const list = (LOCAL_CK || []).filter(c => c.ph && !isIdbPh(c.ph));
  if(!list.length){ lsSet(K, '1'); return; }

  /* 等首屏渲染完再跑，别抢资源 */
  setTimeout(()=>{
    let moved = 0;
    function step(i){
      if(i >= list.length){
        if(moved && lsSet(LS_CK, LOCAL_CK)){
          lsSet(K, '1');
          try{ renderCal(); }catch(e){}
          toast('已把 ' + moved + ' 张打卡照片挪进更大的存储，本地空间腾出来了', 3200);
          console.log('[ck-idb] moved ' + moved + ' photos to IndexedDB');
        }else if(moved){
          console.log('[ck-idb] 搬完了但引用写不进 localStorage');
        }
        return;
      }
      const c = list[i];
      const key = 'ck_' + String(c.d || 'x') + '_' + i;
      idbPut(key, c.ph).then(()=>{
        c.ph = 'idb:' + key;
        moved++;
        step(i + 1);
      }).catch(err=>{
        console.log('[ck-idb] skip one: ' + (err && err.message));
        step(i + 1);
      });
    }
    step(0);
  }, 700);
})();

/* ===== 10_closet.js · 衣橱：列表、单品卡、分组 ===== */
/* ---------- 衣橱 ---------- */
function renderWardrobe(){
  const el = document.getElementById('v-wardrobe');
  /* 左栏：分类保留全量判断（季节筛完为 0 的分类也不隐藏，只是数字变 0），数字按当前季节筛选 */
  const sg = S.wsg || '全部';
  const rail = ['全部'].concat(L1.filter(c=>catCount(c))).concat(catCount(RETIRED)?[RETIRED]:[]).map(c=>
    `<button class="railitem${c===S.cat?' on':''}" data-act="cat" data-c="${c}"><span class="rn">${c}</span><span class="rc">${catCount(c, sg)}</span></button>`).join('');
  const subs = (S.cat==='全部' || S.cat===RETIRED) ? [] : subList(S.cat, sg);
  /* 换季节/换分类后，原来选中的二级类可能在新口径下一件都没有，退回「全部」 */
  if(S.cat!=='全部' && S.cat!==RETIRED && S.sub && S.sub!=='全部' && !subs.some(o=>o.s===S.sub)) S.sub='全部';
  const subAll = (S.cat==='全部' || S.cat===RETIRED) ? 0 : ITEMS.filter(x=>!isRet(x) && catOf(x)===S.cat && (!sg || sg==='全部' || sgMatch(x,sg))).length;
  const subHTML = (S.cat==='全部' || S.cat===RETIRED) ? '' :
    `<div class="subchips" id="subChips">${[{s:'全部',n:subAll}].concat(subs).map(o=>
      `<button class="subchip${o.s===S.sub?' on':''}" data-act="sub" data-s="${o.s}">${o.s} ${o.n}</button>`).join('')}</div>`;
  el.innerHTML = `
    <div class="wtop">
      <div class="search">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/></svg>
        <input id="q" placeholder="搜名字、品牌或编号" value="${esc(S.q)}">
      </div>
      <button class="sortb" data-act="filteropen" aria-label="筛选">筛选${((S.wsg&&S.wsg!=='全部')||(S.wsty&&S.wsty!=='全部'))?'<b class="fdot"></b>':''}</button>
      <button class="sortb" data-act="sortopen" aria-label="排序"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>排序</button>
    </div>
    <div class="wbrowse">
      <aside class="rail">${rail}</aside>
      <div class="pane">
        ${(sg && sg!=='全部')?`<div class="wstip">按「${sg==='未标'?'没标季节':sg}」统计 · <a data-act="wsg" data-k="全部">看全年</a></div>`:''}
        <div class="wfilter" id="wFilter">
        ${subHTML}
        </div>
        <div class="grid" id="wGrid"></div>
      </div>
    </div>`;
  document.getElementById('q').addEventListener('input', e=>{ S.q = e.target.value.trim(); renderWGrid(); });
  syncTopH();
  renderWGrid();
  bindSubDrag();
}
/* 二级标签：长按后可以拖着换位置 */
let SUPPRESS_SUB_CLICK = false;
function bindSubDrag(){
  const wrap = document.getElementById('subChips'); if(!wrap) return;
  let st = null;
  const chips = ()=>[...wrap.querySelectorAll('.subchip')].filter(c=>c.dataset.s!=='全部');
  function onMove(e){
    if(!st) return;
    if(!st.active){ return; }
    e.preventDefault();
    st.el.style.transform = `translateX(${e.clientX - st.sx}px)`;
    const wr = wrap.getBoundingClientRect();
    if(e.clientX > wr.right-46) wrap.scrollLeft += 10;
    else if(e.clientX < wr.left+46) wrap.scrollLeft -= 10;
  }
  function onUp(e){
    if(!st) return;
    clearTimeout(st.timer);
    const obj = st; st = null;
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onUp, true);
    obj.el.classList.remove('sdrag'); obj.el.style.transform='';
    wrap.classList.remove('sdraging');
    if(!obj.active) return;
    SUPPRESS_SUB_CLICK = true; setTimeout(()=>{ SUPPRESS_SUB_CLICK=false; }, 400);
    const cx = (e && e.clientX != null) ? e.clientX : obj.sx;
    const others = chips().filter(c=>c!==obj.el);
    let idx = others.length;
    for(let i=0;i<others.length;i++){
      const r = others[i].getBoundingClientRect();
      if(cx < r.left + r.width/2){ idx = i; break; }
    }
    const names = others.map(c=>c.dataset.s);
    names.splice(idx, 0, obj.el.dataset.s);
    SUBORD[S.cat] = names;
    lsSet(LS_SUBORD, SUBORD);
    const y = window.scrollY;
    renderWardrobe();
    window.scrollTo({top:y});
  }
  wrap.addEventListener('pointerdown', e=>{
    const el = e.target.closest('.subchip'); if(!el || el.dataset.s==='全部') return;
    const obj = {el, sx:e.clientX, sy:e.clientY, active:false, timer:null};
    obj.timer = setTimeout(()=>{
      if(st!==obj) return;
      obj.active = true;
      el.classList.add('sdrag'); wrap.classList.add('sdraging');
      document.addEventListener('pointermove', onMove, true);
      document.addEventListener('pointerup', onUp, true);
      document.addEventListener('pointercancel', onUp, true);
      try{ navigator.vibrate && navigator.vibrate(8); }catch(err){}
    }, 330);
    st = obj;
  });
  wrap.addEventListener('pointermove', e=>{
    if(!st || st.active) return;
    if(Math.abs(e.clientX-st.sx)>9 || Math.abs(e.clientY-st.sy)>9){ clearTimeout(st.timer); st=null; }
  });
  wrap.addEventListener('pointerup', onUp);
  wrap.addEventListener('pointercancel', onUp);
}
function syncTopH(){
  const tb = document.querySelector('.topbar');
  if(tb) document.documentElement.style.setProperty('--th', Math.round(tb.getBoundingClientRect().height)+'px');
}
window.addEventListener('resize', syncTopH);
let WALL = [];
function filtered(){
  let list = ITEMS.slice();
  if(S.sort==='untag') list = list.filter(x=>!x.s && !x.f);
  if(S.sort==='del') list = list.filter(x=>x.del);
  if(S.cat===RETIRED) list = list.filter(isRet);
  else if(S.cat!=='全部') list = list.filter(x=>!isRet(x) && catOf(x)===S.cat);
  else list = list.filter(x=>!isRet(x));
  if(S.cat!=='全部' && S.cat!==RETIRED && S.sub && S.sub!=='全部') list = list.filter(x=>subOf(x)===S.sub);
  if(S.wsg && S.wsg!=='全部') list = list.filter(x=>sgMatch(x, S.wsg));
  if(S.wsty && S.wsty!=='全部') list = list.filter(x=>styMatch(x, S.wsty));
  if(S.q){ const q=S.q.toLowerCase(); list = list.filter(x=>(x.n+x.b+x.c).toLowerCase().includes(q)); }
  if(S.sort==='untag') list.sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
  if(!S.sort || S.sort==='def') list.sort((a,b)=>(L1.indexOf(catOf(a))-L1.indexOf(catOf(b))) || (b.dt||'').localeCompare(a.dt||''));
  if(S.sort==='wear') list.sort((a,b)=>b.w-a.w || (b.p||0)-(a.p||0));
  if(S.sort==='cost') list.sort((a,b)=>{ const ca=a.w>0?(a.p||0)/a.w:1e9, cb=b.w>0?(b.p||0)/b.w:1e9; return ca-cb; });
  if(S.sort==='new') list.sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
  if(S.sort==='price') list.sort((a,b)=>(b.p||0)-(a.p||0));
  if((S.sortView||'cat')==='color') list.sort((a,b)=>String(a.cl||'~').localeCompare(String(b.cl||'~')));
  list.sort((a,b)=>(a.st==='闲置'?1:0)-(b.st==='闲置'?1:0));
  return list;
}
const FAVICON = '<span class="fav"><svg viewBox="0 0 24 24"><path d="M12 20.6C6.2 16.7 3.3 13.5 3.3 10c0-2.7 2.1-4.7 4.6-4.7 1.8 0 3.2.9 4.1 2.4 1-1.5 2.4-2.4 4.2-2.4 2.5 0 4.6 2 4.6 4.7 0 3.5-2.9 6.7-8.8 10.6z"/></svg></span>';
function sgLabel(it){
  const g = sgArr(it);
  if(!g.length) return '';
  if(g.length>=4) return '四季';
  const has = k=>g.indexOf(k)>=0;
  if(has('春') && has('秋') && !has('夏') && !has('冬')) return '春秋';
  const order = ['春','夏','秋','冬'];
  return order.filter(has).join('');
}
function sgMatch(it, key){
  if(!key || key==='全部') return true;
  const g = sgArr(it);
  if(key==='未标') return !g.length && !seFree(it);   /* 鞋不用标季节，不算「没标」 */
  if(seFree(it)) return true;                          /* 鞋四季通用 */
  if(key==='冬') return g.includes('冬');
  if(key==='夏') return g.includes('夏');
  if(key==='春秋') return g.includes('春') || g.includes('秋');
  return true;
}
function styArr(it){
  const v = it.se;
  if(Array.isArray(v)) return v.filter(Boolean);
  return v ? [v] : [];
}
function sty1Of(it){ return it.se1 || (Array.isArray(it.se)?it.se[0]:it.se) || ''; }
function sty2Of(it){ return it.se2 || (Array.isArray(it.se)?it.se[1]:'') || ''; }
function styMatch(it, key){
  if(!key || key==='全部') return true;
  const g = styArr(it);
  if(key==='未标') return !sty1Of(it) && !sty2Of(it);
  return g.indexOf(key)>=0;
}
function cardHTML(it){
  return `<article class="ic" data-act="item" data-r="${it.i}">
      ${pic(it,'pic')}
      ${it.s==='喜欢'?FAVICON:''}
      <div class="meta">
        <span class="code">${esc(it.c)}</span>
        <span class="nm">${esc(it.n)}</span>
        <span class="px">${money(it.p)}${it.w>0?` · 穿${it.w}次`:''}</span>
        ${sgLabel(it)?`<span class="sg">${sgLabel(it)}</span>`:''}
      </div>
    </article>`;
}
function renderWGrid(){
  WALL = filtered(); S.limit = 30; S.rend = 0;
  const g = document.getElementById('wGrid'); g.innerHTML='';
  const c = document.getElementById('wCount'); if(c) c.textContent = WALL.length+' 件';
  appendGrid();
}
function appendGrid(){
  const g = document.getElementById('wGrid'); if(!g) return;
  if(!WALL.length){ g.innerHTML = `<div class="empty" style="grid-column:1/-1">没有找到，换个词试试</div>`; S.rend=0; return; }
  if(S.rend == null) S.rend = 0;
  if(S.rend >= WALL.length) return;
  g.insertAdjacentHTML('beforeend', WALL.slice(S.rend, S.limit).map(cardHTML).join(''));
  S.rend = Math.min(S.limit, WALL.length);
}
/* 卡片长按：直接进改名 */
(function(){
  let t=null, tid=null, obj=null;
  const clr=()=>{ if(tid){ clearTimeout(tid); tid=null; } obj=null; };
  document.addEventListener('pointerdown', e=>{
    if(S.tab!=='wardrobe') return;
    const card = e.target.closest('#wGrid .ic'); if(!card) return;
    obj = {x:e.clientX, y:e.clientY, rid:card.dataset.r};
    const o = obj;
    tid = setTimeout(()=>{
      if(obj!==o) return;
      obj.done = true;
      try{ navigator.vibrate && navigator.vibrate(8); }catch(err){}
      S.nameEdit = o.rid; openItem(o.rid);
      SUPPRESS_SUB_CLICK = true; setTimeout(()=>{ SUPPRESS_SUB_CLICK=false; }, 400);
    }, 420);
  });
  document.addEventListener('pointermove', e=>{
    if(!obj || obj.done) return;
    if(Math.abs(e.clientX-obj.x)>9 || Math.abs(e.clientY-obj.y)>9) clr();
  });
  document.addEventListener('pointerup', ()=>{ clr(); });
  document.addEventListener('pointercancel', ()=>{ clr(); });
})();
window.addEventListener('scroll', ()=>{
  if(S.tab!=='wardrobe') return;
  const h = document.documentElement;
  if(h.scrollHeight - window.scrollY - window.innerHeight < 700 && S.limit < WALL.length){
    S.limit = Math.min(S.limit+30, WALL.length); appendGrid();
  }
}, {passive:true});

/* ================= 排期（提前安排下一周） ================= */
const LS_PLAN = 'wardrobe_plan_v1', LS_LOOKS = 'wardrobe_looks_v1', LS_PSTY = 'wardrobe_plansty_v1';
let PLAN = lsGet(LS_PLAN, (SEED&&SEED.plan)||{});
let LOOKS = lsGet(LS_LOOKS, (SEED&&SEED.looks)||[]);
/* 云端排期注入（2026-12-28）：只补本地还没有的日期，绝不覆盖她自己排的；按 SEED.planRev 只注入一次 */
const LS_PLAN_SEED = 'wardrobe_plan_seed_rev';
(function(){
  const rev = (SEED && SEED.planRev) || 0;
  if(!rev || lsGet(LS_PLAN_SEED, 0) >= rev) return;
  let added = 0;
  const repl = lsGet('wardrobe_plan_replaced_v1', {});
  Object.keys((SEED && SEED.plan) || {}).forEach(function(d){
    const ent = SEED.plan[d];
    if(!ent) return;
    if(ent.force){
      if(PLAN[d] && JSON.stringify(PLAN[d].ids) !== JSON.stringify(ent.ids)){ repl[d] = PLAN[d]; }
      PLAN[d] = ent; added++;
    } else if(!PLAN[d]){ PLAN[d] = ent; added++; }
  });
  if(added){ lsSet(LS_PLAN, PLAN); lsSet('wardrobe_plan_replaced_v1', repl); }
  lsSet(LS_PLAN_SEED, rev);
})();
/* 穿搭库预置：用户确认过的一套，只注入一次；她删掉后不再复活 */
const LS_LOOKS_SEED = 'wardrobe_looks_seed_v1';
const SEED_LOOKS_V1 = [];
(function(){
  if(lsGet(LS_LOOKS_SEED,'') === 'v2') return;
  const k = l => (l.ids||[]).slice().sort().join(',');
  const have = LOOKS.map(k);
  let add = 0;
  SEED_LOOKS_V1.forEach(l=>{ if(have.indexOf(k(l)) < 0){ LOOKS.push(l); add++; } });
  if(add) saveLooks();
  lsSet(LS_LOOKS_SEED, 'v2');
})();
/* 排期风格：按衣橱实际打的主风格动态生成，用户勾哪几个就只排哪几个（2026-12-26 改，原来硬编码 4 组） */
function buildPSTY(){
  const list = (typeof ITEM_STY!=='undefined' ? ITEM_STY : ['知性优雅','文艺复古','休闲通勤','千金','明媚少女','时尚酷感','利落正式'])
    .filter(k=>k!=='功能型' && k!=='居家');
  return list.map(k=>({k:k, tags:[k], hint:''}));
}
let PSTY = buildPSTY();
let PSTY_SEL = (()=>{ const v=lsGet(LS_PSTY,null); return Array.isArray(v) ? v.slice() : null; })();
let PSTY_STRICT = null;   /* 当前正在配的自定义标签：只从那批衣服里挑 */

function planStyStat(k){
  const isMain = pstyIsMain(k);
  const live = ITEMS.filter(x=>!isRet(x) && (isMain ? sty1Of(x)===k : (x.se||[]).includes(k)));
  const up = live.filter(x=>['T恤','衬衫','针织','吊带'].includes(x.k)).length;
  const dn = live.filter(x=>['裤装','裙装','裙子'].includes(x.k)).length;
  const dress = live.filter(x=>x.k==='连衣裙').length;
  const days = Math.min(up, dn) + dress;
  let why = '';
  if(!live.length) why = '没打标';
  else if(!up) why = '缺上装';
  else if(!dn && !dress) why = '缺下装';
  return {n:live.length, up:up, dn:dn, dress:dress, days:days, why:why};
}
/* 没存过就按数据自动勾（能凑出一套的才算）；存过就尊重她的勾选，包括全关 */
function pstyOn(){
  if(PSTY_SEL) return PSTY_SEL;
  // 没存过设置时的默认：只勾「件数够多、还能排出 3 套以上」的风格，避免一上来就排满 7 版
  return PSTY.filter(c=>{ const st=planStyStat(c.k); return st.n>=15 && st.days>=3; }).map(c=>c.k);
}
function pstyEnabled(){ const on=pstyOn(); return pstyAll().filter(c=>on.indexOf(c.k)>=0); }
/* 主风格 = ITEM_STY 里那 7 档；自定义标签 = 标签管理里她自己建的风格词（至少被打过 1 件才列出来） */
function pstyIsMain(k){ return PSTY.some(p=>p.k===k); }
function pstyExtra(){
  const mainK = PSTY.map(p=>p.k), cnt = {};
  ITEMS.forEach(x=>{ if(isRet(x)) return; (x.se||[]).forEach(v=>{
    v = String(v||''); if(!v) return;
    if(mainK.indexOf(v)>=0 || v==='功能型' || v==='居家' || v==='混搭') return;
    cnt[v] = (cnt[v]||0) + 1;
  }); });
  return Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(v=>({k:v, tags:[v], hint:'', ex:true, n:cnt[v]}));
}
function pstyAll(){ return PSTY.concat(pstyExtra()); }
function pstyConf(k){ const a=pstyAll(); return a.find(p=>p.k===k) || null; }
function pstyToggle(k){
  const on=pstyOn().slice(); const i=on.indexOf(k);
  if(i>=0) on.splice(i,1); else on.push(k);
  PSTY_SEL = on; lsSet(LS_PSTY,on); return on;
}
const WX = {ready:false, loading:false, err:false, byDate:{}};

function savePlanAll(){ return lsSet(LS_PLAN, PLAN); }
function saveLooks(){ return lsSet(LS_LOOKS, LOOKS); }
function planOf(d){ return PLAN[d] || null; }
function dstrOf(dt){ return dt.getFullYear()+'-'+pad(dt.getMonth()+1)+'-'+pad(dt.getDate()); }
function planDates(n){
  const t = new Date(); t.setHours(12,0,0,0);
  const a = []; for(let i=0;i<n;i++) a.push(dstrOf(new Date(t.getTime()+i*86400000)));
  return a;
}
function wdOf(ds){ return WD[(new Date(ds+'T12:00:00').getDay()+6)%7]; }
function planSgOf(ds){ const m = Number(ds.slice(5,7)); return (m>=11||m<=2) ? '冬' : (m>=6&&m<=8 ? '夏' : '春秋'); }
function planSeasons(ds){ const s = planSgOf(ds); return s==='春秋' ? ['春','秋'] : [s]; }
function wxText(c){
  if(c==null) return '';
  if(c===0) return '晴';
  if(c<=3) return '多云';
  if(c===45||c===48) return '雾';
  if(c>=51&&c<=67) return '有雨';
  if(c>=71&&c<=77) return '有雪';
  if(c>=80&&c<=82) return '阵雨';
  if(c>=95) return '雷阵雨';
  return '阴';
}
function coldOf(ds){
  const w = WX.byDate[ds];
  if(w) return (w.max<=16 || w.min<=9);
  return planSgOf(ds)==='冬';
}
function loadWx(){
  if(WX.ready||WX.loading||WX.err) return;
  WX.loading = true;
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=31.2304&longitude=121.4737&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&timezone=Asia%2FShanghai&forecast_days=8';
  fetch(u,{cache:'no-store'}).then(r=>r.json()).then(j=>{
    const d = (j && j.daily) || {};
    (d.time||[]).forEach((t,i)=>{
      WX.byDate[t] = { max:Math.round(d.temperature_2m_max[i]), min:Math.round(d.temperature_2m_min[i]), code:d.weather_code[i], wind:Math.round(d.wind_speed_10m_max[i]||0) };
    });
    WX.ready = true; WX.loading = false; afterWx();
  }).catch(()=>{ WX.err = true; WX.loading = false; afterWx(); });
}
function afterWx(){
  if(S.tab==='cal') renderCal();
  /* 天气是异步回来的：弹层开着、还停在排期视图、手上没有东西在拖，才重绘。
     否则会把用户刚打开的面板顶掉、把浮起来的卡片刷掉。 */
  if(!S.planDate) return;
  if(!sheet.classList.contains('on')) return;
  if(!document.querySelector('.pstage')) return;
  if(document.querySelector('.ps.lift, .ps.pressing')) return;   /* 手指还按着 / 已浮起，别刷掉它 */
  renderPlan();
}
/* ===== 排期记忆：过去一周穿过什么，用来错开重复 ===== */
const APP_VER = 'demo · 2026-12-31';
const WX_CITY = '上海';   // 需要改城市就改这里
const PLAN_LOOKBACK = 7;
let PLAN_BAN = [];          /* 本次会话已出过的套，避免连点“换一套”来回跳 */
let PLAN_MEM = null;
function dayGap(a,b){ const t1=new Date(a+'T00:00:00').getTime(), t2=new Date(b+'T00:00:00').getTime(); return Math.round((t1-t2)/864e5); }
const COOL_DAYS = 3;   /* 0=当天，3=三天前：这几天穿过的单件不再排，等于至少隔 3 天 */
const UPN = ['T恤','衬衫','针织','吊带'], DNN = ['裤装','裙装','裙子'];
function planMemory(ds){
  const cur = ds || S.planDate || todayStr();
  const sets = [], wear = {}, seenAt = {}, cold = {}, pairs = {};
  const add = (ids,d)=>{
    const v = (ids||[]).filter(i=>itemById(i));
    if(!v.length) return;
    const g = dayGap(cur,d) || 0;
    /* 只排了一件的日子也算穿过：只进冷却，不当作“一整套” */
    v.forEach(i=>{ wear[i] = (wear[i]||0)+1; seenAt[i] = Math.max(seenAt[i]||0, 99-g); if(g>=0 && g<=COOL_DAYS) cold[i]=1; });
    if(v.length >= 2) sets.push(v);
    if(g>=0 && g<=PLAN_LOOKBACK){
      const up = v.map(itemById).find(x=>x&&UPN.includes(x.k));
      const dn = v.map(itemById).find(x=>x&&DNN.includes(x.k));
      if(up && dn) pairs[up.i+'|'+dn.i] = 1;
    }
  };
  Object.keys(PLAN||{}).forEach(d=>{
    const g = dayGap(cur, d);
    if(g >= 0 && g <= PLAN_LOOKBACK) add((PLAN[d]||{}).ids, d);
  });
  try{
    ootdList().forEach(o=>{
      const c = o.c || {};
      const d = c.d || c.date || '';
      if(!d) return;
      const g = dayGap(cur, d);
      if(g >= 0 && g <= PLAN_LOOKBACK) add(c.ids, d);
    });
  }catch(e){}
  const hot = {};
  sets.slice(-2).forEach(x=>x.forEach(i=>{ hot[i]=1; }));
  return {sets, wear, hot, cold, pairs, cur};
}
function planMem(){ if(!PLAN_MEM) PLAN_MEM = planMemory(); return PLAN_MEM; }
function planTop(cats, tags, used, anchor, rare, n){
  const sg = planSeasons(S.planDate || todayStr());
  const MM = planMem();
  let cands = pool().filter(x=>cats.includes(x.k) && !isFunc(x) && !(used && used.has(x.i)) && !MM.cold[x.i]);
  if(!cands.length) cands = pool().filter(x=>cats.includes(x.k) && !isFunc(x) && !(used && used.has(x.i)));
  if(!cands.length) cands = pool().filter(x=>cats.includes(x.k) && !isFunc(x));
  if(!cands.length) return [];
  /* 勾的是自定义标签（比如「游泳衣服」）：只从那批衣服里挑，不做风格倾斜 */
  if(PSTY_STRICT){ const st=cands.filter(x=>(x.se||[]).includes(PSTY_STRICT)); if(!st.length) return []; cands = st; }
  const M = planMem();
  const scored = cands.map(x=>{
    let sc = (x.f==='A 常穿'?3:0) + (x.f==='B 偶尔'?1:0) + (x.s==='喜欢'?2:0) + (x.s==='不错'?1:0);
    sc += (x.sg||[]).some(g=>sg.includes(g)) ? 4 : -4;
    (x.se||[]).forEach(g=>{ if(tags.includes(g)) sc += 2.4; });
    if(rare) sc += ((x.w||0)<=1 ? 7 : -5);
    sc += compat(x, anchor);
    /* 近一周穿过越多次，越往后排；刚穿过的最不想重复 */
    const wc = (M.wear[x.i]||0);
    if(wc) sc -= 5.5*Math.min(wc,3);
    if(M.hot[x.i]) sc -= 3.5;
    /* 本次点“换一套”已经出过的件也降权，避免连续几套只差一件 */
    let bc = 0; PLAN_BAN.forEach(g=>{ if(g.indexOf(x.i)>=0) bc++; });
    if(bc) sc -= 4*Math.min(bc,3);
    sc += Math.random()*1.2;
    return {x, sc};
  }).sort((a,b)=>b.sc-a.sc);
  return scored.slice(0, Math.max(1, n||1)).map(o=>o.x);
}
function planPick(cats, tags, used, anchor, rare){
  const t = planTop(cats, tags, used, anchor, rare, 1);
  return t.length ? t[0] : null;
}
function planBuild(style, extra, rare){
  const conf = pstyConf(style) || pstyEnabled()[0] || PSTY[0];
  const used = new Set(extra||[]);
  const cold = coldOf(S.planDate || todayStr());
  const out = [];
  if(cold){ const c = planPick(['外套'], conf.tags, used, null, rare); if(c){ out.push(c); used.add(c.i); } }
  const up = planPick(['T恤','衬衫','针织','吊带'], conf.tags, used, null, rare);
  if(up){ out.push(up); used.add(up.i); }
  const dn = planPick(['裤装','裙装','裙子'], conf.tags, used, null, rare);
  if(dn){ out.push(dn); used.add(dn.i); }
  return out;
}
function styleOfItem(it){
  const s = (it && it.se) || [];
  if(s.some(x=>['通勤','正式'].includes(x))) return '优雅知性';
  if(s.some(x=>['文艺','法式','复古'].includes(x))) return '复古文艺';
  if(s.some(x=>['休闲','运动','街头','中性'].includes(x))) return '休闲帅气';
  return '优雅知性';
}
function planAround(anchor, style, extraEx, rare){
  const conf = pstyConf(style) || pstyEnabled()[0] || PSTY[0];
  const used = new Set([anchor.i].concat(extraEx||[]));
  const slot = slotOf(anchor.k);
  const cold = coldOf(S.planDate || todayStr());
  const out = [anchor];
  ['外套','上装','下装'].forEach(sl=>{
    if(sl===slot) return;
    if(sl==='外套' && !cold) return;
    const cats = sl==='外套' ? ['外套'] : (sl==='上装' ? ['T恤','衬衫','针织','吊带'] : ['裤装','裙装','裙子']);
    const x = planPick(cats, conf.tags, used, anchor, !!rare);
    if(x){ out.push(x); used.add(x.i); }
  });
  return out;
}
function planWhy(list, ds){
  if(!list || !list.length) return '这套还空着，点＋从自己的衣柜里挑。';
  const w = WX.byDate[ds];
  const coat = list.find(x=>x.k==='外套');
  const up = list.find(x=>['T恤','衬衫','针织','吊带'].includes(x.k));
  const dn = list.find(x=>['裤装','裙装','裙子'].includes(x.k));
  const seg = [];
  if(coat) seg.push('外面 '+coat.c+' 挡风');
  if(up && dn) seg.push(up.c+' 配 '+dn.c);
  else if(up) seg.push(up.c);
  else if(dn) seg.push(dn.c);
  if(w) seg.push(w.min+'°/ '+w.max+'°'+(w.code!=null?' '+wxText(w.code):''));
  return seg.join('，')+'。';
}
function planLib(){
  const arr = [];
  ootdList().forEach(o=>{ if(((o.c.ids)||[]).length) arr.push({t:'OOTD '+(o.c.d||''), ids:o.c.ids.slice(), sty:'', src:'OOTD'}); });
  LOOKS.slice().reverse().forEach(l=>{ if((l.ids||[]).length) arr.push(l); });
  return arr;
}

/* 未来 7 天条 */
function planStripHTML(){
  const ds = planDates(7);
  const td = todayStr();
  const items = ds.map(d=>{
    const p = planOf(d);
    const first = p && p.ids && p.ids.length ? itemById(p.ids[0]) : null;
    const done = checkOn(d).length>0;
    const miss = !!(p && p.ids && p.ids.length && !done && d<td);
    return '<button class="pday'+(d===td?' today':'')+(miss?' miss':'')+'" data-act="planopen" data-d="'+d+'">'
      +'<span class="dw">'+(d===td?'今天':'周'+wdOf(d))+'</span>'
      +'<span class="dn">'+Number(d.slice(8))+'</span>'
      +(first?'<img src="'+first.img+'" alt="">':'<span class="ph2">＋</span>')
      +'</button>';
  }).join('');
  const n = ds.filter(d=>{ const p=planOf(d); return p && p.ids && p.ids.length; }).length;
  return '<div class="pstrip"><div class="sh"><span class="t">未来 7 天</span><span class="m">'+(n?'已排 '+n+' 天':'还没排，点一天开始')+'</span></div>'
    +'<div class="pdays">'+items+'</div></div>';
}
/* 今天这套 */
function todayCardHTML(){
  const d = todayStr();
  const p = planOf(d);
  const ids = (p && p.ids) || [];
  const ck = checkOn(d);
  if(!ids.length){
    return '<div class="pcard"><div class="ph"><b>今天还没安排</b><em>'+Number(d.slice(5,7))+' 月 '+Number(d.slice(8))+' 日 · 周'+wdOf(d)+'</em></div>'
      +'<p style="margin:0;font-size:11.5px;color:#7A7A7A;line-height:1.7">早上不想现想，就先排一套；不合适再换。</p>'
      +'<div class="pbtns"><button class="main" data-act="planopen" data-d="'+d+'">安排今天</button></div></div>';
  }
  const list = ids.map(r=>itemById(r)).filter(Boolean);
  const row = list.map((it,i)=>
    '<div class="pitem" data-act="planitem" data-i="'+i+'" data-r="'+it.i+'">'
    +(S.planEdit?'<button class="del" data-act="plandelshow" data-i="'+i+'">−</button>':'')
    +pic(it,'')+'<span class="c">'+esc(it.c)+'</span></div>').join('');
  return '<div class="pcard"><div class="ph"><b>今天穿这套</b><em>'+esc(p.sty||'自己选')+(ck.length?' · 已打卡':' · 还没打卡')+'</em></div>'
    +'<div class="prow">'+row+(S.planEdit?'<button class="pslot" data-act="planadd">＋</button>':'')+'</div>'
    +(S.planEdit
      ? '<p class="phint">点左上角 − 去掉一件；长按某一件可以换一件。</p><div class="pmini"><button data-act="planeditdone">好了</button></div>'
      : '<div class="pbtns"><button class="main" data-act="planwear" data-d="'+d+'">✓ 就穿这套，打卡</button></div>'
        +'<div class="pmini"><button data-act="planopen" data-d="'+d+'">整套重选</button><button data-act="rec" data-d="'+d+'">今天记别的</button></div>'
        +'<p class="phint">长按这套可以改单件</p>')
    +'</div>';
}
/* 安排面板 */
function openPlan(d){
  S.planDate = d;
  const p = planOf(d) || {};
  S.planPickStyle = PSTY.some(c=>c.k===p.sty) ? p.sty : '';
  S.planSel = (p.ids||[]).slice();
  S.planMine = (p.ids||[]).slice();
  S.planNote = p.note || '';
  S.planCand = {}; S.planSeen = {};
  loadWx();
  renderPlan();
}
function renderPlan(){
  const d = S.planDate || todayStr();
  PLAN_MEM = null;
  const w = WX.byDate[d];
  if(!S.planCand) S.planCand = {};
  if(!S.planSel) S.planSel = [];
  const allUsed = [];
  pstyEnabled().forEach(conf=>{
    PSTY_STRICT = conf.ex ? conf.k : null;
    if(!S.planCand[conf.k]) S.planCand[conf.k] = planBuild(conf.k, allUsed.slice(), false);
    (S.planCand[conf.k]||[]).forEach(x=>{ if(allUsed.indexOf(x.i)<0) allUsed.push(x.i); });
  });
  PSTY_STRICT = null;

  const wxHTML = '<div class="pwx"><div class="big">'+(w? w.min+'<i>° / '+w.max+'°</i>' : '—°')+'</div>'
    +'<div class="m">'+(w ? (WX_CITY+' · '+wxText(w.code)+' · 风 '+w.wind+' km/h') : (WX.err?'没取到天气，按季节估':'正在取天气…'))+'</div></div>';

  const MAXSLOT = 6;
  const selList = (S.planSel||[]).map(r=>itemById(r)).filter(Boolean);
  const sameSet = arr => {
    const a=(arr||[]).map(x=>x.i).slice().sort().join(',');
    const b=selList.map(x=>x.i).slice().sort().join(',');
    return !!a && a===b;
  };

  /* 顶部待选区：这里才是真正要穿的那一套 */
  const stage = '<div class="pstage">'
    +'<div class="ptop"><b>今天这套</b><span>'+selList.length+' / '+MAXSLOT+'</span></div>'
    +'<div class="pgrid">'
    + selList.map(x=>'<div class="ps" data-i="'+x.i+'">'
        +'<i class="sw" data-act="planswap0" data-i="'+x.i+'">\u21bb</i>'
        +'<b class="rm" data-act="planremove" data-i="'+x.i+'">\u00d7</b>'
        +'<img src="'+x.img+'" alt=""><span>'+esc(x.c)+'</span></div>').join('')
    + Array.from({length:Math.max(0,MAXSLOT-selList.length)}).map(()=>'<div class="ps" data-act="planpick"><img alt="" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1NiIgaGVpZ2h0PSI3MiI+PHJlY3QgeD0iMC41IiB5PSIwLjUiIHdpZHRoPSI1NSIgaGVpZ2h0PSI3MSIgcng9IjEyIiBmaWxsPSIjRkNGQ0ZDIiBzdHJva2U9IiNENkQ2RDYiIHN0cm9rZS1kYXNoYXJyYXk9IjYgNSIvPjxwYXRoIGQ9Ik0yOCAyOXYxNE0yMSAzNmgxNCIgc3Ryb2tlPSIjQkVCRUJFIiBzdHJva2Utd2lkdGg9IjEuMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+"><span>&nbsp;</span></div>').join('')
    +'</div>'
    +'<div class="pact"><button data-act="plansavelook">保存</button><button data-act="planlib">方案库</button></div>'
    +'<p class="hint">长按一件浮起来，拖到底部红色区域松手就拿走；\u21bb 换这一件，\uff0b 从衣柜加</p>'
    +'</div>';

  /* 下方三套：点一下整组换进待选区 */
  const enabledSty = pstyEnabled();
  const candHTML = enabledSty.length ? enabledSty.map(conf=>{
    const list = S.planCand[conf.k]||[];
    const isSel = sameSet(list);
    return '<div class="pcardx'+(isSel?' on':'')+'" data-act="planuse" data-s="'+conf.k+'">'
      +'<div class="th">'+list.slice(0,4).map(x=>'<img src="'+x.img+'" alt="">').join('')+'</div>'
      +'<div class="tb"><b>'+esc(conf.k)+'</b></div>'
      +'<div class="acts">'
      +'<button class="b1" data-act="planredo" data-s="'+conf.k+'">重配</button>'
      +'<button class="b2" data-act="planuse" data-s="'+conf.k+'">'+(isSel?'当前':'换上')+'</button>'
      +'</div></div>';
  }).join('') : '<div class="hint" style="margin:0 2px 12px">还没勾选任何风格，先去「我的 · 设置 · 排期风格」勾几个，再回来换一套。</div>';

  /* 换一套里也放一条「我的方案」：手滑点了 AI 那套，还能一下换回来 */
  const myAll = myLooks();
  const myOne = myAll[0];
  const mineHTML = '<div class="pcardx mine'+(myOne&&sameSet(myOne.ids.map(i=>itemById(i)).filter(Boolean))?' on':'')+'" data-act="planmine">'
    +'<div class="th">'+(myOne?myOne.ids.slice(0,3).map(i=>{const it=itemById(i);return it?'<img src="'+it.img+'" alt="">':'';}).join(''):'')+'</div>'
    +'<div class="tb"><b>我的方案</b>'+(myAll.length?'<i>共 '+myAll.length+' 套</i>':'<i>还没存过</i>')+'</div>'
    +'<div class="acts">'
    +(myAll.length
      ? '<button class="b1" data-act="planlib">全部</button><button class="b2" data-act="planmine">换上</button>'
      : '<button class="b1" data-act="planlib">去存</button>')
    +'</div></div>';

  sheet.innerHTML = '<div class="sh-grab"><i></i></div><div class="sh-body">'
    +'<div class="sec-title" style="margin-top:2px"><span class="t">安排 '+Number(d.slice(5,7))+' 月 '+Number(d.slice(8))+' 日 · 周'+wdOf(d)+'</span><span class="m">提前排好，早上不用想</span></div>'
    +wxHTML+stage
    +'<div class="sec-title"><span class="t">换一套</span><span class="m">重配换新 · 换上穿它</span></div>'
    +candHTML+mineHTML
    +'<div style="display:flex;gap:8px;margin:12px 0 2px">'
    +'<button class="btn ghost" style="flex:1" data-act="planrefill">重新配一套</button>'
    +'<button class="btn ghost" style="flex:1" data-act="planpick">＋ 自己加一件</button></div>'
    +'<div class="sec-title"><span class="t">备注</span><span class="m">早上能看到</span></div>'
    +'<input class="fld" id="planNote" placeholder="见朋友 / 下雨带伞 / 不要太随便" value="'+esc(S.planNote||'')+'">'
    +'<div style="height:14px"></div>'
    +'<button class="btn" data-act="plansave">存下这天的安排</button><div style="height:6px"></div></div>';
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
  const nb = document.getElementById('planNote');
  if(nb) nb.addEventListener('input', e=>{ S.planNote = e.target.value; });
  document.querySelectorAll('.ps[data-i]').forEach(bindLift);
}
/* 长按浮起：松手不算点，抬起后点右上角 × 才拿走 */
/* 长按浮起 → 可以拖着走 → 拖到底部红区松手就是拿走 */
let LIFT = null;
function trashEl(){
  let t = document.getElementById('trashZone');
  if(!t){
    t = document.createElement('div');
    t.id = 'trashZone'; t.className = 'trash';
    t.innerHTML = '<div class="tbox"><div class="tcircle"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></div><div class="tlabel">松手拿走</div></div>';
    document.body.appendChild(t);
  }
  return t;
}
function inTrashZone(y){ return y > window.innerHeight - 180; }
function bindLift(el){
  let t = null;
  const off = ()=>{ if(t){ clearTimeout(t); t = null; } el.classList.remove('pressing'); };
  el.addEventListener('pointerdown', e=>{
    if(e.target.closest('.rm, .sw')) return;     /* 点叉叉 / 换一件都不算长按 */
    if(LIFT) return;
    el._tap = {x:e.clientX, y:e.clientY, t:Date.now()};
    el.classList.add('pressing');
    t = setTimeout(()=>{
      t = null;
      el.classList.remove('pressing');
      el.classList.add('lift');
      LIFT = {el, id:el.dataset.i, x:e.clientX, y:e.clientY, moved:false, hot:false};
      trashEl().classList.add('on');
      try{ if(navigator.vibrate) navigator.vibrate(10); }catch(_){}
    }, 420);
  });
  el.addEventListener('pointerup', e=>{
    off();
    /* 是否吞掉这一次 click，统一由 endLift 决定 */
    const tp = el._tap; el._tap = null;
    if(!tp || LIFT) return;                                   /* 已经浮起来了，这是拖拽收尾 */
    if(e.target.closest('.rm, .sw')) return;
    if(el.dataset.fresh === '1') return;
    if(Date.now() - tp.t > 400) return;
    if(Math.abs(e.clientX-tp.x) + Math.abs(e.clientY-tp.y) > 8) return;
    peekItem(el.dataset.i);                                   /* 短按：看一眼这是哪件 */
  });
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', ()=>{ off(); });
  /* 拖的时候别让页面跟着滚 */
  el.addEventListener('touchmove', e=>{ if(LIFT && LIFT.el === el) e.preventDefault(); }, {passive:false});
}
document.addEventListener('pointermove', e=>{
  if(!LIFT) return;
  const dx = e.clientX - LIFT.x, dy = e.clientY - LIFT.y;
  if(Math.abs(dx) + Math.abs(dy) > 6) LIFT.moved = true;
  const el = LIFT.el;
  el.classList.add('dragging');
  el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.12)';
  LIFT.hot = inTrashZone(e.clientY);
  const tz = trashEl();
  tz.classList.toggle('hot', LIFT.hot);
}, {passive:true});
function endLift(){
  if(!LIFT) return;
  const cur = LIFT; LIFT = null;
  const el = cur.el, tz = trashEl();
  el.classList.remove('dragging');
  tz.classList.remove('on', 'hot');
  if(cur.hot){                                   /* 扔进红区 → 拿走 */
    el.style.transition = 'transform .2s ease, opacity .2s ease';
    el.style.transform = 'translate(0,64px) scale(.55)';
    el.style.opacity = '0';
    setTimeout(()=>{ planRemove(cur.id, true); }, 180);
  }else{                                         /* 没扔进去 → 弹回原格 */
    el.style.transition = 'transform .24s cubic-bezier(.2,.8,.2,1)';
    el.style.transform = '';
    setTimeout(()=>{ el.style.transition = ''; }, 260);
    /* 松手后保住浮起状态：吞掉紧随其后的那次 click */
    el.dataset.fresh = '1';
    setTimeout(()=>{ if(el.dataset.fresh === '1') delete el.dataset.fresh; }, 420);
  }
}
document.addEventListener('pointerup', ()=>{ if(LIFT) endLift(); }, {passive:true});
document.addEventListener('pointercancel', ()=>{ if(LIFT) endLift(); });
/* 这件最近穿没穿、穿了几次 */
function wearStat(id){
  const k = String(id), ym = todayStr().slice(0,7);
  let last = '', cnt = 0;
  allChecks().forEach(c=>{
    const d = c.d || c.date || '';
    if(!d) return;
    if((c.ids||[]).map(String).indexOf(k) < 0) return;
    if(!last || d > last) last = d;
    if(d.slice(0,7) === ym) cnt++;
  });
  return {last:last, cnt:cnt};
}
/* 短按一张卡片：弹轻卡，只为确认这是哪件 */
function peekItem(id){
  const it = itemById(id); if(!it) return;
  const st = wearStat(id);
  const gap = st.last ? dayGap(todayStr(), st.last) : -1;
  const when = gap < 0 ? '还没穿过' : (gap === 0 ? '今天刚穿' : gap + ' 天前穿过');
  const old = document.getElementById('peekMask'); if(old) old.remove();
  const m = document.createElement('div');
  m.id = 'peekMask'; m.className = 'peekmask on';
  m.innerHTML = '<div class="peekcard">'
    +(it.img?'<img src="'+it.img+'" alt="">':'')
    +'<div class="pk-n">'+esc(it.n||'')+'</div>'
    +'<div class="pk-sub">'+esc(it.c||'')+' · '+esc(it.b||'品牌未记')+'</div>'
    +'<div class="pk-tags"><span>'+esc(it.k||'')+'</span><span>'+esc(it.cl||'')+'</span>'
      +((it.se||[]).map(t=>'<span>'+esc(t)+'</span>').join(''))+'</div>'
    +'<div class="pk-wear">'+when+(st.cnt?' · 这月第 '+st.cnt+' 次':'')+'</div>'
    +'<div class="pk-b"><button data-pk="close">关闭</button><button class="pri" data-pk="detail">打开详情</button></div>'
    +'</div>';
  document.body.appendChild(m);
  m.addEventListener('click', ev=>{
    if(ev.target.closest('[data-pk=detail]')){ m.remove(); openItem(it.i); return; }
    if(ev.target === m || ev.target.closest('[data-pk=close]')) m.remove();
  });
}
/* 待选区里换一件：只动这一格，其他不动 */
function planSwapSel(id){
  const list=(S.planSel||[]).map(itemById).filter(Boolean);
  const k=String(id), t=list.find(x=>String(x.i)===k); if(!t) return;
  const used=new Set(list.map(x=>String(x.i))), sl=slotOf(t.k);
  const alt=planTop([t.k],[],used,null,true,1)[0] || planTop(SLOTCATS[sl]||['包','配饰'],[],used,null,true,1)[0];
  if(!alt){ toast('这一层没有别的可换了'); return; }
  S.planSel=list.map(x=> String(x.i)===k ? alt.i : x.i);
  renderPlan();
}
/* 从待选区拿走一件 */
function planRemove(id, quiet){
  const k=String(id);
  S.planSel=(S.planSel||[]).filter(r=>String(r)!==k);
  if(S.planMine) S.planMine=(S.planMine||[]).filter(r=>String(r)!==k);
  renderPlan(); if(!quiet) toast('已拿走');
}
function planSwap(style){
  const cur = S.planCand[style]||[];
  PLAN_MEM = null;
  if(!cur.length){ S.planCand[style] = planFresh([], style, true); renderPlan(); return; }
  PLAN_BAN.push(cur.map(x=>x.i));   /* 刚看过的那套算“已出过” */
  if(PLAN_BAN.length>8) PLAN_BAN.shift();
  /* 换一套 = 保留大部分，只换一件；挑替代品最多的一层来换，才换得动 */
  const catsOf = k=>{ const sl=slotOf(k); return sl==='外套'?['外套']:(sl==='上装'?['T恤','衬衫','针织','吊带']:(sl==='下装'?['裤装','裙装','裙子']:['包','配饰'])); };
  let tgt=null, bestN=-1;
  cur.forEach(x=>{
    const n = pool().filter(o=>catsOf(x.k).includes(o.k) && !isFunc(o) && o.i!==x.i).length;
    if(n > bestN){ bestN = n; tgt = x; }
  });
  const keep = tgt ? cur.map(x=>x.i).filter(i=>i!==tgt.i) : cur.map(x=>x.i);
  const next = planFresh(keep, style, true);
  S.planCand[style] = next;
  renderPlan();
}
/* 只换一格：其他件一件不动；同品类优先，没货再退到同层 */
function planSwapCell(id, style){
  if(!id) return;
  const swapIn = list => {
    const t = list.find(x=>x.i===id);
    if(!t) return null;
    const used = new Set(list.map(x=>x.i));
    const sl = slotOf(t.k);
    const alt = planTop([t.k], [], used, null, true, 1)[0]
             || planTop(SLOTCATS[sl]||['包','配饰'], [], used, null, true, 1)[0];
    if(!alt) return null;
    return list.map(x=> x.i===id ? alt : x);
  };
  if(style && S.planCand[style]){
    const list = S.planCand[style]||[];
    const next = swapIn(list);
    if(!next){ toast('这一层没有别的可选了，先补几件同类'); return; }
    const oldIds = list.map(x=>x.i).slice().sort().join(',');
    S.planCand[style] = next;
    if((S.planSel||[]).slice().sort().join(',') === oldIds) S.planSel = next.map(x=>x.i);
    renderPlan(); return;
  }
  const list = (S.planSel||[]).map(itemById).filter(Boolean);
  const next = swapIn(list);
  if(!next){ toast('这一层没有别的可选了，先补几件同类'); return; }
  const oldIds = list.map(x=>x.i), newIds = next.map(x=>x.i);
  const added = newIds.find(i=>oldIds.indexOf(i)<0);
  S.planSel = newIds;
  if(added && S.planMine) S.planMine = S.planMine.map(r=> r===id ? added : r);
  renderPlan();
}
/* 清空一格：只把这一件从这套拿掉，其余不动；拿掉后这格变成「＋」，可以从自己衣柜里重新挑一件 */
function planClearCell(id, style){
  if(!id) return;
  if(style && S.planCand[style]){
    const list = S.planCand[style]||[];
    const wasSel = (S.planSel||[]).length===list.length && (S.planSel||[]).every(r=>list.some(x=>x.i===r));
    S.planCand[style] = list.filter(x=>x.i!==id);
    if(wasSel) S.planSel = S.planCand[style].map(x=>x.i);
    renderPlan(); toast('已腾出这一格，点＋从衣柜里挑'); return;
  }
  S.planSel = (S.planSel||[]).filter(r=>r!==id);
  if(S.planMine) S.planMine = (S.planMine||[]).filter(r=>r!==id);
  renderPlan(); toast('已腾出这一格，点＋从衣柜里挑');
}
/* 空格 ＋：先把这套当基准，再打开选件，可以一直往里加 */
function planAdd(style){
  if(style && S.planCand[style]){
    S.planSel = (S.planCand[style]||[]).map(x=>x.i);
    S.planPickStyle = style;
    S.planAddStyle = style;
  } else { S.planAddStyle = ''; }
  openPicker('plan');
}
function planUse(style){
  stashLook();   /* 换之前把自己这套悄悄存起来，点错了还能在「我的方案」里点回来 */
  S.planPickStyle = style;
  S.planSel = (S.planCand[style]||[]).map(x=>x.i);
  renderPlan();
}
/* 我的方案：方案库里最近几套（去重、至少两件） */
function myLooks(){
  const seen = {}, out = [];
  LOOKS.map((l,i)=>({l:l, i:i}))
    .sort((a,b)=>((b.l.at||0)-(a.l.at||0)) || (b.i-a.i))
    .forEach(o=>{
      const l = o.l;
      const ids = (l.ids||[]).filter(i=>itemById(i));
      if(ids.length < 2) return;
      const k = ids.slice().sort().join(',');
      if(seen[k]) return;
      seen[k] = 1;
      out.push({t:l.t||'这套', ids:ids, sty:l.sty||''});
    });
  return out;
}
function lookStyleOf(ids){
  const k = ids.slice().sort().join(',');
  const hit = PSTY.find(c=>((S.planCand[c.k]||[]).map(x=>x.i).sort().join(','))===k);
  return hit ? hit.k : '自己选';
}
/* 把待选区这套存进方案库；silent=true 时无声、已存在也不提示 */
function saveLookNow(silent){
  const ids = (S.planSel||[]).filter(i=>itemById(i));
  if(ids.length < 2){ if(!silent) toast('至少两件再存'); return false; }
  const k = ids.slice().sort().join(',');
  if(LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===k)){
    if(!silent) toast('这套已经在方案库里了');
    return false;
  }
  const sty = lookStyleOf(ids);
  const d = S.planDate || todayStr();
  LOOKS.push({t:d.slice(5)+' '+sty, ids:ids.slice(), sty:sty, src:'排期', at:Date.now()});
  saveLooks();
  if(!silent) toast('已存进方案库 · '+ids.length+' 件');
  return true;
}
function stashLook(){
  try{
    const ids = (S.planSel||[]).filter(i=>itemById(i));
    if(ids.length < 2) return;
    const k = ids.slice().sort().join(',');
    const isAI = PSTY.some(c=>((S.planCand[c.k]||[]).map(x=>x.i).sort().join(','))===k);
    if(isAI) return;          /* AI 给的那套不用往「我的方案」里塞 */
    const idx = LOOKS.findIndex(l=>(l.ids||[]).slice().sort().join(',')===k);
    if(idx >= 0){
      const x = LOOKS.splice(idx,1)[0];
      x.at = Date.now();
      LOOKS.push(x);
      saveLooks();
      return;
    }
    saveLookNow(true);
  }catch(e){}
}
/* 重配这一条：整套换掉，不再只换一件 */
function planRedo(style){
  const cur = S.planCand[style]||[];
  if(cur.length){ PLAN_BAN.push(cur.map(x=>x.i)); if(PLAN_BAN.length>8) PLAN_BAN.shift(); }
  PLAN_MEM = null;
  S.planCand[style] = planFresh([], style, true);
  renderPlan();
}
const SLOTORDER = {'外套':0,'上装':1,'下装':2,'配件':3};
function planFill(keepIds, style, rare, withAcc){
  const conf = pstyConf(style) || pstyEnabled()[0] || PSTY[0];
  const keep = (keepIds||[]).map(itemById).filter(Boolean);
  const used = new Set(keep.map(x=>x.i));
  const have = new Set(keep.map(x=>slotOf(x.k)));
  const cold = coldOf(S.planDate || todayStr());
  const MM = planMem();
  const out = keep.slice();
  const addSlot = (sl, cats) => {
    if(have.has(sl)) return;
    if(sl==='外套' && !cold) return;
    let x = null;
    if(sl==='下装'){
      /* 一周内配过的「这件上装 + 这条下装」不再出现，换一条没搭过的下装 */
      const ups = out.filter(o=>o&&UPN.includes(o.k));
      const cands = planTop(cats, conf.tags, used, keep[0], !!rare, 6);
      const bad = d=>ups.some(u=>MM.pairs[u.i+'|'+d.i]);
      x = cands.find(c=>!bad(c)) || cands[0] || null;
    }else{
      x = planPick(cats, conf.tags, used, keep[0], !!rare);
    }
    if(x){ out.push(x); used.add(x.i); have.add(sl); }
  };
  addSlot('外套', ['外套']);
  addSlot('上装', ['T恤','衬衫','针织','吊带']);
  addSlot('下装', ['裤装','裙装','裙子']);
  if(withAcc) addSlot('配件', ['配饰']);
  out.sort((a,b)=>(SLOTORDER[slotOf(a.k)]??9)-(SLOTORDER[slotOf(b.k)]??9));
  return out;
}
/* 灵感本里“挂成一套”的组合，可以直接拿来当搭配 */
function inspSets(){
  try{
    return (INSP||[]).filter(x=>(x.ids||[]).length>=2)
      .map(x=>({ids:(x.ids||[]).filter(i=>itemById(i)), t:(x.t||'').slice(0,18)}))
      .filter(s=>s.ids.length>=2);
  }catch(e){ return []; }
}
function ovCount(a,b){ const t=new Set(b); return a.filter(i=>t.has(i)).length; }
function planFromInsp(keepIds, style){
  const M = planMem();
  const keep = keepIds||[];
  const all = M.sets.concat(PLAN_BAN);
  const cands = inspSets()
    .filter(s=> keep.every(k=>s.ids.indexOf(k)>=0))
    .filter(s=> !all.some(g=>ovCount(g, s.ids) >= s.ids.length-1))
    .sort((a,b)=>{
      const sa = all.reduce((m,g)=>m+ovCount(g,a.ids),0), sb = all.reduce((m,g)=>m+ovCount(g,b.ids),0);
      return sa-sb;
    });
  if(!cands.length) return null;
  const pick = cands[0];
  let out = pick.ids.map(r=>itemById(r)).filter(Boolean);
  if(out.length < 3) out = planFill(out.map(x=>x.i), style, false);
  out.sort((a,b)=>(SLOTORDER[slotOf(a.k)]??9)-(SLOTORDER[slotOf(b.k)]??9));
  PLAN_BAN.push(out.map(x=>x.i));
  if(PLAN_BAN.length>8) PLAN_BAN.shift();
  return out;
}
/* 生成一套，再跟过去一周逐套比对：重合越低分越高，只换用户没手选的那几件 */
function planFresh(keepIds, style, wantNew, withAcc){
  const conf = pstyConf(style) || pstyEnabled()[0] || PSTY[0];
  const keep = (keepIds||[]).slice();
  const M = planMem();
  const hist = ()=>M.sets.concat(PLAN_BAN);
  const score = ids => hist().reduce((s,g)=>{
    const ov = ovCount(g, ids);
    if(ov >= Math.max(2, ids.length-1)) return s + (ov===ids.length ? 12 : 6);
    if(ov >= 2) return s + 1;
    return s;
  }, 0);
  let best = planFill(keep, style, wantNew, withAcc);
  let bestIds = best.map(x=>x.i);
  let bestSc = score(bestIds);
  let pass = 0;
  while(bestSc > 0 && pass++ < 4){
    let improved = false;
    const sw = best.filter(x=>keep.indexOf(x.i)<0)
      .sort((a,b)=>((M.wear[b.i]||0)-(M.wear[a.i]||0)));
    for(const t of sw){
      const sl = slotOf(t.k);
      const cats = sl==='外套' ? ['外套'] : (sl==='上装' ? ['T恤','衬衫','针织','吊带'] : (sl==='下装' ? ['裤装','裙装','裙子'] : ['包','配饰']));
      const used = new Set(bestIds);
      const cands = planTop(cats, conf.tags, used, keep.length?itemById(keep[0]):null, true, 5);
      for(const c of cands){
        const trial = bestIds.map(i=>i===t.i ? c.i : i);
        const sc = score(trial);
        if(sc < bestSc){
          best = best.map(x=>x.i===t.i ? c : x);
          bestIds = trial; bestSc = sc; improved = true; break;
        }
      }
      if(improved) break;
    }
    if(!improved) break;
  }
  best.sort((a,b)=>(SLOTORDER[slotOf(a.k)]??9)-(SLOTORDER[slotOf(b.k)]??9));
  PLAN_BAN.push(best.map(x=>x.i));
  if(PLAN_BAN.length>8) PLAN_BAN.shift();
  return best;
}
function planAuto(giveNew){
  const ids = (S.planSel||[]).slice();
  if(!ids.length){ openPicker('plan'); return; }
  const anchor = itemById(ids[0]); if(!anchor) return;
  const style = S.planPickStyle || styleOfItem(anchor);
  S.planPickStyle = style;
  if(!S.planMine || !S.planMine.length) S.planMine = ids.slice();
  PLAN_MEM = null;
  /* 先看灵感本里有没有现成的成套，且这一套最近没穿过 */
  let built = giveNew ? planFromInsp(ids, style) : null;
  if(!built || !built.length) built = planFresh(ids, style, !!giveNew, true);
  /* 基础层已经齐了，就补一件配饰；连配饰也补不上，说明这套没有可加的层 */
  if(built.length <= ids.length){
    const more = planFill(ids, style, true, true);
    if(more.length > built.length) built = more;
  }
  if(built.length <= ids.length){
    S.planSel = built.map(x=>x.i);
    toast('这套的基础层已经齐了，试试「重新配」换一套');
    renderPlan();
    return;
  }
  S.planSel = built.map(x=>x.i);
  renderPlan();
}
/* 重新配：留你选的第一件当锚点，其余整层重搭 */
function planRefill(){
  stashLook();
  const mine = (S.planMine&&S.planMine.length) ? S.planMine.slice() : (S.planSel||[]).slice();
  if(!mine.length){ openPicker('plan'); return; }
  const style = S.planPickStyle || styleOfItem(itemById(mine[0])||{});
  S.planPickStyle = style;
  PLAN_MEM = null;
  const cur = (S.planSel||[]).slice();
  const autoAdded = cur.filter(i=>mine.indexOf(i)<0);   /* 我补的那些 */
  if(!autoAdded.length){
    /* 这套全是你自己选的：先只补一层（不动你的），再点才是整层重配 */
    const more = planFill(cur, style, true, true);
    if(more.length > cur.length){
      S.planSel = more.map(x=>x.i);
      toast('你的都没动，先补了一件；再点「换一套」就整套重配');
      renderPlan();
      return;
    }
  }
  const keep = autoAdded.length ? mine.slice() : mine.slice(0,1);
  const sig = a => a.slice().sort().join(',');
  let built = null;
  for(let k=0;k<5;k++){
    if(cur.length){ PLAN_BAN.push(cur); if(PLAN_BAN.length>8) PLAN_BAN.shift(); }
    built = planFresh(keep, style, true, true);
    if(sig(built.map(x=>x.i)) !== sig(cur)) break;
  }
  S.planSel = built.map(x=>x.i);
  renderPlan();
}
function planAutoOld(giveNew){
  const ids = (S.planSel||[]).slice();
  if(!ids.length){ openPicker('plan'); return; }
  const anchor = itemById(ids[0]); if(!anchor) return;
  const style = S.planPickStyle || styleOfItem(anchor);
  S.planPickStyle = style;
  const key = arr => arr.map(x=>x.i).join(',');
  let built;
  if(!giveNew){
    built = planAround(anchor, style, []);
    S.planHist = [key(built)];
  } else {
    /* 换一套：优先保留你选的那件，换掉其余；配上来的组合如果已经出现过，才整体重配 */
    const hist = S.planHist = (S.planHist||[]);
    built = planAround(anchor, style, ids.slice(1), true);
    let k2 = key(built);
    if(k2 === key(ids) || hist.indexOf(k2) >= 0){
      const alt = planBuild(style, ids, true);
      if(alt.length >= 2){ built = alt; k2 = key(built); }
    }
    hist.push(k2); if(hist.length > 6) hist.shift();
  }
  S.planSel = built.map(x=>x.i);
  renderPlan();
}
function savePlanDay(){
  const d = S.planDate || todayStr();
  let ids = (S.planSel||[]).slice();
  if(!ids.length && S.planPickStyle && S.planCand[S.planPickStyle]) ids = S.planCand[S.planPickStyle].map(x=>x.i);
  if(!ids.length){ toast('先挑一套，或者自己选几件'); return; }
  const hitSty = PSTY.find(c=>{ const a=(S.planCand[c.k]||[]).map(x=>x.i).slice().sort().join(','); return a && a===ids.slice().sort().join(','); });
  const sty = hitSty ? hitSty.k : '自己选';
  PLAN[d] = {ids:ids.slice(), sty:sty, note:(S.planNote||'').trim(), t:Date.now()};
  if(!savePlanAll()){
    toast('没存进去：手机本地空间满了，先删掉几张旧的实穿照片再存');
    return;
  }
  const key = ids.slice().map(x=>x).sort().join(',');
  if(!LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===key)){
    LOOKS.push({t:d.slice(5)+' '+sty, ids:ids.slice(), sty:sty, src:'排期', at:Date.now()});
    saveLooks();
  }
  closeSheet(); S.sel = d; S.tab = 'cal'; setTab('cal');
  toast('已存「'+sty+'」'+ids.length+' 件 · '+Number(d.slice(5,7))+'/'+Number(d.slice(8)));
}
function openPlanLib(){
  const lib = planLib();
  const html = lib.length ? lib.map((l,i)=>{
    const its = (l.ids||[]).map(r=>itemById(r)).filter(Boolean);
    return '<div class="plib"><div class="th">'+its.slice(0,3).map(x=>'<img src="'+x.img+'" alt="">').join('')+'</div>'
      +'<div class="nm"><b>'+esc(l.t||'这套')+'</b>'+esc(l.sty||l.src||'')+' · '+its.length+' 件</div>'
      +'<button class="mini" data-act="planlibuse" data-i="'+i+'">用这套</button></div>';
  }).join('') : '<p class="hint">还没有存过的方案。打卡标成 OOTD 之后，会自动出现在这里。</p>';
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">我的方案库</span><span class="m">'+lib.length+' 套</span></div>'
    +html+'<button class="btn ghost" data-act="planpick" style="margin-top:6px">还是自己挑</button><div style="height:6px"></div>');
}
function openLookPlan(n){
  const lk = (S.looks||[])[n]; if(!lk) return;
  const ds = planDates(7), td = todayStr();
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">这套 '+lk.length+' 件</span></div>'
    +'<div class="chips wrap">'+ds.map(d=>{
      const p = planOf(d); const c = p ? ((p.ids||[]).length) : 0;
      const lab = d===td ? '今天' : ('周'+wdOf(d));
      return '<button class="chip'+(c?' busy':'')+'" data-act="lookplan2day" data-d="'+d+'" data-n="'+n+'"><span>'+d.slice(5)+' '+lab+'</span>'+(c?'<em>已排 '+c+' 件</em>':'')+'</button>';
    }).join('')+'</div>'
    +'<p class="hint">点下去会把这 '+lk.length+' 件整套放进去，原来那天的安排会被替换。</p>'
    +'<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>');
}
function openPlanItemPick(rid){
  const ds = planDates(7);
  const td = todayStr();
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">只放这一件</span></div>'
    +'<div class="chips wrap">'+ds.map(d=>{
      const p = planOf(d); const n = p && (p.ids||[]).length;
      const lab = d===td ? '今天' : ('周'+wdOf(d));
      return '<button class="chip'+(n?' busy':'')+(S.planItemDay===d?' on':'')+'" data-act="planitem2day" data-d="'+d+'" data-r="'+rid+'"><span>'+d.slice(5)+' '+lab+'</span>'+(n?'<em>已排 '+n+' 件</em>':'')+'</button>';
    }).join('')+'</div>'
    +'<p class="hint">带颜色的是那天已经有安排，点进去会占掉原来的一件位置。</p>'
    +'<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>');
}
/* 长按：卡片进编辑态 / 单件出菜单 */
function openPlanItemMenu(idx){
  const p = planOf(todayStr()); if(!p) return;
  const rid = (p.ids||[])[idx]; const it = itemById(rid); if(!it) return;
  S.planMenu = {idx:idx, rid:rid};
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">'+esc(it.c+' '+(it.n||''))+'</span><span class="m">'+esc(it.k||'')+'</span></div>'
    +'<button class="btn ghost" data-act="planswapone" style="margin-bottom:8px">换一件<span style="font-size:11px;color:#9A9A9A;margin-left:6px">只给同类</span></button>'
    +'<button class="btn ghost" data-act="plandropone" style="margin-bottom:8px">今天没穿这件</button>'
    +'<button class="btn ghost" data-act="planitemview" style="margin-bottom:8px">看一眼它的详情</button>'
    +'<button class="btn ghost" data-act="close">取消</button><div style="height:6px"></div>');
}
function planSwapOne(){
  const m = S.planMenu; if(!m) return;
  const it = itemById(m.rid); if(!it) return;
  S.swapIdx = m.idx; S.swapOld = it.i;
  openPicker('swap');
  S.pickerCat = it.k;
  S.pickerSel = [it.i];
  renderPicker();
}
function planDropOne(idx){
  const d = todayStr(); const p = planOf(d); if(!p) return;
  const it = itemById((p.ids||[])[idx]);
  p.ids.splice(idx,1);
  if(!p.ids.length) delete PLAN[d]; else PLAN[d] = p;
  savePlanAll(); closeSheet(); renderCal();
  toast(it ? ('今天不穿 ' + it.c) : '已去掉');
}
let planLP = null, planLPFired = false, lpStart = null;
function lpClear(){ document.querySelectorAll('.pressing').forEach(x=>x.classList.remove('pressing')); }
document.addEventListener('pointerdown', e=>{
  const item = e.target.closest('.pitem');
  const card = e.target.closest('.pcard');
  const lcard = e.target.closest('.libcard') || e.target.closest('.dcard');
  if(!item && !card && !lcard) return;
  if(e.target.closest('.del') || e.target.closest('button:not(.pitem)')) return;
  planLPFired = false;
  lpStart = {x:e.clientX, y:e.clientY};
  const lpEl = item || card || lcard;
  if(planLP) clearTimeout(planLP);
  lpEl.classList.add('pressing');
  planLP = setTimeout(()=>{
    planLPFired = true;
    lpEl.classList.remove('pressing');
    lpEl.classList.add('lpact');
    setTimeout(()=>lpEl.classList.remove('lpact'), 520);
    if(item && item.dataset.act==='planitem'){ openPlanItemMenu(Number(item.dataset.i)); }
    else if(lcard){ S.lpBlock = Date.now(); openLibPlan(Number(lcard.dataset.li)); }
    else if(card){ S.planEdit = true; renderCal(); }
  }, 520);
}, {passive:true});
document.addEventListener('pointerup', ()=>{ if(planLP) clearTimeout(planLP); planLP = null; lpClear(); if(planLPFired) setTimeout(()=>{ planLPFired = false; }, 500); }, {passive:true});
document.addEventListener('pointercancel', ()=>{ if(planLP) clearTimeout(planLP); planLP = null; lpClear(); }, {passive:true});
document.addEventListener('pointermove', e=>{
  if(!planLP || !lpStart) return;
  if(Math.abs(e.clientX-lpStart.x)>9 || Math.abs(e.clientY-lpStart.y)>9){ clearTimeout(planLP); planLP = null; lpClear(); }
}, {passive:true});
document.addEventListener('pointercancel', ()=>{ if(planLP) clearTimeout(planLP); planLP = null; }, {passive:true});

/* ===== 30_calendar.js · 日历与日期工具 ===== */
/* ---------- 日历 ---------- */
function renderCal(){
  const {y,m} = S.ym;
  const today = todayStr();
  if(!S.sel) S.sel = today;
  const first = new Date(y, m-1, 1);
  const startWd = (first.getDay()+6)%7;
  const days = new Date(y, m, 0).getDate();
  const rows = (()=>{
    const t=[]; for(let i=0;i<startWd;i++) t.push(null);
    for(let d=1;d<=days;d++) t.push(`${y}-${pad(m)}-${pad(d)}`);
    return t;
  })();
  const monthChecks = allChecks().filter(c=>c.d.slice(0,7)===`${y}-${pad(m)}`);
  const dayCount = new Set(monthChecks.map(c=>c.d)).size;
  const sum = monthSummary(monthChecks);

  const el = document.getElementById('v-cal');
  el.innerHTML = `
    ${planStripHTML()}
    ${todayCardHTML()}
    <div class="monbar">
      <button class="navbtn" data-act="prev">‹</button>
      <div class="m">${y} 年 ${m} 月<em>打卡 ${dayCount} 天</em></div>
      <button class="navbtn" data-act="next">›</button>
    </div>
    <div class="wd">${WD.map(w=>`<span>${w}</span>`).join('')}</div>
    <div class="cal">
      ${rows.map(d=>{
        if(!d) return `<div class="cell blank"></div>`;
        const cs = checkOn(d);
        const c0 = cs[0];
        const img = c0 && c0.ph ? phImg(c0.ph, '', true) : '';
        const cnt = cs.length ? `<span class="cnt">${cs.length}</span>` : '';
        const cls = [ 'cell', cs.length?'has':'', d===today?'today':'', d===S.sel?'sel':'', d>today?'future':'' ].join(' ');
        return `<div class="${cls}" data-act="day" data-d="${d}"><span class="dn">${Number(d.slice(8))}</span>${img}${cnt}</div>`;
      }).join('')}
    </div>
    <div id="dayDetail">${renderDayDetail()}</div>
    <div class="sec-title"><span class="t">这个月</span><span class="m">${monthChecks.length} 次记录</span></div>
    <div class="mstat">
      <div class="mcard"><span class="mv">${dayCount}</span><span class="ml">打卡天数</span></div>
      <div class="mcard"><span class="mv">${sum.wears}</span><span class="ml">上身件次</span></div>
    </div>
    <div class="sumcard">${sum.lines.length ? sum.lines.map(l=>`<p>${l}</p>`).join('') : '<p style="color:#9A9A9A">这个月还没有穿搭记录。</p>'}</div>
    ${(()=>{ const kb = Math.round(lsUsage()/1024);
      if(kb < 1200) return '';
      const mb = (kb/1024).toFixed(1), tight = kb > 3600;
      return `<p class="lsuse${tight?' warn':''}">本地已占 ${mb} MB / 上限约 5 MB${tight?' · 空间快满了，打卡会存不下，先去导出备份再清旧照片':''}</p>`;
    })()}
    <div style="height:16px"></div>`;
}
function monthSummary(list){
  const catRank={}, tagRank={}, itemRank={};
  let wears=0;
  list.forEach(c=>{
    const cats=[];
    (c.ids||[]).forEach(r=>{
      const it=itemById(r); if(!it) return;
      wears++;
      if(it.k){ catRank[it.k]=(catRank[it.k]||0)+1; if(!cats.includes(it.k)) cats.push(it.k); }
      const key=it.c+'|'+it.n;
      itemRank[key]=(itemRank[key]||0)+1;
      (it.sg||[]).forEach(g=>{ tagRank[g]=(tagRank[g]||0)+1; });
    });
    if(cats.length>1){
      const ORDER=['外套','上装','下装','配件'];
      cats.sort((a,b)=>(ORDER.indexOf(a)<0?9:ORDER.indexOf(a))-(ORDER.indexOf(b)<0?9:ORDER.indexOf(b)));
      const k=cats.slice(0,2).join('＋');
      catRank['__pair__'+k]=(catRank['__pair__'+k]||0)+1;
    }
  });
  const top=(obj,min)=>{ const e=Object.entries(obj).filter(([k])=>!k.startsWith('__pair__')).sort((a,b)=>b[1]-a[1]); return e.length&&e[0][1]>=min?e[0]:null; };
  const tCat=top(catRank,1);
  const tItem=Object.entries(itemRank).sort((a,b)=>b[1]-a[1])[0];
  const tTag=top(tagRank,1);
  const pairs=Object.entries(catRank).filter(([k])=>k.startsWith('__pair__')).map(([k,v])=>[k.replace('__pair__',''),v]).sort((a,b)=>b[1]-a[1]);
  const tPair = pairs.length && pairs[0][1]>=2 ? pairs[0] : null;
  const lines=[];
  if(tCat) lines.push(`本月你穿了 ${tCat[1]} 次${tCat[0]}${tItem&&tItem[1]>=2?`，出现最多的是 ${esc(tItem[0].split('|')[0])} ${esc(tItem[0].split('|')[1])}`:''}。`);
  if(tPair||tTag){
    const seg=[];
    if(tPair) seg.push(`搭配多是「${tPair[0]}」`);
    if(tTag) seg.push(`风格偏${esc(tTag[0])}`);
    lines.push(seg.join('，')+'。');
  }
  return {wears, lines};
}
function renderDayDetail(){
  const d = S.sel;
  const cs = checkOn(d);
  const dn = Number(d.slice(8));
  const wd = WD[(new Date(d).getDay()+6)%7];
  if(!cs.length){
    const pl = planOf(d);
    const planned = pl && pl.ids && pl.ids.length ? pl : null;
    return `<div class="daycard">
      <div class="dh"><b>${Number(d.slice(5,7))} 月 ${dn} 日 · 周${wd}</b><em>${d===todayStr()?'今天':''}</em></div>
      ${planned
        ? `<p style="color:#8A5A46">这天排了一套，但没打卡。</p><div class="dayrow">${planned.ids.map(r=>{const it=itemById(r); return it?`<div class="lk" data-act="item" data-r="${it.i}">${pic(it,'')}<span class="c">${esc(it.c)}</span></div>`:'';}).join('')}</div>`
        : `<p style="color:#9A9A9A">这天没有记录。</p>`}
      <div style="height:12px"></div>
      <button class="recbtn" data-act="rec" data-d="${d}">记录这一天</button>
    </div>`;
  }
  const asking = (i)=>!!(S.ckAsk && S.ckAsk.d===d && S.ckAsk.i===i);
  return cs.map((c,ci)=>`<div class="daycard">
      <div class="dh"><b>${Number(d.slice(5,7))} 月 ${dn} 日 · 周${wd}</b><span class="dhr"><em>${esc(c.sc||'未填场合')}</em><button class="starmini${isStar(c)?' on':''}" data-act="ckstar" data-d="${d}" data-i="${ci}" title="设为 OOTD">${isStar(c)?'★':'☆'}</button><button class="ckdel" data-act="ckask" data-d="${d}" data-i="${ci}" title="删掉这次打卡">删</button></span></div>
      ${c.ph?phImg(c.ph, 'bigphoto', true):''}
      <div class="dayrow">${(c.ids||[]).map(r=>{const it=itemById(r); return it?`<div class="lk" data-act="item" data-r="${r}">${pic(it,'')}<span class="c">${esc(it.c)}</span></div>`:'';}).join('')}</div>
      ${c.fe?`<p>${esc(c.fe)}</p>`:''}
      ${asking(ci)?`<div class="ckask"><button class="btn ghost" data-act="ckcancel">算了</button><button class="btn" data-act="ckdo" data-d="${d}" data-i="${ci}">确认删掉这次打卡</button></div>`:''}
    </div>`).join('') + `<div style="height:10px"></div><button class="recbtn" data-act="rec" data-d="${d}">再记录一次</button>`;
}

/* ===== 31_record.js · 记录（当天回写） ===== */
/* ---------- 记录 ---------- */
function openRecord(date){
  S.recDate = date; S.picked = []; S.feel = ''; S.scene = '通勤'; S.recPh = '';
  S.recWhy = []; S.recWhyNote = '';
  renderRecord();
}
function renderRecord(){
  const d = S.recDate || todayStr();
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">记录 ${Number(d.slice(5,7))} 月 ${Number(d.slice(8))} 日</span><span class="m">${S.picked.length?'已选 '+S.picked.length+' 件':'还没选'}</span></div>
    <label class="recph">${S.recPh?`<img src="${S.recPh}" alt=""><span class="rph">换一张</span>`:`<span class="rphi">＋ 拍一张 / 传今天的全身照<em>不穿这身也能只记穿搭</em></span>`}
      <input type="file" accept="image/*" id="recPhFile"></label>
    <div class="picked">
      ${S.picked.map(r=>{const it=itemById(r);return `<div class="pk">${it?pic(it,''):''}<button class="x" data-act="unpick" data-r="${r}">×</button><span class="lb">${esc(it?it.c:'')}</span></div>`;}).join('')}
      <button class="addbtn" data-act="picker"><span style="font-size:18px;line-height:1">+</span><span>选单品</span></button>
    </div>
    <div class="sec-title"><span class="t">场合</span><span class="m">单选</span></div>
    <div class="chips" style="padding-top:0">${SCENES.map(s=>`<button class="chip${S.scene===s?' on':''}" data-act="scene" data-s="${s}"><span>${s}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">一句感受</span><span class="m">可留空 · 也可以说</span></div>
    <textarea id="feel" placeholder="好穿吗？为什么穿这套？">${esc(S.feel)}</textarea>
    <div class="sec-title"><span class="t">这套好在哪</span><span class="m">可跳过 · 四选</span></div>
    <div class="chips" style="padding-top:0">${WHY_TAGS.map(t=>`<button class="chip${(S.recWhy||[]).indexOf(t)>=0?' on':''}" data-act="rwtg" data-t="${t}"><span>${t}</span></button>`).join('')}</div>
    <textarea id="recWhy" placeholder="补一句为什么（可不填）：两块料都是粗的，互相应和">${esc(S.recWhyNote||'')}</textarea>
    <div class="hint" style="margin-top:-6px">点一下就好，不用打字。这句会变成一条规则草稿。</div>
    <button class="vbtn" data-act="voice" data-t="feel" data-label="语音记一句"><span class="vdot"></span>语音记一句</button>
    <div style="height:14px"></div>
    <button class="btn" data-act="save">存下这条</button>
    <div style="height:6px"></div></div>`;
  const f = document.getElementById('feel'); if(f) f.addEventListener('input', e=>{ S.feel = e.target.value; });
  const rw = document.getElementById('recWhy'); if(rw) rw.addEventListener('input', e=>{ S.recWhyNote = e.target.value; });
  const rf = document.getElementById('recPhFile');
  if(rf) rf.addEventListener('change', e=>{
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const fr = new FileReader();
    fr.onload = ev=>{
      const im = new Image();
      im.onload = ()=>{
        const w = Math.min(620, im.width), h = Math.round(im.height*w/im.width);
        const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
        cv.getContext('2d').drawImage(im,0,0,w,h);
        S.recPh = cv.toDataURL('image/jpeg',0.5);
        renderRecord();
      };
      im.src = ev.target.result;
    };
    fr.readAsDataURL(file);
  });
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}


/* ===== 32_voice.js · 语音输入与转写 ===== */
/* ---------- 语音 ---------- */
/* 把口语里的填充词、重复、口头禅压掉，留下能落表的一句 */
function tidySpeech(s){
  let t = ' ' + String(s||'').replace(/\s+/g,' ') + ' ';
  t = t.replace(/[嗯额呃哦噢啊诶呀唉]+/g,' ');
  t = t.replace(/那个|内个|就是说|你知道吧|对吧|怎么说呢|怎么说|反正吧|反正/g,' ');
  t = t.replace(/(^|[，。！？、\s])然后(呢)?/g,'$1');
  t = t.replace(/(就是|然后|这个|那个)(就是|然后|这个|那个)+/g,'$1');
  t = t.replace(/(觉得|说|是|好|行|对)吧/g,'$1');
  t = t.replace(/吧(?=[，。！？\s]|$)/g,'');
  t = t.replace(/^\s*(就是|然后|这个|那个)[，,\s]*/,'');
  for(let i=0;i<3;i++){
    t = t.replace(/([^\x00-\x7F])\s+([^\x00-\x7F])/g,'$1$2');
    t = t.replace(/([，。！？、])\s+/g,'$1');
    t = t.replace(/\s+([，。！？、])/g,'$1');
  }
  t = t.replace(/[，、]\s*[，、]+/g,'，');
  t = t.replace(/^[，、\s]+|[，。、\s]+$/g,'');
  t = t.replace(/([^，。！？\s]{2,8})\1+/g,'$1');
  if(t.length>48){
    const cut = t.slice(0,48);
    const p = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('。'));
    t = (p>16 ? cut.slice(0,p) : cut + '…');
  }
  return t;
}
function wNoteVoice(btn){
  const el = document.getElementById('wNote'); if(!el) return;
  const base = String(el.value||'').trim();
  voiceRun(btn, (fin, tmp, final)=>{
    const raw = (fin||'') + (tmp||'');
    if(!raw && !final) return;
    const said = String(fin||'').trim();
    if(final && said){
      const clean = tidySpeech(said) || said;
      el.value = base ? (base + '，' + clean).replace(/，{2,}/g,'，') : clean;
    }else{
      el.value = base ? base + '，' + raw : raw;
    }
    S.wNote = el.value;
  });
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const V = { on:false, recog:null };
function voiceStop(){ try{ V.recog && V.recog.stop(); }catch(e){} V.on=false; }
function vReset(btn){ if(!btn) return; btn.classList.remove('on'); btn.innerHTML='<span class="vdot"></span>'+(btn.dataset.label||'说一句'); }
function voiceRun(btn, onText){
  if(!SR){
    alert('当前浏览器不支持网页语音识别。\n点一下输入框，用键盘上那个麦克风说，一样能转成字。');
    return;
  }
  if(V.on){ voiceStop(); vReset(document.querySelector('.vbtn.on')); return; }
  let fin = '';
  const r = new SR();
  r.lang='zh-CN'; r.continuous=true; r.interimResults=true;
  r.onresult = e=>{
    let tmp = '';
    for(let i=e.resultIndex;i<e.results.length;i++){
      const x = e.results[i];
      if(x.isFinal) fin += x[0].transcript; else tmp += x[0].transcript;
    }
    onText(fin, tmp, false);
  };
  r.onerror = ev=>{ V.on=false; vReset(btn); if(ev.error==='not-allowed') alert('没有麦克风权限。到浏览器设置里允许这个页面用麦克风再试。'); };
  r.onend = ()=>{ V.on=false; vReset(btn); onText(fin,'',true); };
  V.recog=r; V.on=true;
  try{ r.start(); }catch(e){ V.on=false; return; }
  if(btn){ btn.classList.add('on'); btn.innerHTML='<span class="vdot"></span>正在听，说完点一下'; }
}
function voiceStart(id, btn){
  id = id || 'feel';
  const el = document.getElementById(id);
  const b = btn || document.querySelector('.vbtn[data-t="'+id+'"]');
  if(!SR && el){ el.focus(); }
  const base = el ? String(el.value||'').trim() : '';
  voiceRun(b, (fin, tmp, final)=>{
    if(!el) return;
    el.value = (base? base+' ':'') + fin + tmp;
    el.dispatchEvent(new Event('input'));
  });
}
/* 说一句 → 解析买不买字段 */
function parseDecide(txt){
  const t = String(txt||'').replace(/[，,。；;]/g,' ');
  let times=null, price=null;
  const tm = t.match(/(\d+)\s*次/);
  if(tm) times = Number(tm[1]);
  const pm = t.match(/(\d+(?:\.\d+)?)\s*(?:元|块钱|块|rmb|RMB)/);
  if(pm) price = Number(pm[1]);
  if(price==null){
    const nums = (t.match(/\d+(?:\.\d+)?/g)||[]).map(Number).filter(n=>n!==times);
    if(nums.length) price = Math.max(...nums);
  }
  let name = t
    .replace(/(?:一年|每年|1年)?\s*(?:大概|可能|估计)?\s*穿\s*\d+\s*次/g,' ')
    .replace(/\d+\s*次/g,' ')
    .replace(/(\d+(?:\.\d+)?)\s*(?:元|块钱|块|rmb|RMB)/g,' ')
    .replace(/^(?:买|想买|看中|看上|想入|这件|一个|一条|一双)\s*/,'')
    .replace(/\s+/g,' ').trim();
  name = name.replace(/\d+(?:\.\d+)?\s*$/,'').replace(/^(?:一条|一件|一双|一个|一只|一款|一件儿)\s*/,'');
  name = name.replace(/^[的和与、\s]+|[的和与、\s]+$/g,'').replace(/\s{2,}/g,' ');
  let cat=null;
  const alias = {'外套':['大衣','风衣','夹克','皮衣','西装','羽绒'],'裤装':['裤'],'裙子':['半裙','百褶裙','短裙','连衣裙','长裙','连衣'],'鞋':['鞋','靴','乐福','玛丽珍'],'包':['包','托特','腋下包','双肩'],
    '配饰':['围巾','耳环','项链','帽','腰带','墨镜'],'针织':['毛衣','针织','开衫','羊绒'],
    'T恤':['T恤','短袖','体恤'],'衬衫':['衬衫','衬衣'],'吊带':['吊带','背心']};
  for(const [k,ws] of Object.entries(alias)){ if(ws.some(w=>t.includes(w))){ cat=k; break; } }
  if(!cat) for(const c of CATS){ if(c!=='全部' && t.includes(c)){ cat=c; break; } }
  if(name.length>24) name = name.slice(0,24);
  return {name, price, times, cat};
}
function decideVoice(btn){
  voiceRun(btn, (fin, tmp, final)=>{
    if(!final) return;
    const r = parseDecide(fin);
    if(!r.name && r.price==null){ alert('没太听清。可以说「黑色托特包 899 元 一年穿 30 次」这样。'); return; }
    if(r.name) S.dName = r.name;
    if(r.cat) S.dCat = r.cat;
    if(r.price!=null) S.dPrice = String(r.price);
    if(r.times!=null) S.dTimes = String(r.times);
    renderDecide();
  });
}
/* 说一句选择理由 */
const MOOD_WORDS = [['法式',['法式','优雅','女人味','浪漫']],['文艺',['文艺','松弛','复古感','慵懒']],
  ['街头',['街头','酷','帅','潮流','有个性']],['中性',['中性','干净','利落','极简']],
  ['休闲',['休闲','舒服','随便','日常']],['运动',['运动','活力','轻']],
  ['度假',['度假','海边','旅行']],['正式',['正式','端庄','见客户']]];
function whyVoice(btn){
  voiceRun(btn, (fin, tmp, final)=>{
    if(!final) return;
    const t = fin.trim();
    if(!t){ alert('没听清，再说一次。'); return; }
    S.anchorWhy = t;
    const tags = [];
    MOOD_WORDS.forEach(([tag,ws])=>{ if(ws.some(w=>t.includes(w))) tags.push(tag); });
    if(t.includes('显高')||t.includes('高一点')||t.includes('身材')) tags.push('中性');
    S.anchorTags = tags;
    renderToday();
  });
}
/* 说一句场合 */
function sceneVoice(btn){
  voiceRun(btn, (fin, tmp, final)=>{
    if(!final) return;
    const t = fin;
    const map = [['通勤',['通勤','上班','公司','办公室']],['约会',['约会','约人','见面']],
      ['居家',['居家','在家','家里','宅']],['运动',['运动','健身','跑步','游泳','瑜伽']],
      ['正式场合',['正式','面试','开会','婚礼','年会','典礼']]];
    for(const [sc,ws] of map){ if(ws.some(w=>t.includes(w))){ S.scene = sc; renderToday(); return; } }
    alert('没听出场合。可以说「今天通勤」或「晚上约会」。');
  });
}


/* ===== 33_entry.js · 录入单品 ===== */
/* ---------- 录入单品 ---------- */
function openAdd(){
  S.addCat = S.addCat || 'T恤';
  S.addPh = S.addPh || ''; S.addName=''; S.addCl=''; S.addB=''; S.addP=''; S.addD=todayStr(); S.addNo='';
  renderAdd();
}
function renderAdd(){
  const cats = CATS.filter(c=>c!=='全部');
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">录入单品</span><span class="m">图 / 字 / 话都能填</span></div>
    <div class="addph">
      <label class="phslot">${S.addPh?`<img src="${S.addPh}" alt=""><button class="phx" data-act="addphclear">×</button>`:`<span>＋<em>加图片</em></span>`}
        <input type="file" accept="image/*" id="addPhFile"></label>
    </div>
    <input class="fld" id="addName" placeholder="名称（必填，比如 深绿长风衣）" value="${esc(S.addName)}">
    <div class="sec-title"><span class="t">品类</span><span class="m">单选</span></div>
    <div class="chips" style="padding:0 0 4px">${cats.map(c=>`<button class="chip${S.addCat===c?' on':''}" data-act="addcat" data-c="${c}"><span>${c}</span></button>`).join('')}</div>
    <div class="frow"><input class="fld" id="addCl" placeholder="颜色" value="${esc(S.addCl)}"><input class="fld" id="addB" placeholder="品牌" value="${esc(S.addB)}"></div>
    <div class="frow"><input class="fld" id="addP" placeholder="实付价" inputmode="decimal" value="${esc(S.addP)}"><input class="fld" id="addD" type="date" value="${esc(S.addD||todayStr())}"></div>
    <div class="sec-title"><span class="t">一句备注</span><span class="m">可留空 · 也可以说</span></div>
    <textarea id="addNo" placeholder="为什么买、什么场合穿、手感如何">${esc(S.addNo)}</textarea>
    <button class="vbtn" data-act="voice" data-t="addNo" data-label="语音记一句"><span class="vdot"></span>语音记一句</button>
    <div style="height:14px"></div>
    <button class="btn" data-act="addsave">存进衣橱</button>
    <div class="hint" style="margin-top:10px">先存在这台手机上，之后一起同步进飞书表。</div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
  const bind = (id,k)=>{ const n=document.getElementById(id); if(n) n.addEventListener('input', e=>{ S[k]=e.target.value; }); };
  bind('addName','addName'); bind('addCl','addCl'); bind('addB','addB'); bind('addP','addP'); bind('addD','addD'); bind('addNo','addNo');
  const f = document.getElementById('addPhFile');
  if(f) f.addEventListener('change', e=>{
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const fr = new FileReader();
    fr.onload = ev=>{ const im=new Image(); im.onload=()=>{
      const w=Math.min(900,im.width), h=Math.round(im.height*w/im.width);
      const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(im,0,0,w,h);
      S.addPh = cv.toDataURL('image/jpeg',0.68); renderAdd();
    }; im.src=ev.target.result; };
    fr.readAsDataURL(file);
  });
}
function saveNew(){
  const n = (S.addName||'').trim();
  if(!n){ alert('名字还是要填一个的'); return; }
  const it = { i:'local_'+Date.now(), n:n, c:S.addCat, k:S.addCat,
    cl:(S.addCl||'').trim(), b:(S.addB||'').trim(),
    p:S.addP?Number(S.addP):null, dt:S.addD||todayStr(),
    no:(S.addNo||'').trim(), img:S.addPh||'', st:'在库', w:0, sg:[], se:[], m:[], f:'', s:'' };
  NEW_ITEMS.unshift(it); ITEMS.unshift(it);
  try{ lsSet(LS_NEW, NEW_ITEMS); }catch(e){}
  S.addPh=''; S.addName=''; S.addCl=''; S.addB=''; S.addP=''; S.addNo='';
  S.sort='new'; S.cat='全部'; S.q='';
  closeSheet(); setTab('wardrobe'); renderWardrobe();
  setTimeout(()=>{ if(!S.q && S.cat==='全部') window.scrollTo({top:0}); },60);
}

/* ============ 未来 7 天：长按把某天那套拖到另一天，没落到位就弹回 ============ */
(function(){
  const HOLD = 420;
  let timer = null, ctx = null, hoverEl = null, sx = 0, sy = 0, moved = false, guard = false;

  function clearTimer(){ if(timer){ clearTimeout(timer); timer = null; } }
  function dLabel(d){ return Number(d.slice(5,7)) + '/' + Number(d.slice(8)); }
  function dropClean(){ if(hoverEl){ hoverEl.classList.remove('drophint'); hoverEl = null; } }

  function dayElAt(x, y){
    const el = document.elementFromPoint(x, y);
    const p = el && el.closest ? el.closest('.pday') : null;
    if(!p || !p.dataset.d) return null;
    if(ctx && p === ctx.el) return null;
    return p;
  }

  /* 搬家：目标空着就移过去；目标已有排期，两边对调 */
  function movePlanDay(from, to){
    const a = PLAN[from];
    if(!a || !a.ids || !a.ids.length) return false;
    const b = PLAN[to];
    if(b && b.ids && b.ids.length) PLAN[from] = b; else delete PLAN[from];
    PLAN[to] = a;
    savePlanAll();
    return true;
  }

  /* 长按 -> 造一张跟着手指走的浮层，原卡留半透明占位 */
  function begin(el){
    const p = planOf(el.dataset.d);
    if(!p || !p.ids || !p.ids.length) return;
    const r = el.getBoundingClientRect();
    const g = el.cloneNode(true);
    g.classList.add('dragghost');
    g.removeAttribute('data-act');
    g.style.width = r.width + 'px';
    g.style.height = r.height + 'px';
    g.style.left = r.left + 'px';
    g.style.top = r.top + 'px';
    document.body.appendChild(g);
    el.classList.add('srchollow');
    ctx = {el: el, ghost: g, from: el.dataset.d, rect: r, ax: sx, ay: sy};
    document.body.classList.add('dragmode');
    if(navigator.vibrate){ try{ navigator.vibrate(18); }catch(e){} }
  }

  function follow(x, y){
    if(!ctx) return;
    /* 跟手：按住的点不动，卡片跟着走；比原卡稍小一点，压在目标上也能看见高亮 */
    const dx = x - ctx.ax;
    const dy = y - ctx.ay;
    ctx.ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(.86) rotate(-1.5deg)';
  }

  function trackHover(x, y){
    const t = dayElAt(x, y);
    if(t === hoverEl) return;
    dropClean();
    if(t){ t.classList.add('drophint'); hoverEl = t; }
  }

  function cleanup(){
    if(ctx && ctx.ghost){ ctx.ghost.remove(); }
    if(ctx && ctx.el) ctx.el.classList.remove('srchollow');
    dropClean();
    document.body.classList.remove('dragmode');
    ctx = null;
  }

  function finish(){
    if(!ctx) return;
    const c = ctx;
    const to = hoverEl ? hoverEl.dataset.d : '';
    const from = c.from;

    if(!moved){ cleanup(); return; }          /* 长按原地松手 = 当普通点击 */

    if(!to || to === from){                   /* 没落到位：弹回原处 */
      dropClean();
      c.el.classList.remove('srchollow');
      document.body.classList.remove('dragmode');
      c.ghost.style.transition = 'transform .26s cubic-bezier(.34,1.45,.64,1)';
      c.ghost.style.transform = 'translate(0,0) scale(1) rotate(0deg)';
      const g = c.ghost;
      setTimeout(()=>{ g.remove(); }, 280);
      ctx = null;
      toast('没落在某一天，弹回去了');
      guard = true; setTimeout(()=>{ guard = false; }, 500);
      return;
    }

    /* 命中：浮层吸进目标格后消失，再提交搬家 */
    const tr = hoverEl.getBoundingClientRect();
    const refRect = c.rect;
    const tx = (tr.left + tr.width / 2) - (refRect.left + refRect.width / 2);
    const ty = (tr.top + tr.height / 2) - (refRect.top + refRect.height / 2);
    const g = c.ghost;
    dropClean();
    c.el.classList.remove('srchollow');
    document.body.classList.remove('dragmode');
    ctx = null;

    const hadCheck = checkOn(from).length > 0;
    if(movePlanDay(from, to)){
      renderCal();
      g.style.transition = 'transform .2s ease, opacity .2s ease';
      g.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(.62) rotate(0deg)';
      g.style.opacity = '0';
      setTimeout(()=>{ g.remove(); }, 220);
      toast('已搬到 ' + dLabel(to) + (hadCheck ? '；打卡照片还留在 ' + dLabel(from) : ''), 2800);
      guard = true; setTimeout(()=>{ guard = false; }, 500);
    } else {
      g.remove();
    }
  }

  document.addEventListener('pointerdown', e=>{
    if(e.button != null && e.button !== 0) return;
    const el = e.target.closest ? e.target.closest('.pday') : null;
    if(!el) return;
    sx = e.clientX; sy = e.clientY;
    clearTimer();
    timer = setTimeout(()=>{ timer = null; begin(el); }, HOLD);
  }, true);

  document.addEventListener('pointermove', e=>{
    if(!ctx){
      if(timer && (Math.abs(e.clientX - sx) > 9 || Math.abs(e.clientY - sy) > 9)) clearTimer();
      return;
    }
    if(e.cancelable) e.preventDefault();
    moved = true;
    follow(e.clientX, e.clientY);
    trackHover(e.clientX, e.clientY);
  }, {passive:false});

  document.addEventListener('pointerup', e=>{
    clearTimer();
    if(ctx){ if(e.cancelable) e.preventDefault(); finish(); }
  }, true);

  document.addEventListener('pointercancel', ()=>{ clearTimer(); cleanup(); }, true);

  /* 拖完松手别让那次点击又把某天打开 */
  document.addEventListener('click', e=>{
    if(!guard) return;
    guard = false;
    e.stopPropagation(); e.preventDefault();
  }, true);

  document.addEventListener('contextmenu', e=>{
    if(e.target.closest && e.target.closest('.pday')) e.preventDefault();
  });
})();

/* ===== 40_sheet.js · 弹层外壳 openSheet / closeSheet ===== */
/* ---------- 弹层 ---------- */
const mask = document.getElementById('mask');
const sheet = document.getElementById('sheet');
function openSheet(html){ sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">${html}</div>`; mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden'; sheet.scrollTop = 0; }
function closeSheet(){ mask.classList.remove('on'); sheet.classList.remove('on'); document.body.style.overflow=''; }
mask.addEventListener('click', closeSheet);


const LS_REV = 'wardrobe_rev_v1';
const REV_TAGS = ['材质差','没有场景','不知道怎么搭配','穿着不太舒服','穿着不出彩','难打理'];
const REV_LIKE = ['品质好','实穿性强','穿着舒服','容易打理','穿着有感觉'];
let REV = lsGet(LS_REV, (SEED&&SEED.rev)||{}) || {};
const revKey = it => it.i || ('c:'+it.c);
function revOf(it){
  const k = revKey(it);
  let r = REV[k];
  if(!r) r = REV[k] = {};
  if(!Array.isArray(r.tags)) r.tags = [];
  if(!Array.isArray(r.likes)) r.likes = [];
  if(typeof r.txt !== 'string') r.txt = '';
  if(!Array.isArray(r.entries)) r.entries = [];
  /* 老数据只有一句话：迁成一条无日期记录 */
  if(!r.entries.length && r.txt && !r._mig){
    r.entries.push({d:'', txt:r.txt, wearAt:0, tags:r.tags.slice()});
    r._mig = 1;
  }
  return r;
}
function saveRev(){ return lsSet(LS_REV, REV); }
/* 时间线头上的时间：今年省掉年份，同日多条靠时分区分 */
function revWhen(e){
  if(!e.d) return '早前';
  const p = String(e.d).split('-');
  const ny = new Date().getFullYear();
  const head = (Number(p[0])===ny) ? (p[1]+'-'+p[2]) : e.d;
  if(!e.ts) return head;
  const t = new Date(e.ts);
  return head + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
}
/* 记下一条点评：追加到时间线，自动识别原因并并进汇总标签 */
function revSubmit(rid, txt){
  const it = itemById(rid); if(!it) return false;
  const t = String(txt||'').trim(); if(!t) return false;
  const r = revOf(it);
  const hits = autoTagsOf(t).filter(k=>!r.tags.includes(k));
  hits.forEach(k=>r.tags.push(k));
  r.entries.push({d: todayStr(), ts: Date.now(), txt:t, wearAt: wearCnt(it), tags: r.tags.slice()});
  r.txt = t; r.autoDone = true;
  const ok = saveRev();
  if(ok){
    openItem(rid);
    setTimeout(()=>{
      const s0 = document.getElementById('revStat');
      if(s0){
        s0.textContent = '已记下 · 第'+r.entries.length+'条'+(hits.length?('，我勾了「'+hits.join('、')+'」'):'');
        s0.className = 'revstat ok';
      }
    }, 80);
  }
  return ok;
}
/* 语音记点评：说完自动记下 */
function revVoice(btn, rid){
  const el = document.getElementById('revTxt');
  if(!el) return;
  const base = String(el.value||'').trim();
  voiceRun(btn, (fin, tmp, final)=>{
    el.value = (base? base+' ':'') + fin + tmp;
    if(final){
      const t = String(el.value||'').trim();
      if(t) setTimeout(()=>revSubmit(rid, t), 320);
    }
  });
}
/* ===== 41_review.js · 点评：从一句话里识别原因 ===== */
/* ---------- 点评：从一句话里识别原因 ---------- */
const REV_AUTO = [
  {k:'穿着不太舒服', w:['扎','痒','勒','磨','卡脖子','闷','紧绷','硌','刺']},
  {k:'材质差', w:['起球','掉色','褪色','变形','勾丝','扎人','有味道','太透','静电']},
  {k:'没有场景', w:['没场合','没机会穿','穿不出去','没地方穿','上班不能穿','太隆重']},
  {k:'不知道怎么搭配', w:['不会搭','配不上','难配','搭不了','没有能搭的']},
  {k:'穿着不出彩', w:['显胖','显矮','显壮','显黑','老气','土气','没气质']},
  {k:'难打理', w:['难洗','要干洗','不能机洗','要熨','粘毛','容易皱']}
];
function autoTagsOf(txt){
  const t = String(txt||'');
  return REV_AUTO.filter(r=>r.w.some(w=>t.includes(w))).map(r=>r.k);
}

const LS_SG = 'wardrobe_sg_v1';
let SGOVR = lsGet(LS_SG, (SEED&&SEED.sg)||{}) || {};
ITEMS.forEach(it=>{ const o = SGOVR[revKey(it)]; if(Array.isArray(o)) it.sg = o.slice(); });
const LS_META = 'wardrobe_meta_v1';
let META = lsGet(LS_META, {});
function metaOf(rid){ if(!META[rid]) META[rid] = {links:[], shots:[]}; return META[rid]; }
function saveMeta(){ try{ lsSet(LS_META, META); return true; }catch(e){ alert('手机本地空间满了，删几张截图再存'); return false; } }
function recentWears(rid){
  return allChecks().filter(c=>(c.ids||[]).includes(rid)).sort((a,b)=>b.d.localeCompare(a.d));
}
function wearCnt(it){
  const byCheck = recentWears(it.i).length;
  return Math.max(Number(it.w)||0, byCheck);
}
function wearCost(it){
  const n = wearCnt(it), p = Number(it.p)||0;
  if(!p) return null;
  return n ? Math.round(p/n*10)/10 : p;
}
function shortUrl(u){ try{ const x=new URL(u); return x.hostname.replace(/^www\./,'') + (x.pathname.length>1? x.pathname.slice(0,18)+'…' : ''); }catch(e){ return u.slice(0,28); } }

function scrollOpt(){
  const o = sheet.querySelector('.opt-row');
  if(o) setTimeout(()=>o.scrollIntoView({block:'center', behavior:'smooth'}), 60);
}
function openItem(rid, edit){
  const it = itemById(rid); if(!it) return;
  /* 同一件详情已经开着（点打标按钮会重绘），重绘后保持原滚动位置，不跳回主图 */
  const keepSc = (S.curItem===rid && sheet.classList.contains('on')) ? (sheet.scrollTop||0) : 0;
  S.curItem = rid;
  if(S.itemFor!==rid){ S.itemFor=rid; S.itemFold={rev:false,tag:false,arch:false}; S.wearAsk=null; }
  if(edit) S.itemFold=Object.assign({},S.itemFold,{tag:true});
  const F = S.itemFold;
  const rv = revOf(it);
  const rvtags = (rv.tags||[]).concat(rv.likes||[]);
  const rel = relatedPics(it);
  const m = metaOf(it.i);
  const link0 = (m.links||[])[0];
  const recent = recentWears(it.i);
  const lastWear = recent.length ? recent[0].d.slice(5).replace('-','/') : '—';
  const wornToday = checkOn(todayStr()).some(c=>(c.ids||[]).includes(it.i));
  const archBits = [link0?'商品页':''].concat(m.shots.length?[m.shots.length+' 张订单截图']:[]).concat(it.no?['有备注']:[]).filter(Boolean);
  openSheet(`
    <div class="sh-hero">${(()=>{const hs=[it.img].concat(secondOf(it.i)).filter(Boolean);return hs.length?`<div class="herowrap" id="heroWrap">${hs.map(u=>`<img src="${u}" alt="${esc(it.c)}">`).join('')}</div>${hs.length>1?`<div class="sh-dots" id="heroDots">${hs.map((_,j)=>`<i class="${j?'':'on'}"></i>`).join('')}</div>`:''}`:`<div class="ph"><span>${esc(it.c)} 暂无图</span></div>`})()}${it.s==='喜欢'?FAVICON:''}</div>
    <div class="sh-code"><span class="cc">${esc(it.c)}</span>
      <span class="badge">${esc(it.st||'在穿')}</span>
      ${it.f==='D 没穿'?`<span class="badge warn">没穿</span>`:''}
    </div>
    ${S.nameEdit===it.i
      ? `<div class="nm-edit"><input id="nameBox" class="nmin" value="${esc(it.n)}" placeholder="商品名"><div class="nm-btns"><button class="mini ghost" data-act="namecancel" data-r="${it.i}">取消</button><button class="mini" data-act="namesave" data-r="${it.i}">保存</button></div></div>`
      : `<h2 class="sh-name" data-act="namedit" data-r="${it.i}">${esc(it.n)}<span class="nmpen">改名</span></h2>`}
    <span class="sh-brand">${esc(it.b||'品牌未记')} · ${esc(it.k)} · ${esc(it.cl||'颜色未记')}${link0?` · <a href="${esc(link0)}" target="_blank" rel="noopener">商品页 ↗</a>`:''}</span>
    <div class="sh-price"><b>${money(it.p)}</b><span>${it.dt?esc(it.dt):'日期未记'}</span></div>
    <div class="cells cells4">
      <div class="cell2"><span class="cv">${wearCnt(it)}</span><span class="cl">穿过</span></div>
      <div class="cell2"><span class="cv">${wearCost(it)?money(wearCost(it)):'—'}</span><span class="cl">单次成本</span></div>
      <div class="cell2"><span class="cv" style="font-size:12.5px">${esc(it.s||'未标')}</span><span class="cl">满意度</span></div>
      <div class="cell2"><span class="cv" style="font-size:12.5px">${lastWear}</span><span class="cl">最近一次</span></div>
    </div>

    <button class="foldrow" data-act="folds" data-k="rev">
      <span class="fl">点评</span>
      <span class="fv">${rv.entries.length
        ? `<b class="revcnt">${rv.entries.length} 条</b><em>“${esc(rv.entries[rv.entries.length-1].txt.slice(0,22))}”</em>`
        : '<em class="dim">还没写，点开记一条</em>'}</span>
      <span class="fch">${F.rev?'收':'›'}</span>
    </button>
    ${F.rev?`<div class="foldbody">
      ${rv.entries.length?`<div class="revtl">${rv.entries.slice().reverse().map((e,ei)=>`
        <div class="revitem">
          <div class="revmeta"><span>${revWhen(e)}</span>${e.wearAt?`<span>第 ${e.wearAt+1} 次穿之后</span>`:''}${ei===0?`<b>最新</b>`:''}</div>
          <p class="revline">${esc(e.txt)}</p>
          ${(e.tags&&e.tags.length)?`<div class="revchips">${e.tags.map(t=>`<i>${esc(t)}</i>`).join('')}</div>`:''}
        </div>`).join('')}</div>`:''}
      <div class="revlab" style="margin-top:${rv.entries.length?'14px':'0'}">${rv.entries.length?'再记一条':'说说这件'}</div>
      <textarea id="revTxt" class="revtxt" placeholder="现在穿得怎么样？比如：领口扎脖子，穿一天脖子痒，但颜色是真的好看"></textarea>
      <button class="vbtn" data-act="revvoice" data-r="${it.i}"><span class="vdot"></span>说一句，说完自动记下</button>
      <div class="ops" style="margin-top:9px"><button class="btn" data-act="revadd" data-r="${it.i}" style="height:40px;font-size:13px">记下这条</button></div>
      <p class="revhint"><span id="revStat" class="revstat${rv.entries.length?' ok':''}">${rv.entries.length?('已记 '+rv.entries.length+' 条'):'还没有记录'}</span> · 只存在这台手机上，导出时一起带走</p>
      <div class="revlab" style="margin-top:18px">买了不穿 / 后悔的原因<em class="sumtip">汇总，买不买判断看这里</em></div>
      <div class="ops" style="margin-top:6px">${REV_TAGS.map(t=>`<button class="opt${rv.tags.includes(t)?' on':''}" data-act="revtag" data-t="${t}" data-r="${it.i}">${t}</button>`).join('')}</div>
      <div class="revlab" style="margin-top:12px">喜欢 / 常穿的原因</div>
      <div class="ops" style="margin-top:6px">${REV_LIKE.map(t=>`<button class="opt${(rv.likes||[]).includes(t)?' on':''}" data-act="revltag" data-t="${t}" data-r="${it.i}">${t}</button>`).join('')}</div>
    </div>`:''}

    <div class="sh-sec" style="margin-top:13px">
      <span class="st">这件怎么穿过 <em style="font-style:normal;color:#A0A0A0;font-size:10.5px">${rel.length?rel.length+' 张':'还没有'}</em></span>
      ${rel.length?`<div class="relgrid">${rel.slice(0,3).map((r,ri)=>`<div class="relcard" data-act="picview" data-s="${r.src}" data-i="${r.idx}">${(ri===2&&rel.length>3)?`<b class="relplus" data-act="picall" data-r="${it.i}">+${rel.length-3}</b>`:''}<img src="${r.ph}" alt=""><span>${r.kind}${r.cap?' · '+esc(r.cap):''}</span></div>`).join('')}</div>`
        :`<p class="relnone">还没有和这件有关的照片或灵感。传一张实拍，或记一条灵感试试。</p>`}
      <div class="relacts">
        <label class="filebtn small" style="margin:0"><input type="file" accept="image/*" id="secdFile">＋ 传实穿图</label>
        <button class="mini ghost" data-act="inspfromitem" data-r="${it.i}">＋ 记一条灵感</button>
      </div>
    </div>

    <button class="foldrow" data-act="folds" data-k="tag">
      <span class="fl">打标</span>
      <span class="fv"><i>${esc(it.f||'未标频率')}</i><i>${esc(it.s||'未标')}</i>${(()=>{const a=ITEM_STY.includes(sty1Of(it))?sty1Of(it):'',b=ITEM_STY.includes(sty2Of(it))?sty2Of(it):'';return (a?`<i>${esc(a)}</i>`:'')+(b?`<i>·${esc(b)}</i>`:'')+(a||b?'':'<i>未标风格</i>');})()}${sgArr(it).map(g=>`<i>${esc(g)}</i>`).join('')}<i>${esc(catOf(it))}${subOf(it)?'·'+esc(subOf(it)):''}</i></span>
      <span class="fch">${F.tag?'收':'›'}</span>
    </button>
    ${F.tag?`<div class="foldbody">
      <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">${['A 常穿','B 偶尔','C 很少','D 没穿'].map(v=>`<button class="opt${it.f===v?' on':''}" data-act="setf" data-v="${v}" data-r="${it.i}" style="font-size:11.5px">${v.replace(' ','')}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">${['喜欢','不错','一般','后悔'].map(v=>`<button class="opt${it.s===v?' on':''}" data-act="sets" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">风格<span style="font-size:10.5px;color:#8A8A8A;font-weight:400">　最多选 2</span></div><div class="ops">
      ${ITEM_STY.map(v=>`<button class="opt${sty1Of(it)===v||sty2Of(it)===v?' on':''}" data-act="asq" data-v="${v}" data-r="${it.i}" style="font-size:11px;padding:9px 1px"><span>${v}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">还在穿吗</div><div class="ops">${['在穿','闲置','已淘汰'].map(v=>`<button class="opt${it.st===v?' on':''}" data-act="setst" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">风格<span style="font-size:10.5px;color:#8A8A8A;font-weight:400">　最多选 2</span></div><div class="ops">${ITEM_STY.map(v=>`<button class="opt${sty1Of(it)===v||sty2Of(it)===v?' on':''}" data-act="asq" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">季节</div><div class="ops">${['春','夏','秋','冬'].map(v=>`<button class="opt${sgArr(it).includes(v)?' on':''}" data-act="setsg" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">品类</div><div class="ops">${L1.map(k=>`<button class="opt${k===catOf(it)?' on':''}" data-act="setk" data-v="${k}" data-r="${it.i}">${k}</button>`).join('')}</div></div>
      ${subNames(catOf(it)).length?`<div class="opt-row"><div class="or-l">子类</div><div class="ops">${subNames(catOf(it)).map(v=>`<button class="opt${v===subOf(it)?' on':''}" data-act="setsub" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>`:''}
      <div class="addrow" style="margin-top:8px"><input id="subNew" placeholder="新子类，比如「机车皮衣」"><button class="mini" data-act="addsub" data-r="${it.i}">加上</button></div>
      <p class="revhint">${recent.length?'最近穿过：'+recent.slice(0,4).map(c=>c.d.slice(5).replace('-','/')).join('、')+(recent.length>4?' 等 '+recent.length+' 次':''):'打卡记录里还没出现过这件。'}</p>
    </div>`:''}

    <button class="foldrow" data-act="folds" data-k="arch">
      <span class="fl">档案</span>
      <span class="fv"><em class="dim">${archBits.length?archBits.join(' · '):'空'}</em></span>
      <span class="fch">${F.arch?'收':'›'}</span>
    </button>
    ${F.arch?`<div class="foldbody">
      <div class="revlab">商品链接</div>
      ${(m.links||[]).map((l,i)=>`<div class="linkrow"><a href="${esc(l)}" target="_blank" rel="noopener">${esc(shortUrl(l))}</a><button class="lx" data-act="dellink" data-r="${it.i}" data-i="${i}">×</button></div>`).join('')}
      <div class="addrow"><input id="linkInput" type="url" placeholder="粘贴商品链接" inputmode="url"><button class="mini" data-act="savelink" data-r="${it.i}">保存</button></div>
      <div class="revlab" style="margin-top:14px">订单截图 ${m.shots.length?'· '+m.shots.length+' 张':''}</div>
      <div class="shots">${m.shots.map((sp,i)=>`<div class="shot"><img src="${sp}" data-act="shotview" data-r="${it.i}" data-i="${i}" alt=""><button class="sx" data-act="delshot" data-r="${it.i}" data-i="${i}">×</button></div>`).join('')}</div>
      <label class="filebtn small"><input type="file" accept="image/*" id="shotFile">＋ 传订单截图</label>
      <div class="revlab" style="margin-top:14px">我的记录</div>
      ${it.fe?`<p class="archp">穿着感受：${esc(it.fe)}</p>`:''}
      ${it.no?`<p class="archp">备注：${esc(it.no)}</p>`:''}
      ${it.fa?`<p class="archp">淘汰原因：${esc(it.fa)}</p>`:''}
      ${(!it.fe&&!it.no&&!it.fa)?`<p class="archp dim">还没有文字记录</p>`:''}
    </div>`:''}

    <div class="sh-actions" style="margin-top:16px">
      <button class="btn ghost" data-act="close">关闭</button>
      <button class="btn" data-act="${wornToday?'':'wearask'}" data-r="${it.i}">${wornToday?'✓ 今天已记':'今天穿了这件'}</button>
    </div>
    ${S.wearAsk===it.i?`<div class="wearask"><span>今天穿这件？会记一次打卡</span><div><button class="mini ghost" data-act="wearcancel" data-r="${it.i}">算了</button><button class="mini" data-act="wearok" data-r="${it.i}">确认</button></div></div>`:''}
    <div class="twobtn">
      <button class="btn ghost" data-act="around" data-r="${it.i}">围绕它搭一套</button>
      <button class="btn ghost" data-act="planitempick" data-r="${it.i}">排进这周</button>
    </div>
    <div class="moreops">
      ${it.del?`<button data-act="undel" data-r="${it.i}">恢复在库</button>`:`<button data-act="askdel" data-r="${it.i}" style="color:#8A5A46">从衣橱删除</button>`}
    </div>
    ${S.askDel===it.i?`<div class="sh-sec" style="margin-top:12px"><span class="st">确定从衣橱里删掉这件？</span><p style="color:#8A8A8A">只在本页隐藏，表格里的记录不动，随时可以恢复。</p>
       <div class="sh-actions"><button class="btn ghost" data-act="canceldel" data-r="${it.i}">算了</button><button class="btn" data-act="delitem" data-r="${it.i}">确认删除</button></div></div>`:''}
    <div style="height:6px"></div>`);
  if(keepSc) sheet.scrollTop = keepSc;
  const rt = document.getElementById('revTxt');
  if(rt){
    const rid0 = rid;
    let tm2 = null;
    rt.addEventListener('input', e=>{
      const txt = String(e.target.value||'').trim();
      clearTimeout(tm2);
      tm2 = setTimeout(()=>{
        const s0 = document.getElementById('revStat');
        if(!s0) return;
        if(!txt){ s0.textContent = '还没有记录'; s0.className = 'revstat'; return; }
        const it0 = itemById(rid0);
        const hits = it0 ? autoTagsOf(txt).filter(k=>!revOf(it0).tags.includes(k)) : [];
        s0.textContent = hits.length ? ('记下后会勾「'+hits.join('、')+'」') : '还没记下，点「记下这条」';
        s0.className = 'revstat';
      }, 320);
    });
  }
  const sf = document.getElementById('shotFile');
  if(sf) sf.addEventListener('change', e=>{
    const f = e.target.files && e.target.files[0]; if(!f) return;
    const fr = new FileReader();
    fr.onload = ev=>{
      const im = new Image();
      im.onload = ()=>{
        const w = Math.min(760, im.width), h = Math.round(im.height*w/im.width);
        const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
        cv.getContext('2d').drawImage(im,0,0,w,h);
        metaOf(rid).shots.push(cv.toDataURL('image/jpeg',0.62));
        saveMeta(); openItem(rid);
      };
      im.src = ev.target.result;
    };
    fr.readAsDataURL(f);
  });
  const nb = document.getElementById('nameBox');
  if(nb){
    setTimeout(()=>{ nb.focus(); nb.setSelectionRange(nb.value.length, nb.value.length); }, 60);
    nb.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); const sv=document.querySelector('[data-act=namesave]'); if(sv) sv.click(); } });
  }
  const sd = document.getElementById('secdFile');
  if(sd) sd.addEventListener('change', e=>{
    const f = e.target.files && e.target.files[0]; if(!f) return;
    const fr = new FileReader();
    fr.onload = ev=>{
      const im = new Image();
      im.onload = ()=>{
        const w = Math.min(700, im.width), h = Math.round(im.height*w/im.width);
        const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
        cv.getContext('2d').drawImage(im,0,0,w,h);
        (SECOND[rid] = SECOND[rid]||[]).push(cv.toDataURL('image/jpeg',0.6));
        lsSet(LS_SECOND, SECOND); openItem(rid);
      };
      im.src = ev.target.result;
    };
    fr.readAsDataURL(f);
  });
  const hw = document.getElementById('heroWrap');
  if(hw && !hw.__bound){
    hw.__bound = 1;
    hw.addEventListener('scroll', ()=>{
      const i = Math.round(hw.scrollLeft / Math.max(1, hw.clientWidth));
      document.querySelectorAll('#heroDots i').forEach((d,j)=>d.classList.toggle('on', j===i));
    }, {passive:true});
  }
}

function openPicker(back){  S.pickerBack = back || 'record';
  S.pickerLimit = 48; /* 手机上一次渲染 200+ 张 base64 大图会把页面卡死，改成按批加载 */
  S.pickerCat = '全部';
  S.pickerQ = '';
  S.pickerSort = 'wear';
  if((back||'record')!=='plan') S.planAddStyle = '';
  S.pickerSel = (S.pickerBack==='libnew' ? [] : S.pickerBack==='libswap' ? [] : S.pickerBack==='libadd' ? (S.libEditIds||[]).slice() : S.pickerBack==='wlink' ? ((WISH[S.wLinkIdx]||{}).link ? [(WISH[S.wLinkIdx]||{}).link] : []) : S.pickerBack==='insp' ? S.inspIds : (S.pickerBack==='inspd' && INSP[S.pickerInspI]) ? (INSP[S.pickerInspI].ids||[]) : S.pickerBack==='plan' ? (S.planSel||[]) : S.picked).slice();
  renderPicker();
}
function pickerList(){
  const q = (S.pickerQ||'').trim().toLowerCase();
  let list = ITEMS.filter(x=>!isRet(x));
  if(S.pickerCat!=='全部') list = list.filter(x=>catOf(x)===S.pickerCat); /* 必须用 catOf 归一：品类字段存的是打底衫/毛衣/西裤这类细分词，直接比 x.k 会让一大半单品在品类筛选里消失 */
  if(q) list = list.filter(x=>((x.n||'')+' '+(x.b||'')+' '+(x.c||'')+' '+(x.cl||'')+' '+(x.k||'')).toLowerCase().includes(q));
  if(S.pickerSort==='wear') list.sort((a,b)=>(b.w||0)-(a.w||0) || (a.c>b.c?1:-1));
  else if(S.pickerSort==='new') list.sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
  else list.sort((a,b)=>(a.c>b.c?1:-1));
  return list;
}
function pkGridHTML(list){
  if(!list.length) return '<div style="grid-column:1/-1;text-align:center;padding:26px 0;color:#A0A0A0;font-size:12.5px">没有符合条件的单品<br><span style="font-size:11.5px">换个关键词，或把品类切回「全部」</span></div>';
  const lim = S.pickerLimit || 48;
  const shown = list.slice(0, lim);
  const more = list.length - shown.length;
  return shown.map(it=>`<div class="pg${S.pickerSel.includes(it.i)?' sel':''}" data-act="ptoggle" data-r="${it.i}">${pic(it,'')}<span class="tick">✓</span><span class="cn">${esc(it.c)}</span></div>`).join('')
    + (more>0 ? `<button class="pkmore" data-act="morepk" style="grid-column:1/-1;margin:6px 0 10px;padding:11px;border:1px dashed #D8D8D8;border-radius:12px;background:#fff;color:#6B6B6B;font-size:12.5px">还有 ${more} 件，显示更多</button>` : '');
}
/* 搜索/筛选后必须同时刷新列表和件数，否则会出现「写着 14 件但格子空白」的假崩 */
function refreshPickerGrid(){
  const list = pickerList();
  const g = document.getElementById('pkGrid');
  if(g) g.innerHTML = pkGridHTML(list);
  const c = document.getElementById('pkCount');
  if(c) c.textContent = list.length + ' 件';
}
function renderPicker(){
  const list = pickerList();
  const selNames = S.pickerSel.map(r=>{const it=itemById(r);return it?`<b data-act="punpick" data-r="${r}">${esc(it.c)}<i>×</i></b>`:'';}).join('');
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${S.pickerBack==='anchor'?'选主角':(S.pickerBack==='libnew'?'挑这一套的单品':(S.pickerBack==='libswap'?'把这件换成':(S.pickerBack==='libadd'?'再挑几件加进来':(S.pickerBack==='wlink'?'选出衣橱里的那一件':'选单品'))))}</span><span class="m">${S.pickerBack==='wlink'?(S.pickerSel.length?'已选 1 件':'只选一件'):(S.pickerBack==='anchor'?(S.pickerSel.length?'已选 1 件':'选一件'):(S.pickerBack==='libnew'?(S.pickerSel.length?'已选 '+S.pickerSel.length+' 件':'至少两件'):(S.pickerBack==='libswap'?'选一件':(S.pickerBack==='libadd'?'勾上要加的':'已选 '+S.pickerSel.length+' 件'))))}</span></div>
    <div class="pksearch">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="width:15px;height:15px;color:#A0A0A0"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/></svg>
      <input id="pkQ" placeholder="搜编号、名字、品牌或颜色" value="${esc(S.pickerQ||'')}" autocomplete="off">
    </div>
    <div class="pk-tabs">${CATS.map(c=>`<button class="chip${S.pickerCat===c?' on':''}" data-act="pcat" data-c="${c}"><span>${c}</span></button>`).join('')}</div>
    <div class="pkbar">
      ${[['wear','常穿优先'],['new','最近买'],['no','按编号']].map(([k,t])=>`<button class="s${S.pickerSort===k?' on':''}" data-act="psort" data-s="${k}">${t}</button>`).join('')}
      <span id="pkCount" style="margin-left:auto;font-size:11px;color:#A0A0A0;align-self:center">${list.length} 件</span>
    </div>
    ${selNames?`<div class="pksel">${selNames}</div>`:''}
    <div class="pk-grid" id="pkGrid">${pkGridHTML(list)}</div>
    <div class="sh-actions pkactions"><button class="btn ghost" data-act="cancelpick">返回</button><button class="btn" data-act="pdone">完成${S.pickerSel.length?' · '+S.pickerSel.length:''}</button></div>
    <div style="height:6px"></div></div>`;
  const q = document.getElementById('pkQ');
  if(q) q.addEventListener('input', e=>{
    S.pickerQ = e.target.value;
    refreshPickerGrid();
  });
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function openDateFix(){
  const un = ITEMS.filter(x=>!x.dt).sort((a,b)=>(b.p||0)-(a.p||0));
  if(!un.length){ openSheet(`<div class="empty">${ITEMS.length} 件都有购买日期了</div><div class="sh-actions"><button class="btn" data-act="close">好</button></div>`); return; }
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 4px">
      <span style="font-size:13px;font-weight:600">补购买日期</span>
      <button style="border:0;background:transparent;color:#8A8A8A;font-size:11.5px" data-act="close">退出</button></div>
    <div class="hint" style="margin-bottom:10px">${un.length} 件没日期。记得哪天填 2021-10-02，只记得月份填 2021-10，不填就保持空白。</div>
    <div class="dfix">
      ${un.map(x=>`<div class="drow">${pic(x,'dthumb')}<div class="dtx"><b>${esc(x.n)}</b><span>${esc(x.b||'—')} · ${money(x.p)}</span></div>
        <input class="dinput" id="dt_${esc(x.i)}" placeholder="2021-10" value="" autocomplete="off"></div>`).join('')}
    </div>
    <div class="sh-actions"><button class="btn ghost" data-act="close" style="font-size:13px;padding:11px">以后再说</button>
      <button class="btn" data-act="datesave" style="font-size:13px;padding:11px">保存</button></div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function saveDates(){
  let n = 0;
  ITEMS.filter(x=>!x.dt).forEach(x=>{
    const el = document.getElementById('dt_'+x.i); if(!el) return;
    let v = (el.value||'').trim().replace(/[.\/]/g,'-').replace(/\s/g,'');
    if(!v) return;
    let m = v.match(/^(20\d{2})-(\d{1,2})-(\d{1,2})$/);
    if(m){ v = m[1]+'-'+pad(m[2])+'-'+pad(m[3]); }
    else { const m2 = v.match(/^(20\d{2})-(\d{1,2})$/); if(m2){ v = m2[1]+'-'+pad(m2[2]); }
      else { const m3 = v.match(/^(20\d{2})(\d{2})(\d{2})$/); if(m3){ v = m3[1]+'-'+m3[2]+'-'+m3[3]; }
        else { const m4 = v.match(/^(20\d{2})$/); if(!m4) return; } } }
    DATEOV[x.i] = v; x.dt = v; n++;
  });
  lsSet(LS_DT, DATEOV);
  closeSheet(); renderWardrobe(); refreshTab();
  if(n) alert('已补 '+n+' 件的购买日期');
}

function annDone(x){ return !!(x.s && x.f && ITEM_STY.includes(sty1Of(x))); }
function openAnnot(){
  const un = ITEMS.filter(x=>!isRet(x) && !annDone(x));
  if(!un.length){ S.annList=[]; S.annIdx=0; openSheet(`<div class="empty">在穿的都标完了<br>四象限已经是最新的</div><div class="sh-actions"><button class="btn" data-act="close">好</button></div>`); return; }
  S.annIdx = 0; S.annList = un.slice(0, 300); renderAnnot();
}
function annFeSave(){
  const it = S.annList[S.annIdx]; if(!it) return;
  const el = document.getElementById('annFe'); if(!el) return;
  const v = el.value.trim();
  ANNOT[it.i] = ANNOT[it.i] || {};
  ANNOT[it.i].fe = v; it.fe = v;
  saveAnnot();
}
function renderAnnot(){
  const it = S.annList[S.annIdx];
  if(!it){ closeSheet(); refreshTab(); return; }
  /* 重建 innerHTML 会把滚动位置打回顶部，看着像「卡片飞走了」；先记住再还原 */
  const _sc0 = S.annReset ? 0 : (sheet.scrollTop || 0);
  S.annReset = 0;
  const _base = ITEMS.filter(x=>!isRet(x));
  const done = _base.filter(annDone).length;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 6px">
      <span style="font-size:11px;color:#6D6D6D">${esc(it.c)} · 第 ${Math.min(done+1,_base.length)} / ${_base.length} 件</span>
      <button style="border:0;background:transparent;color:#8A8A8A;font-size:11.5px" data-act="close">退出</button></div>
    <div class="ann-prog"><i style="width:${Math.round(done/_base.length*100)}%"></i></div>
    <div style="font-size:10.5px;color:#A0A0A0;margin:6px 2px 0">← 左滑下一件　右滑上一件</div>
    ${it.img?`<img class="ann-img" src="${it.img}" alt="${esc(it.c)}">`:`<div class="ann-img ph" style="height:38vh;display:flex;align-items:center;justify-content:center;color:#A0A0A0">${esc(it.c)}</div>`}
    <h2 class="ann-name">${esc(it.n)}</h2>
    <span class="sh-brand">${esc(it.b||'—')} · ${money(it.p)} · ${esc(it.dt||'日期未记')}</span>
    <div style="height:16px"></div>
    <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">
      ${['喜欢','不错','一般','后悔'].map(v=>`<button class="opt${it.s===v?' on':''}" data-act="as" data-v="${v}" style="font-size:12px;padding:11px 2px"><span>${v}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">
      ${['A 常穿','B 偶尔','C 很少','D 没穿'].map(v=>`<button class="opt${it.f===v?' on':''}" data-act="af" data-v="${v}" style="font-size:11.5px"><span>${v.replace(' ','')}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">风格<span style="font-size:10.5px;color:#8A8A8A;font-weight:400">　最多选 2</span></div><div class="ops">
      ${ITEM_STY.map(v=>`<button class="opt${sty1Of(it)===v||sty2Of(it)===v?' on':''}" data-act="asq" data-v="${v}" data-r="${it.i}" style="font-size:11px;padding:9px 1px"><span>${v}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">还在穿吗<span style="font-size:10.5px;color:#8A8A8A;font-weight:400">　淘汰的点一下就跳下一件</span></div><div class="ops">
      ${['在穿','已淘汰'].map(v=>`<button class="opt${(it.st||'在穿')===v?' on':''}" data-act="ast" data-v="${v}" style="font-size:12.5px"><span>${v}</span></button>`).join('')}</div></div>
    <button class="vbtn" data-act="voice" data-t="annFe" data-label="说一句感受"><span class="vdot"></span>说一句感受</button>
    <textarea id="annFe" style="min-height:58px;margin-top:8px;font-size:13px" placeholder="喜欢它哪一点？哪里不够好？不写也行">${esc(it.fe||'')}</textarea>
    <div style="height:10px"></div>
    <div class="sh-actions pkactions"><button class="btn ghost" data-act="askip" style="font-size:13px;padding:11px">这件跳过</button><button class="btn" data-act="anext" style="font-size:13px;padding:11px">下一件</button></div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
  sheet.scrollTop = _sc0;
  annSwipeBind();
}

/* ---------- 左滑下一件 / 右滑上一件（dating app 式），不用滚到底找按钮 ---------- */
function annSwipeBind(){
  const body = sheet.querySelector('.sh-body');
  if(!body || body._sw) return;
  body._sw = 1;
  body.style.touchAction = 'pan-y';       /* 纵向仍然交给浏览器滚动 */
  body.style.willChange = 'transform';
  let sx=0, sy=0, dx=0, horz=false, live=false, killed=false;
  const snapBack = ()=>{
    body.style.transition='transform .18s ease, opacity .18s ease';
    body.style.transform=''; body.style.opacity='';
    setTimeout(()=>{ body.style.transition=''; }, 200);
  };
  body.addEventListener('pointerdown', e=>{
    if(e.target.closest('button,textarea,input')) return;  /* 按钮和输入框上不起手 */
    sx = e.clientX; sy = e.clientY; dx = 0; horz = false; live = true; killed = false;
  }, {passive:true});
  body.addEventListener('pointermove', e=>{
    if(!live || killed) return;
    dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if(!horz){
      if(Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)*1.25){ horz = true; try{ body.setPointerCapture(e.pointerId); }catch(_){} }
      else if(Math.abs(dy) > 14){ killed = true; return; }   /* 判定为纵向滚动，整段手势作废 */
      else return;
    }
    if(e.cancelable) e.preventDefault();
    body.style.transition = 'none';
    body.style.transform = 'translateX('+dx+'px) rotate('+(dx/70).toFixed(1)+'deg)';
    body.style.opacity = String(Math.max(.32, 1 - Math.abs(dx)/520));
  }, {passive:false});
  const finish = ()=>{
    if(!live){ return; }
    live = false;
    if(!horz || killed){ horz = false; return; }
    horz = false;
    if(Math.abs(dx) < 88){ snapBack(); return; }   /* 没滑够，弹回 */
    const left = dx < 0;
    body.style.transition = 'transform .19s ease, opacity .19s ease';
    body.style.transform = 'translateX('+(left?-125:125)+'%) rotate('+(left?-11:11)+'deg)';
    body.style.opacity = '0';
    setTimeout(()=>{
      annFeSave();
      if(left){ S.annIdx++; } else { S.annIdx = Math.max(0, S.annIdx - 1); }
      S.annReset = 1;
      renderAnnot();
    }, 180);
  };
  body.addEventListener('pointerup', finish);
  body.addEventListener('pointercancel', finish);
}

/* ---------- 预淘汰：2027 清还是留（C 很少 / D 没穿）---------- */
/* 存储挂在 ANNOT[x.i].pre，复用 saveAnnot 的脏键清理，也自动进备份与导出 */
function preOf(x){ const o=ANNOT[x.i]; return (o&&o.pre)||''; }
function predelBase(){ return ITEMS.filter(x=>!isRet(x) && (x.f==='C 很少'||x.f==='D 没穿')); }
function predelStat(){
  const b = predelBase();
  const done = b.filter(x=>preOf(x)).length;
  const clear = b.filter(x=>preOf(x)==='清').length;
  const watch = b.filter(x=>preOf(x)==='观察').length;
  return {n:b.length, done, left:b.length-done, clear, watch};
}
function predelOpen(all){
  const b = predelBase();
  const un = all ? b : b.filter(x=>!preOf(x));
  if(!un.length){
    const st = predelStat();
    openSheet(`<div class="empty">C/D 的 ${st.n} 件都定完去留了<br>清 ${st.clear} 件 · 观察 ${st.watch} 件<br><span style="font-size:11px;color:#8A8A8A">这些标记只存在这台设备上，回传后才会写进飞书</span></div>
      <div class="sh-actions"><button class="btn ghost" data-act="predelall" style="font-size:13px;padding:11px">重新看一遍</button><button class="btn" data-act="close" style="font-size:13px;padding:11px">好</button></div>`);
    return;
  }
  /* 贵的先看：决策价值最高 */
  S.preList = un.slice().sort((a,b)=>(b.p||0)-(a.p||0) || String(a.c).localeCompare(String(b.c)));
  S.preIdx = 0; S.preAll = !!all;
  renderPredel();
}
function renderPredel(){
  const it = S.preList[S.preIdx];
  if(!it){ S.preAll = false; closeSheet(); refreshTab(); toast('去留都定完了'); return; }
  const st = predelStat();
  const cur = preOf(it);
  const i = S.preIdx, tot = S.preList.length;
  const tag = v => cur===v ? (v==='清' ? '#B23A32' : '#B77A20') : null;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 6px">
      <span style="font-size:11px;color:#6D6D6D">${esc(it.c)} · 第 ${i+1} / ${tot} 件${S.preAll?' · 回看模式':''}</span>
      <button style="border:0;background:transparent;color:#8A8A8A;font-size:11.5px" data-act="close">退出</button></div>
    <div class="ann-prog"><i style="width:${Math.round((st.done/(st.n||1))*100)}%"></i></div>
    <div style="font-size:11px;color:#8A8A8A;margin:0 0 10px">已定 ${st.done} / ${st.n} 件　清 ${st.clear} · 观察 ${st.watch}</div>
    ${it.img?`<img class="ann-img" src="${it.img}" alt="${esc(it.c)}">`:`<div class="ann-img ph" style="height:34vh;display:flex;align-items:center;justify-content:center;color:#A0A0A0">${esc(it.c)}</div>`}
    <h2 class="ann-name">${esc(it.n)}</h2>
    <span class="sh-brand">${esc(it.b||'—')} · ${money(it.p)} · ${esc(it.k||'')} · ${esc(it.f||'未标频次')}${it.dt?' · 买于 '+esc(String(it.dt).slice(0,7)):''}</span>
    <div style="height:14px"></div>
    <div class="opt-row"><div class="or-l">2027 怎么处理</div><div class="ops">
      <button class="opt${cur==='清'?' on':''}" data-act="apr" data-v="清" style="font-size:13px;padding:13px 2px"><span>清</span></button>
      <button class="opt${cur==='观察'?' on':''}" data-act="apr" data-v="观察" style="font-size:13px;padding:13px 2px"><span>观察</span></button>
    </div></div>
    <div style="font-size:11px;color:#8A8A8A;margin:6px 2px 12px;line-height:1.6">清＝现在就清掉　观察＝留一年，2027 穿不到 5 次再清<br>点一下自动跳下一件</div>
    <div class="sh-actions"><button class="btn ghost" data-act="prskip" style="font-size:13px;padding:11px">先不定</button><button class="btn ghost" data-act="prclear" style="font-size:13px;padding:11px">清掉标记</button></div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function preSet(it, v){
  ANNOT[it.i] = ANNOT[it.i] || {};
  if(v) ANNOT[it.i].pre = v; else delete ANNOT[it.i].pre;
  saveAnnot();
  S.preIdx++;
  renderPredel();
}

/* ===== 50_look.js · 搭配：围绕一件搭一套 ===== */
/* ---------- 搭配 ---------- */
/* 出彩 / 日常 两个模式（2026-12-27 定稿：一级开关，默认出彩，记住上次选的） */
const LS_RECO = 'wardrobe_reco_mode_v1';
let RECO = lsGet(LS_RECO, 'chu'); if(RECO!=='chu' && RECO!=='daily') RECO='chu';
function recoIsChu(){ return RECO!=='daily'; }
const SCENE_STYLE = {'通勤':['通勤','正式','中性','休闲'],'约会':['法式','文艺','中性'],'居家':['居家','休闲'],'运动':['运动','休闲'],'正式场合':['正式','通勤']};
/* 搭配页也只露气质词：场合词（通勤/休闲/正式/度假/居家/运动）2026-12-24 起不进 App */
let LSTY = ITEM_STY.slice();
const STY_TAGS = {'功能型':['功能型'],'利落正式':['利落正式','知性优雅','休闲通勤'],'时尚酷感':['时尚酷感','休闲通勤','知性优雅'],'休闲通勤':['休闲通勤','文艺复古','时尚酷感'],'文艺复古':['文艺复古','休闲通勤','知性优雅'],'知性优雅':['知性优雅','千金','文艺复古','时尚酷感','利落正式'],'千金':['千金','知性优雅','明媚少女'],'明媚少女':['明媚少女','千金','休闲通勤']};
function curSeason(){ const m=new Date().getMonth()+1; return (m>=11||m<=2)?'冬':(m>=6&&m<=8?'夏':'春秋'); }
function lookSeasons(){ const s=S.lSg||curSeason(); return s==='春秋'?['春','秋']:[s]; }
function lookTags(){
  const t=[]; (S.lSty||[]).forEach(k=>(STY_TAGS[k]||[]).forEach(x=>{ if(!t.includes(x)) t.push(x); }));
  return t.length?t:ITEM_STY.slice();
}
function fitSeason(x){ const w=lookSeasons(); return seFree(x) || (x.sg||[]).some(g=>w.includes(g)); }
function isNew(x){ if(!x.dt) return false; const d=new Date(x.dt); return !isNaN(d) && (Date.now()-d.getTime())/86400000<=95; }
const LAYER = [['外套',['外套']],['上装',['T恤','衬衫','针织','吊带']],['下装',['裤装','裙子']],['配件',['包','配饰']]];
/* 2026-12-26 需求7：搭配池只排除「贴身层」，不再一刀切排除所有"打底"。
   她的原话：「内胆不用出现在排期里，我自己会穿，它出现在那反而多余、会污染数据。」
   边界：只排除 子类=内胆 / 打底裤 / 暖炉 / 保暖内衣 这类贴身层；
   「打底衫/打底长袖」（K050）和 DR017 这种会露出来的内搭必须留在池里，别误伤。 */
const FUNC_RE = /内胆|打底裤|暖炉|保暖内衣|秋裤|瑜伽裤|安全裤|塑身|衬裙/;
function isFunc(it){ if(!it) return false; return FUNC_RE.test((it.sub||'')+' '+(it.n||'')); }
function pool(){ return ITEMS.filter(x=>!isRet(x) && x.img); }
const NEUTRAL = ['黑','白','灰','米','驼','棕','卡其','裸','藏青','咖'];
function compat(x, anchor){
  if(!anchor) return 0;
  let s = 0;
  const ac = String(anchor.cl||''), xc = String(x.cl||'');
  if(ac && xc && (ac.includes(xc) || xc.includes(ac))) s += 3;
  if(NEUTRAL.some(n=>xc.includes(n))) s += 2;
  if(NEUTRAL.some(n=>ac.includes(n)) && !NEUTRAL.some(n=>xc.includes(n))) s += 1;
  return s;
}
/* ---------- 搭配规则库（数据窗口 Base「搭配规则」表 5 条，link 已回填；这里只放编号对，原件在表里） ---------- */
const RULE_PAIRS = [
  {id:'RUL-001', up:'K027', dn:'D031', v:'经常穿', why:'粗针羊毛 × 毛呢格纹，黑短款压 A 字长裙'},
  {id:'RUL-002', up:'T015', dn:'D032', v:'经常穿', why:'一字领黑上衣 × 黑色亮片长裙'},
  {id:'RUL-003', up:'K034', dn:'D031', v:'待补为什么', why:'白高克重针织 × 黑白格纹百褶'},
  {id:'RUL-004', up:'K009', dn:'D027', v:'待补为什么', why:'黑修身圆领针织 × 醋酸羊毛混纺半裙'},
  {id:'RUL-005', up:'O001', dn:'D027', v:'待补为什么', why:'墨绿束腰风衣 × 醋酸羊毛混纺半裙'}
];
function ruleFor(code){ return RULE_PAIRS.filter(r=>r.up===code || r.dn===code); }
function codeOf(x){ return x && x.c ? String(x.c) : ''; }
/* 颜色明度（只用来判断"深浅有没有真的拉开"，不是审美判断） */
const LT = [['黑',12],['藏青',20],['深蓝',20],['深',26],['咖',30],['棕',42],['驼',48],['灰',56],['卡其',62],['紫',34],['红',38],['蓝',46],['绿',40],['黄',80],['粉',78],['裸',82],['米',86],['银',86],['白',95]];
function lightOf(cl){
  const s = String(cl||''); if(!s) return null;
  for(const [k,v] of LT){ if(s.includes(k)) return v; }
  return null;
}
/* 打卡共现：这套里有 ≥2 件同一天一起穿过的记录 */
function coOccur(ids){
  const set = new Set(ids||[]);
  let best = null;
  try{
    allChecks().forEach(c=>{
      const hit = (c.ids||[]).filter(i=>set.has(i));
      if(hit.length < 2) return;
      if(!best || hit.length > best.n || (hit.length===best.n && (c.d||'') > best.d)) best = {n:hit.length, d:c.d||'', codes:hit.map(i=>codeOf(itemById(i))).filter(Boolean)};
    });
  }catch(e){}
  return best;
}
/* 解说只用能说得出依据的话；说不出就不写（需求18 第七节） */
function lookEv(lk){
  const ids = lk.map(p=>p.i), codes = lk.map(p=>codeOf(p)).filter(Boolean);
  const ev = [];
  const r = RULE_PAIRS.find(r=>codes.indexOf(r.up)>=0 && codes.indexOf(r.dn)>=0);
  if(r) ev.push(r.id+' 你验证过：'+r.up+'+'+r.dn+'（'+r.v+'）');
  const co = coOccur(ids);
  /* 规则已经把这个配对说清楚了，同一条共现就不再重复念一遍 */
  if(co && !(r && co.n<=2 && co.codes.length===2 && co.codes.indexOf(r.up)>=0 && co.codes.indexOf(r.dn)>=0)) ev.push('你 '+(co.d||'').slice(5)+' 这么穿过这 '+co.n+' 件'+(co.codes.length?('（'+co.codes.join('+')+'）'):''));
  const clL = lk.map(p=>({cl:String(p.cl||'').trim(), L:lightOf(p.cl)})).filter(o=>o.cl && o.L!=null);
  const cols = [...new Set(lk.map(p=>String(p.cl||'').trim()).filter(Boolean))];
  const neut = cols.filter(c=>isNeut(c)), acc = cols.filter(c=>!isNeut(c));
  if(clL.length>=2 && (Math.max(...clL.map(o=>o.L))-Math.min(...clL.map(o=>o.L)))>=20){
    const lo = clL.reduce((a,b)=>a.L<=b.L?a:b), hi = clL.reduce((a,b)=>a.L>=b.L?a:b);
    ev.push('深浅是拉开的：'+lo.cl+' → '+hi.cl);
  } else if(cols.length>=2 && acc.length===1 && neut.length>=1){
    ev.push('中性色打底，'+acc[0]+' 是唯一一处跳色');
  } else if(cols.length>=2 && !acc.length){
    ev.push(cols.length+' 件全是中性色，色上不抢');
  }
  const mats = [...new Set(lk.map(p=>matOf(p)).filter(Boolean))];
  if(mats.length>=2) ev.push('材质 '+mats.slice(0,2).join(' 配 ')+'，一块软一块挺');
  return ev;
}

function pickOne(cats, tags, exclude, anchor){
  const raw = pool().filter(x=>cats.includes(catOf(x)) && !(exclude&&exclude.has(x.i)) && (!isFunc(x) || (anchor && x.i===anchor.i)));
  /* 季节硬过滤（需求18 第九节）：不匹配当季的直接踢出候选池，不再靠 -4 分兜底 */
  const cands = raw.filter(x=>fitSeason(x));
  if(!cands.length) return null;
  const scored = cands.map(x=>{
    const wv = Number(x.w||0);
    let sc = 0;
    if(recoIsChu()){
      /* 出彩：压箱底的优先（穿得越少越靠前），喜欢是加权，后悔/不喜欢直接压低 */
      sc += (wv===0?8:(wv===1?6:(wv===2?3:0)));
      sc += (wv>=5?-5:0);
      sc += (x.s==='喜欢'?3:0) + (x.s==='不错'?1:0) + (x.s==='后悔'?-4:0) + (x.s==='不喜欢'?-4:0);
    } else {
      /* 日常：常穿 + 喜欢优先，保证出的是她熟的那几件 */
      sc += (x.f==='A 常穿'?5:0) + (x.f==='B 偶尔'?2:0) + (x.f==='C 很少'?-2:0) + (x.f==='D 没穿'?-4:0);
      sc += (x.s==='喜欢'?3:0) + (x.s==='不错'?1:0) + (x.s==='后悔'?-2:0);
    }
    (x.se||[]).forEach(g=>{ if(tags.includes(g)) sc+=2.2; });
    if(S.lFlags&&S.lFlags.layer){ if(['外套','针织','衬衫','吊带','配饰','围巾','帽子'].includes(catOf(x))) sc+=2.2; }
    if(S.lFlags&&S.lFlags.rare){ sc += ((x.w||0)<=1?6:-4); }
    if(S.lFlags&&S.lFlags.newbuy){ sc += (isNew(x)?7:-3); }
    sc += compat(x, anchor);
    return {x, sc};
  }).sort((a,b)=>b.sc-a.sc || ((b.x.w||0)-(a.x.w||0)) || (codeOf(a.x)<codeOf(b.x)?-1:1));
  return scored[0].x;
}
/* 规则命中：给上装找规则里的下装（同季、没被用过） */
function ruleDownFor(up, exclude){
  const r = RULE_PAIRS.find(r=>r.up===codeOf(up));
  if(!r) return null;
  const d = pool().find(x=>codeOf(x)===r.dn && !isRet(x) && fitSeason(x) && !(exclude&&exclude.has(x.i)));
  return d || null;
}

const SLOTCATS = {'外套':['外套'],'上装':['T恤','衬衫','针织','吊带'],'下装':['裤装','裙子'],'配件':['包','配饰']};
function slotOf(k){
  k = TAGS.alias[k] || k;
  if(SLOTCATS['外套'].includes(k)) return '外套';
  if(SLOTCATS['上装'].includes(k)) return '上装';
  if(SLOTCATS['下装'].includes(k)) return '下装';
  return '配件';
}
function buildAround(anchor, exclude){
  const ak = catOf(anchor);
  const slot = slotOf(ak);
  const tags = lookTags().concat(S.anchorTags||[]);
  const parts = [{label:'主角', i:anchor.i, c:anchor.c, n:anchor.n, k:ak, img:anchor.img, cl:anchor.cl}];
  ['外套','上装','下装','配件'].forEach(sl=>{
    if(sl===slot) return;
    if(sl==='下装' && subOf(anchor)==='连衣裙') return;
    if(sl==='下装' && slot==='上装'){
      const rd = ruleDownFor(anchor, exclude);
      if(rd){ parts.push({label:'下装', ...rd, k:catOf(rd)}); return; }
    }
    const x = pickOne(SLOTCATS[sl], tags, exclude, anchor);
    if(x) parts.push({label:sl, ...x, k:catOf(x)});
  });
  return parts;
}
function buildLook(exclude){
  const tags = lookTags();
  const parts = [];
  LAYER.forEach(([label, cats])=>{
    if(label==='下装' && parts.some(p=>p.k==='裙子')) return;
    /* 规则优先：上装已挑中、且有规则命中它的下装，就直接用规则里的那件 */
    if(label==='下装'){
      const up = parts.find(p=>p.label==='上装');
      const rd = up ? ruleDownFor(up, exclude) : null;
      if(rd){ parts.push({label:'下装', ...rd, k:catOf(rd)}); return; }
    }
    let x = pickOne(cats, tags, exclude);
    if(label==='配件'){ const shoes=pool().filter(p=>catOf(p)==='鞋' && !(exclude&&exclude.has(p.i)) && fitSeason(p)); if(!shoes.length) x = pickOne(cats, tags, exclude); }
    if(x) parts.push({label, ...x, k:catOf(x)});
  });
  return parts;
}
function renderLook(){
  const el = document.getElementById('v-look');
  el.innerHTML = `
    <div class="subnav">${[['look','今日搭配'],['insp','灵感本'],['ootd','OOTD'],['lib','穿搭 DIY'],['decide','买不买']].map(([k,n])=>
      `<button class="sb${(S.lsub||'look')===k?' on':''}" data-act="lsub" data-s="${k}"><span>${n}</span></button>`).join('')}</div>
    <div id="lookBody"></div>`;
  const sub = S.lsub||'look';
  if(sub==='insp') renderInsp();
  else if(sub==='ootd') renderOotd();
  else if(sub==='lib') renderDiy();
  else if(sub==='decide') renderDecide();
  else renderToday();
}
function renderToday(){
  const b = document.getElementById('lookBody');
  const a = S.anchor ? itemById(S.anchor) : null;
  const isItem = S.lookMode==='item';
  const sg = S.lSg || curSeason();
  const styTxt = (S.lSty||[]).length ? (S.lSty||[]).join('/') : '没选风格';
  const fl = S.lFlags||{};
  const flTxt = [fl.layer?'要层次':'', fl.rare?'穿得少的':'', fl.newbuy?'最近买的':''].filter(Boolean).join(' ');
  b.innerHTML = `
    <div class="mode">
      <button class="mb${recoIsChu()?' on':''}" data-act="reco" data-s="chu"><i>✦</i>出彩</button>
      <button class="mb${recoIsChu()?'':' on'}" data-act="reco" data-s="daily"><i>◷</i>日常</button>
    </div>
    <p class="mdesc">${recoIsChu()
      ? '先把压箱底的用起来。<br>排序：穿得少 → 标了喜欢；主角从「喜欢但几乎没出场」里挑'
      : '三秒出门。<br>排序：常穿 → 标了喜欢；不出新面孔，保证你熟的那几件'}</p>
    <div class="msave">上次你选的是「${recoIsChu()?'出彩':'日常'}」，进页面就是这个</div>
    <div class="seg plain">
      <button class="segbtn${!isItem?' on':''}" data-act="lmode" data-s="scene">按风格配</button>
      <button class="segbtn${isItem?' on':''}" data-act="lmode" data-s="item">按单品配</button>
    </div>
    ${isItem ? `
      <div class="sec-title" style="margin-top:2px"><span class="t">想穿的是哪件</span><span class="m">围绕它配</span></div>
      ${a ? `<div class="anchor">${pic(a,'')}<div class="an"><b>${esc(a.n)}</b><span>${esc(a.c)} · ${esc(a.k)} · ${esc(a.cl||'—')}</span></div><button class="mini" data-act="anchor">换一件</button></div>`
          : `<button class="btn ghost" data-act="anchor" style="padding:17px;font-size:13.5px">＋ 选一件想穿的</button>`}
      <div style="height:10px"></div>` : ''}
    <details class="lfold"${S.lFoldOpen?' open':''}>
      <summary><span>风格 · 季节 · 偏好</span><span class="dd">${esc(styTxt)} · ${esc(sg)}${flTxt?' · '+esc(flTxt):''}</span></summary>
      <div class="fb">
        <div class="sec-title"><span class="t">今天想要什么</span><span class="m">可多选</span></div>
        <div class="chips wrap" style="padding-top:0">${LSTY.map(k=>`<button class="chip${(S.lSty||[]).includes(k)?' on':''}" data-act="lsty" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
        <div class="sec-title" style="margin-top:14px"><span class="t">什么季节</span><span class="m">默认当月</span></div>
        <div class="chips" style="padding-top:0">${['冬','春秋','夏'].map(k=>`<button class="chip${sg===k?' on':''}" data-act="lsg" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
        <div class="sec-title" style="margin-top:14px"><span class="t">今天去哪 / 一句话</span><span class="m">可不填</span></div>
        <input id="lkEv" class="inspScIn" placeholder="比如 去迪士尼、想拍照、见客户（现在只当备注，不参与计算）" value="${esc(S.lEv||'')}">
        <div class="h" style="margin-top:4px">这句话目前只留备注，不参与推荐。要让它真起作用，下一版接成场景按钮。</div>
        <div class="sec-title" style="margin-top:14px"><span class="t">额外偏好</span><span class="m">可开可关</span></div>
        <div class="chips" style="padding-top:0">
          <button class="chip${S.lFlags&&S.lFlags.layer?' on':''}" data-act="lflag" data-k="layer"><span>要层次</span></button>
          <button class="chip${S.lFlags&&S.lFlags.rare?' on':''}" data-act="lflag" data-k="rare"><span>穿得少的</span></button>
          <button class="chip${S.lFlags&&S.lFlags.newbuy?' on':''}" data-act="lflag" data-k="newbuy"><span>最近买的</span></button>
        </div>
        <div style="height:6px"></div>
      </div>
    </details>
    <div style="height:12px"></div>
    <button class="btn" data-act="gen">${isItem?(a?'围绕它配三套':'先选一件单品'):'给我配三套'}</button>
    <div id="looks" style="margin-top:16px">${S.looks?renderLooks():`<div class="empty">${isItem?(a?'挑好风格和季节，点上面按钮<br>会围绕这件把上下装和配件补齐':'先挑一件想穿的主角，<br>再点上面按钮补齐其它'):'先选风格和季节，<br>点上面按钮会出三套可替换的组合'}</div>`}</div>
    <div style="height:10px"></div>`;
  const ev = document.getElementById('lkEv');
  if(ev) ev.addEventListener('input', e=>{ S.lEv = e.target.value; });
  const df = b.querySelector('.lfold');
  if(df) df.addEventListener('toggle', ()=>{ S.lFoldOpen = df.open; });
}
/* ===== 51_ootd.js · OOTD 精选 ===== */
/* ---------- OOTD（我的精品穿搭） ---------- */
function ootdList(){
  const all = allChecks();
  return all.map((c,i)=>({c,i})).filter(o=>isStar(o.c));
}
function renderOotd(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const list = ootdList();
  b.innerHTML = `
    <div class="insp-top"><div><span class="t">OOTD</span><span class="m">${list.length} 套</span></div>
      <button class="insp-add" data-act="gotocal">去打卡本挑</button></div>
    ${list.length ? `<div class="inspgrid">${list.map((o,n)=>{
      const c=o.c;
      return `<button class="icard ocard" data-act="ootdopen" data-n="${n}">
        ${c.ph?phImg(c.ph, ''):`<div class="noimg">这套没留照片</div>`}
        ${(c.ids||[]).length?`<span class="cnt">配 ${c.ids.length} 件</span>`:''}
        <div class="cap"><p>${esc(c.fe||((c.ids||[]).map(r=>{const it=itemById(r);return it?it.c:'';}).filter(Boolean).slice(0,4).join(' · ')||'这套没写感受'))}</p><span class="k">${esc(c.d||'')}${c.sc?' · '+esc(c.sc):''}</span></div>
      </button>`;}).join('')}</div>`
    : `<div class="empty">还没有 OOTD。<br>先照常在日历里记录一天，<br>再在当天卡片上点一下 ☆ ，这套就收进这里。</div>`}`;
}
function openOotdDetail(n){
  const list = ootdList(); const o = list[n]; if(!o) return;
  const c = o.c;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    ${c.ph?phImg(c.ph, 'ish'):''}
    <div class="ishmeta"><span>${esc(c.d||'')}${c.sc?' · '+esc(c.sc):''}</span><span>OOTD</span></div>
    <div class="ishtext">${esc(c.fe||'（这套只留了照片，没写心得）')}</div>
    ${(c.ids||[]).length?`<div class="sec-title"><span class="t">这套里的单品</span><span class="m">${c.ids.length} 件</span></div>
      <div class="ishitems">${c.ids.map(r=>{const it=itemById(r);return it?`<div class="ishrow" data-act="item" data-r="${r}">${it.img?`<img src="${it.img}" alt="">`:`<div class="ph"></div>`}<div class="tx"><b>${esc(it.n)}</b><span>${esc(it.c)} · ${esc(it.b||'品牌未记')}</span></div></div>`:'';}).join('')}</div>`:''}
    <div style="display:flex;gap:9px;margin-top:16px">
      <button class="btn ghost" data-act="ootddel" data-n="${n}" style="flex:1;color:#8C8C8C">从 OOTD 移出</button>
    </div>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

/* ===== 52_insp.js · 灵感本 ===== */
/* ---------- 灵感本 ---------- */
const LS_INSP = 'wardrobe_insp_v1';
const LS_INSP_SEED = 'wardrobe_insp_seed_v2';
const SEED_INSP = [];

const SEED_INSP3 = [];

const SEED_INSP4 = [];
const SEED_INSP5 = [];

const SEED_INSP6 = [];

let INSP = lsGet(LS_INSP, []);
const LS_INSP_OV = 'wardrobe_insp_ov_v1';
function inspSeedKey(x){ return (x.dt||'')+'|'+String(x.t||'').slice(0,24); }
/* 种子只在内存里参与渲染，localStorage 只留用户自己加的。
   以前每次启动都把三十多条内联大图整包写回 5MB 的本地存储，写满后新条目悄悄丢掉。 */
const LS_INSP_DEL = 'wardrobe_insp_seed_del_v1';
let INSDEL = lsGet(LS_INSP_DEL, []);
function inspMarkDel(x){
  if(!x || !x._seed) return;
  const k = x._sid || inspSeedKey(x);
  if(INSDEL.indexOf(k) < 0){ INSDEL.push(k); lsSet(LS_INSP_DEL, INSDEL); }
}
function saveInspStore(){
  const ov = {};
  INSP.forEach(x=>{ if(x._seed){
    const key = x._sid || inspSeedKey(x);
    const o = {sg:x.sg, sty:x.sty, sty2:x.sty2, sc:x.sc, t:x.t, ids:x.ids, ar:x.ar};
    const ps = (x.phs && x.phs.length) ? x.phs : (x.ph ? [x.ph] : []);
    if(ps.length > 1) o.phs = ps;          /* 只在合并过多张图时才存，避免覆盖层被图撑爆 */
    ov[key] = o;
  }});
  const ok1 = lsSet(LS_INSP_OV, ov);
  const ok2 = lsSet(LS_INSP, INSP.filter(x=>!x._seed));
  if(!ok1 || !ok2){
    alert('手机本地空间满了，这次改动没能存下来。\n先在灵感里删掉几条不用的（图很占地方），再操作一次。');
  }
  return ok1 && ok2;
}

/* ===== v77 灵感库＝样本库（以用为存） =====
   用途六选一 → 没有用途的算「待整理」，不进样本库；专题是多选归属，一条可进多个。*/
const INSP_USE = ['配色参考','廓形参考','材质参考','搭配组合','场景氛围','单品参考'];
const INSP_USE_DESC = {配色参考:'抄颜色阶',廓形参考:'抄形状和比例',材质参考:'抄料子和厚薄',搭配组合:'能直接照着穿',场景氛围:'记那个劲儿',单品参考:'记单件'};
const LS_INSP_USE = 'wardrobe_insp_use_v1';     /* {seedKey: 用途} 或条目的 x.use */
const LS_INSP_TOPIC = 'wardrobe_insp_topic_v1'; /* {seedKey: [专题id]} */
const LS_TOPICS = 'wardrobe_topics_v1';         /* [{id,name,desc}] */
const LS_INSP_GRPO = 'wardrobe_insp_grpo_v1';   /* 分组显示顺序 */
let IUSE = lsGet(LS_INSP_USE, {});
let ITOPIC = lsGet(LS_INSP_TOPIC, {});
let TOPICS = lsGet(LS_TOPICS, []);
let INSP_GRPO = lsGet(LS_INSP_GRPO, []);

function iKey(x){ return (x && x._seed) ? (x._sid || inspSeedKey(x)) : ''; }
function inspUseOf(x){ if(!x) return ''; if(!x._seed) return x.use||''; return IUSE[iKey(x)] || x.use || ''; }
function inspSetUse(x,u){
  if(!x) return;
  if(u && INSP_USE.indexOf(u)<0) u='';
  if(x._seed){ const k=iKey(x); if(u) IUSE[k]=u; else delete IUSE[k]; lsSet(LS_INSP_USE, IUSE); }
  else { x.use = u||''; saveInspStore(); }
}
function inspTidsOf(x){ if(!x) return []; if(!x._seed) return (x.tids||[]).slice(); const k=iKey(x); return (ITOPIC[k]||x.tids||[]).slice(); }
function inspToggleTid(x, tid){
  if(!x) return false;
  let cur = inspTidsOf(x);
  cur = cur.indexOf(tid)>=0 ? cur.filter(t=>t!==tid) : cur.concat([tid]);
  if(x._seed){ const k=iKey(x); if(cur.length) ITOPIC[k]=cur; else delete ITOPIC[k]; lsSet(LS_INSP_TOPIC, ITOPIC); }
  else { x.tids = cur; saveInspStore(); }
  return true;
}
function inspStatusOf(x){ if(!x) return 'pending'; if(x.ar) return 'arch'; return inspUseOf(x) ? 'lib' : 'pending'; }
function topicById(id){ return TOPICS.filter(t=>t.id===id)[0] || null; }
function topicNew(name, desc){
  name = String(name||'').trim(); if(!name) return null;
  if(TOPICS.some(t=>t.name===name)) return topicById(TOPICS.filter(t=>t.name===name)[0].id);
  const t = {id:'t'+Date.now().toString(36), name:name, desc:String(desc||'').trim()};
  TOPICS.push(t); lsSet(LS_TOPICS, TOPICS); return t;
}
function inspGrpOrder(){
  const used = INSP_USE.filter(u=>INSP.some(x=>!x.ar && inspUseOf(x)===u));
  const o = INSP_GRPO.filter(u=>used.indexOf(u)>=0).concat(used.filter(u=>INSP_GRPO.indexOf(u)<0));
  return o;
}
function inspCropImg(src){ return `<img src="${src}" alt="" onload="inspFit(this)">`; }
function inspFit(el){ try{ const w=el.naturalWidth, h=el.naturalHeight; if(w && h && h/w>1.5){ el.classList.add('cc'); if(el.parentElement) el.parentElement.classList.add('cc'); } }catch(e){} }

/* 拖动排序：长按 0.42 秒分组卡才浮起；轻滑＝滚页面，不抢滚 */
function bindInspGrpDrag(){
  const cards = Array.from(document.querySelectorAll('#lookBody .igrp[data-u]'));
  if(!cards.length) return;
  let dragEl=null, ghost=null, startY=0, curY=0, active=false, pid=null, moved=0, timer=null;
  const killTimer = ()=>{ if(timer){ clearTimeout(timer); timer=null; } };
  const clear = ()=>{
    killTimer();
    if(dragEl){ dragEl.classList.remove('dg'); dragEl.style.transform=''; dragEl.style.touchAction=''; }
    if(ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
    document.querySelectorAll('#lookBody .igrp').forEach(c=>c.classList.remove('gh'));
    dragEl=null; ghost=null; active=false; pid=null; moved=0;
  };
  const enterDrag = ()=>{
    if(!dragEl || active) return;
    const card = dragEl;
    active = true;
    try{ if(card.setPointerCapture && pid!=null) card.setPointerCapture(pid); }catch(err){}
    card.style.touchAction = 'none';
    ghost = card.cloneNode(true); ghost.classList.add('gh');
    ghost.style.height = card.offsetHeight+'px';
    card.parentNode.insertBefore(ghost, card.nextSibling);
    card.classList.add('dg');
    card.style.transform = 'translateY(0px) scale(1.02)';
  };
  cards.forEach(card=>{
    card.addEventListener('pointerdown', e=>{
      if(e.target.closest('button')) return;
      if(dragEl) return;
      dragEl=card; pid=e.pointerId; startY=e.clientY; curY=e.clientY; moved=0; active=false;
      killTimer();
      timer = setTimeout(enterDrag, 420);
    }, {passive:true});
    card.addEventListener('pointermove', e=>{
      if(dragEl!==card) return;
      curY = e.clientY;
      moved = Math.max(moved, Math.abs(curY-startY));
      if(!active){
        /* 还没长按到位就滑动 → 当成滚页面，放弃这次拖动 */
        if(moved > 9){ killTimer(); dragEl=null; pid=null; }
        return;
      }
      e.preventDefault();
      const dy = curY-startY;
      card.style.transform = `translateY(${dy}px) scale(1.02)`;
      const others = Array.from(document.querySelectorAll('#lookBody .igrp[data-u]')).filter(c=>c!==card && c!==ghost);
      others.forEach(o=>{
        const r=o.getBoundingClientRect();
        const mid=r.top + r.height/2;
        o.classList.toggle('gh', curY>r.top && curY<r.bottom && curY<mid);
      });
    }, {passive:false});
    const end = ()=>{
      if(dragEl!==card) return;
      if(active){
        const others = inspGrpOrder().filter(u=>u!==card.dataset.u);
        let idx = others.length;
        for(let i=0;i<others.length;i++){
          const c=document.querySelector('#lookBody .igrp[data-u="'+others[i]+'"]');
          if(!c) continue;
          const r=c.getBoundingClientRect();
          if(curY < r.top + r.height/2){ idx=i; break; }
        }
        others.splice(idx,0,card.dataset.u);
        INSP_GRPO = others; lsSet(LS_INSP_GRPO, INSP_GRPO);
        clear(); renderInsp();
      } else {
        clear();
      }
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', ()=>{ const was = active; clear(); if(was) renderInsp(); });
    card.addEventListener('pointerleave', ()=>{ if(!active) clear(); });
  });
}

/* ===== 53_insp_tags.js · 灵感标签：季节 / 主风格 / 副风格 ===== */
/* ---------- 灵感标签：季节 / 主风格 / 副风格 ---------- */
const ISG = ['冬','春秋','夏'];
let ISTY = TAGS.styles.slice();
const SEED_TAGS = {};
[SEED_INSP, SEED_INSP3, SEED_INSP4].forEach(arr=>arr.forEach(x=>{
  const m = SEED_TAGS[(x.ph||'').split('/').pop()];
  if(m){ x.sg = m[0]; x.sty = m[1]; x.sty2 = m[2]; }
}));
INSP.forEach(x=>{
  if(!x.sg && !x.sty){
    const m = SEED_TAGS[(x.ph||'').split('/').pop()];
    if(m){ x.sg = m[0].slice(); x.sty = m[1]; x.sty2 = m[2]; }
  }
});
/* 注意：此处不能 saveInspStore()。这时 INSP 里还没有 seed，
   保存会把「只含 seed 的覆盖层 OV」清空，标签/归档标记随之丢失。 */

const SEED_PACKS = [['v2',SEED_INSP],['v3',SEED_INSP3],['v4',SEED_INSP4],['v5',SEED_INSP5],['v6',SEED_INSP6]];
SEED_PACKS.forEach(([v,arr])=>{ arr.forEach((x,i)=>{ x._seed = 1; x._sid = v+':'+i; }); INSP = arr.concat(INSP); });
INSP = INSP.filter(x=>!(x._seed && INSDEL.indexOf(x._sid) >= 0));
(()=>{ const OV = lsGet(LS_INSP_OV, {}); INSP.forEach(x=>{ if(x._seed){ const o = OV[x._sid] || OV[inspSeedKey(x)]; if(o) Object.assign(x, o); } }); })();
/* 图片修复：老数据里存的是外链（早就 403 了），用种子的内嵌图按 token / 文案补回来 */
const TOKPH = {};      // 原链接末段 -> 内嵌图
const TXTPH = {};      // dt|文案前24字 -> 内嵌图
SEED_PACKS.forEach(([v,arr])=>arr.forEach(x=>{
  if(!x.ph) return;
  if(x._tk) TOKPH[x._tk] = x.ph;
  const sk = inspSeedKey(x); if(sk !== '|') TXTPH[sk] = x.ph;
}));
function picFix(u){
  if(!u || typeof u !== 'string') return '';
  if(/^data:image\//.test(u)) return u;
  const t = String(u).split('?')[0].replace(/\/+$/,'').split('/').pop();
  return TOKPH[t] || '';
}
INSP.forEach(x=>{
  if(x.ph) x.ph = picFix(x.ph);
  if(Array.isArray(x.phs)) x.phs = x.phs.map(picFix).filter(Boolean);
  if(!x.ph && !(x.phs||[]).length){ const p = TXTPH[inspSeedKey(x)]; if(p){ x.ph = p; x.phs = [p]; } }
  if(!x.ph && x.phs && x.phs.length) x.ph = x.phs[0];
});
/* 去重：同一张图（ph 末段）只留一条，防止历史重复插入 */
(()=>{
  const seen = new Set(); const out = [];
  INSP.forEach(x=>{
    const sk = inspSeedKey(x);
    const k = sk !== '|' ? sk : (x.ph ? x.ph.slice(-24) : 'x'+out.length);
    if(seen.has(k)) return; seen.add(k); out.push(x);
  });
  INSP = out;
  saveInspStore();
  lsSet(LS_INSP_SEED, SEED_PACKS[SEED_PACKS.length-1][0]);
})();
/* 坏图清洗：ph/phs 不是合法图片串（被截断、写了一半、外链失效留下的脏值）一律置空，走占位 */
INSP.forEach(x=>{
  const ok = u => typeof u === 'string' && u.length > 200 && /^(data:image\/|https?:)/.test(u);
  if(x.ph && !ok(x.ph)) x.ph = '';
  if(Array.isArray(x.phs)) x.phs = x.phs.filter(ok);
  if(!x.ph && x.phs && x.phs.length) x.ph = x.phs[0];
});
/* 一条灵感可以挂多张图（中景/特写/全身），phs 是图组，ph 只是封面 */
function inspToken(u){ return u ? (u.split('?')[0].split('/').pop()) : ''; }
function inspPhs(x){ const a=(x && x.phs && x.phs.length) ? x.phs.slice() : ((x && x.ph) ? [x.ph] : []); return a.filter(u=>u&&String(u).trim()&&!/^(undefined|null)$/.test(String(u).trim())); }
INSP.forEach(x=>{
  if(x.ph && !(x.phs && x.phs.length)) x.phs = [x.ph];
  if(!x.ph && x.phs && x.phs.length) x.ph = x.phs[0];
});
/* 一次性把已知的「同套不同角度」并成一组 */
(()=>{
  if(lsGet('wardrobe_insp_merge_v1','')==='1') return;
  [['aBajQQ4Zyd',['6VUZIiHBvA']]].forEach(([keep,extra])=>{
    extra.forEach(t=>{
      const ki = INSP.findIndex(x=>inspToken(x.ph)===keep);
      const ei = INSP.findIndex(x=>inspToken(x.ph)===t);
      if(ki<0 || ei<0 || ei===ki) return;
      const dst=INSP[ki], src=INSP[ei];
      dst.phs = inspPhs(dst).concat(inspPhs(src));
      if(src.t && src.t!==dst.t) dst.t = dst.t + '\n\n' + src.t;
      dst.ids = Array.from(new Set((dst.ids||[]).concat(src.ids||[])));
      INSP.splice(ei,1);
    });
  });
  saveInspStore();
  lsSet('wardrobe_insp_merge_v1','1');
})();
function inspCard(x,i,pending){
  const ps = inspPhs(x);
  const cap = `<div class="cap"><p>${esc(x.t||'（只有一套搭配，没写字）')}</p><span class="k">${esc(x.dt||'')}${x.sty?' · '+esc(x.sty):''}${(x.sg||[]).length?' · '+esc((x.sg||[]).join('/')):''}</span></div>`;
  const u = inspUseOf(x);
  const urow = pending
    ? `<div class="iuserow"><button class="iub gh" data-act="iusew" data-i="${i}" data-u="配色参考">配色</button><button class="iub gh" data-act="iusew" data-i="${i}" data-u="搭配组合">搭配</button><button class="iub gh" data-act="iusesheet" data-i="${i}">其他</button></div>`
    : `<div class="iuserow"><span class="iutag">${esc(u)}</span><button class="iub gh" data-act="iusesheet" data-i="${i}">改</button></div>`;
  return `<div class="icard">
      <button class="ipic" data-act="inspopen" data-i="${i}">
        ${ps.length?inspCropImg(ps[0]):`<div class="noimg">${esc((x.t||'一条灵感').slice(0,16))}</div>`}
        ${ps.length>1?`<span class="cnt n2">${ps.length} 张</span>`:''}
        ${pending?`<span class="qbd">待整理</span>`:``}
        ${(x.ids||[]).length?`<span class="cnt">配 ${x.ids.length} 件</span>`:''}
      </button>${cap}${urow}</div>`;
}
function inspGrpHTML(u){
  const items = INSP.map((x,i)=>({x,i})).filter(o=>!o.x.ar && inspUseOf(o.x)===u);
  const rest = Math.max(0, items.length-3);
  const show = items.slice(0, rest>0 ? 2 : items.length);
  let cells = show.map(o=>`<div class="gt">${inspCropImg(inspPhs(o.x)[0]||'')}</div>`).join('');
  if(rest>0) cells += `<div class="gt more">＋${items.length-show.length}</div>`;
  for(let k=Math.min(3,show.length+(rest>0?1:0)); k<3; k++) cells += '<div class="gt em"></div>';
  return `<div class="igrp" data-u="${esc(u)}">
      <div class="grip"></div>
      <div class="gh"><b>${esc(u)}</b><i>${items.length} 条</i></div>
      <div class="gs">${esc(INSP_USE_DESC[u]||'')}</div>
      <div class="gtrow">${cells}</div>
      <button class="igopen" data-act="igropen" data-u="${esc(u)}">看全部 ${items.length} 条</button>
    </div>`;
}
function inspTopicCard(t){
  const items = INSP.map((x,i)=>({x,i})).filter(o=>inspTidsOf(o.x).indexOf(t.id)>=0);
  const th = items.slice(0,3).map(o=>`<div class="gt">${inspCropImg(inspPhs(o.x)[0]||'')}</div>`).join('');
  const more = items.length>3?`<div class="gt more">＋${items.length-3}</div>`:'';
  return `<div class="itp">
      <button class="tp" data-act="itopen" data-id="${t.id}"><div class="gtrow">${th}${more||'<div class="gt em"></div>'}</div></button>
      <div class="nm"><b>${esc(t.name)}</b><i>${items.length} 条</i></div>
    </div>`;
}
function renderInsp(){
  const b = document.getElementById('lookBody'); if(!b) return;
  if(!S.iTab) S.iTab = 'pending';
  const all = INSP.map((x,i)=>({x,i}));
  const flt = o => {
    const x=o.x;
    if(x.ar) return false;
    if(S.iSg!=='全部' && !(x.sg||[]).includes(S.iSg)) return false;
    if(S.iSty!=='全部' && x.sty!==S.iSty && x.sty2!==S.iSty) return false;
    if(S.iLink && !(x.ids||[]).length) return false;
    return true;
  };
  const pendN = all.filter(o=>inspStatusOf(o.x)==='pending').length;
  const libN  = all.filter(o=>inspStatusOf(o.x)==='lib').length;
  const arch  = all.filter(o=>o.x.ar);
  const nFil = (S.iSg!=='全部'?1:0)+(S.iSty!=='全部'?1:0)+(S.iLink?1:0);
  const head = `<div class="insp-top"><div><span class="t">灵感本</span><span class="m">${INSP.length} 条</span></div>
      <div style="display:flex;gap:7px;align-items:center">
        <button class="inspf${nFil?' on':''}" data-act="ifopen">筛选${nFil?' '+nFil:''}</button>
        <button class="inspf" data-act="tagsopen">标签</button>
        <button class="insp-add" data-act="inspadd">＋ 记一条</button>
      </div></div>
    <div class="itabs">
      ${[['pending','待整理',pendN],['lib','样本库',libN],['topic','专题',TOPICS.length]].map(([k,n,c])=>
        `<button class="itab${S.iTab===k?' on':''}" data-act="itab" data-t="${k}"><b>${c}</b><span>${n}</span></button>`).join('')}
    </div>`;

  if(S.iTab==='topic'){
    if(S.iTopic){
      const t = topicById(S.iTopic);
      if(t){
        const items = all.filter(o=>inspTidsOf(o.x).indexOf(t.id)>=0);
        b.innerHTML = `${head}<div class="thd"><button class="mini" data-act="itback">← 专题</button><span class="tn">${esc(t.name)}</span><span class="tc">${items.length} 条</span></div>
          ${items.length?`<div class="inspgrid">${items.map(o=>inspCard(o.x,o.i,false)).join('')}</div>`
            :`<div class="empty">这个专题还空着。<br>在一条灵感的详情里点「放进专题」，就能把它收进来。</div>`}`;
        return;
      }
      S.iTopic = null;
    }
    b.innerHTML = `${head}<div class="tpbar"><span>${TOPICS.length} 个专题 · 可多选归属</span><button class="insp-add" data-act="itnew">＋ 新建专题</button></div>
      ${TOPICS.length?TOPICS.map(inspTopicCard).join(''):`<div class="empty">还没有专题。<br>专题是你自己命名的文件夹，比如「通勤三件」「秋冬廓形」。</div>`}`;
    return;
  }

  if(S.iTab==='lib'){
    const order = inspGrpOrder();
    if(S.iGrp && order.indexOf(S.iGrp)<0) S.iGrp = null;
    if(S.iGrp){
      const items = all.filter(o=>!o.x.ar && inspUseOf(o.x)===S.iGrp);
      b.innerHTML = `${head}<div class="thd"><button class="mini" data-act="igrback">← 样本库</button><span class="tn">${esc(S.iGrp)}</span><span class="tc">${items.length} 条</span></div>
        <div class="tphint">${esc(INSP_USE_DESC[S.iGrp]||'')}</div>
        <div class="inspgrid">${items.map(o=>inspCard(o.x,o.i,false)).join('')}</div>`;
      return;
    }
    b.innerHTML = `${head}<div class="tphint">按用途分堆 · 按住分组卡上下拖，顺序随你</div>
      ${order.length?order.map(inspGrpHTML).join(''):`<div class="empty">样本库还是空的。<br>先去「待整理」，给每条定一个用途。</div>`}
      ${arch.length?`<details class="dgroup" style="margin-top:12px"><summary><span>已归档 ${arch.length} 条</span><span class="dd">移回就在详情里</span></summary><div class="inspgrid arch">${arch.map(o=>inspCard(o.x,o.i,false)).join('')}</div></details>`:''}`;
    bindInspGrpDrag();
    return;
  }

  const list = all.filter(o=>!o.x.ar && !inspUseOf(o.x) && flt(o));
  b.innerHTML = `${head}
    ${pendN?`<div class="tphint">${fcmt()}点图上三个小按钮就归位，点图看详情</div>`:''}
    ${list.length?`<div class="inspgrid">${list.map(o=>inspCard(o.x,o.i,true)).join('')}</div>`
      :`<div class="empty">${pendN?'这个筛选下没有待整理的。<br>换个条件，或者去「样本库」看看。':'全部整理完了。<br>36 条都定过用途，样本库里按用途分好了。'}</div>`}
    ${arch.length?`<details class="dgroup" style="margin-top:12px"><summary><span>已归档 ${arch.length} 条</span><span class="dd">买过的 / 不感兴趣了</span></summary><div class="inspgrid arch">${arch.map(o=>inspCard(o.x,o.i,false)).join('')}</div></details>`:''}`;
}
function fcmt(){
  const n = INSP.filter(x=>!x.ar && !inspUseOf(x)).length;
  return n ? `还有 ${n} 条没定用途。` : '';
}

/* 风格选项：只列灵感本里真正打过的标（含她自定义的词），按出现次数排序 */
function inspStyOpts(){
  const cnt = {};
  INSP.forEach(x=>{ [x.sty, x.sty2].forEach(v=>{ if(v) cnt[v] = (cnt[v]||0)+1; }); });
  return Object.keys(cnt).sort((a,b)=> (cnt[b]-cnt[a]) || a.localeCompare(b));
}
function inspFilCount(){
  return (S.iSg!=='全部'?1:0) + (S.iSty!=='全部'?1:0) + (S.iLink?1:0);
}
function openInspFilter(){
  S.iFilOpen = true;
  const stys = inspStyOpts();
  openSheet(`
    <div class="sh-h">筛选灵感本</div>
    <p class="msave" style="margin:0 0 12px">风格这一排是你自己给灵感打过的标，没打过的不会出现。</p>
    <div class="ifl2">季节</div>
    <div class="chips wrap">${['全部'].concat(ISG).map(k=>
      `<button class="chip${S.iSg===k?' on':''}" data-act="ifilter" data-t="sg" data-v="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="ifl2">风格</div>
    <div class="chips wrap">${['全部'].concat(stys).map(k=>
      `<button class="chip${S.iSty===k?' on':''}" data-act="ifilter" data-t="sty" data-v="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="ifl2">能搭吗</div>
    <div class="chips wrap"><button class="chip${S.iLink?' on':''}" data-act="ifilter" data-t="link" data-v="${S.iLink?0:1}"><span>只看衣柜能搭的</span></button></div>
    <div class="dyft"><button class="btn ghost" data-act="ifclear">清空</button><button class="btn" data-act="ifclose">收起</button></div>`);
}

/* ===== 54_insp_match.js · 灵感→衣柜：从文字读品类/颜色/材质并对上单品 ===== */
/* ---------- 灵感 → 衣柜：从文字里读出品类/颜色/材质，找最接近的单品 ---------- */
const CMAP = [
  ['藏青',['藏青']],['深蓝',['蓝']],['宝蓝',['蓝']],['雾霾蓝',['蓝']],['牛仔蓝',['蓝']],['蓝',['蓝']],
  ['米白',['米']],['奶白',['米','白']],['燕麦',['米']],['米色',['米']],['杏',['米','卡其']],['米',['米']],
  ['纯白',['白']],['白',['白']],
  ['卡其',['卡其']],['驼',['卡其','棕']],['焦糖',['棕']],['咖啡',['棕']],['咖',['棕']],['巧克力',['棕']],['棕',['棕']],
  ['黑',['黑']],['浅灰',['灰']],['深灰',['灰']],['灰',['灰']],
  ['裸粉',['粉']],['雾粉',['粉']],['粉',['粉']],['酒红',['红']],['红',['红']],
  ['墨绿',['绿']],['橄榄',['绿']],['绿',['绿']],['柠檬',['黄']],['黄',['黄']],['紫',['紫']]
];
const MMATS = ['油蜡皮','油蜡','羊皮','麂皮','皮革','皮质','真丝','丝绸','蕾丝','雪纺','灯芯绒','粗花呢','毛呢','羊毛','羊绒','羽绒','毛领','皮草','羊羔毛','摇粒绒','珊瑚绒','针织','牛仔','棉','麻','化纤','混纺','纱','缎','绒','皮'];
const DETAILS = ['百褶','褶','开叉','系带','腰带','收腰','短款','长款','高腰','A字','直筒','阔腿','铅笔','包臀','鱼尾','伞裙','泡泡袖','荷叶','立领','翻领','九分','喇叭','不规则','镂空','刺绣','亮片','拼接','不对称','格纹','条纹'];
function inspText(x){ return (((x&&x.t)||'')+' '+((x&&x.sc)||'')).replace(/\s+/g,' ').trim(); }
function cnGrams(str){
  const out = new Set();
  const segs = String(str||'').replace(/[^\u4e00-\u9fa50-9A-Za-z]+/g,' ').split(/\s+/);
  segs.forEach(ch=>{
    for(let i=0;i<ch.length-1;i++){
      const g = ch.substr(i,2);
      if(/^[\u4e00-\u9fa5]{2}$/.test(g) && '的了和与把就这那些么'.indexOf(g[0])<0) out.add(g);
    }
  });
  return out;
}
function inspFingerprint(x){
  const t = inspText(x);
  const cats = [];
  const add = c => { if(cats.indexOf(c)<0) cats.push(c); };
  if(/开衫|针织|毛衣|毛衫|套头/.test(t)) add('针织');
  if(/衬衫/.test(t)) add('衬衫');
  if(/吊带/.test(t)) add('吊带');
  if(/T恤|短袖/.test(t)) add('T恤');
  if(/大衣|风衣|外套|夹克|西装|羽绒|皮衣|马甲|背心/.test(t)) add('外套');
  if(/裙/.test(t)) add('裙子');
  if(/裤|阔腿|直筒|牛仔|灯笼/.test(t)) add('裤装');
  if(/靴|鞋|乐福|球鞋|凉鞋/.test(t)) add('鞋');
  if(/包/.test(t)) add('包');
  if(/围巾|帽子|腰带|项链|耳|胸针|手套|皮草/.test(t)) add('配饰');
  const colors = [];
  CMAP.forEach(([w,cs])=>{ if(t.indexOf(w)>=0) cs.forEach(c=>{ if(colors.indexOf(c)<0) colors.push(c); }); });
  const mats = MMATS.filter(m=>t.indexOf(m)>=0);
  const dets = DETAILS.filter(d=>t.indexOf(d)>=0);
  return {cats, colors, mats, dets, text:t, grams:cnGrams(t)};
}
const MGROUPS = [['外套',['外套']],['上装',['针织','衬衫','T恤','吊带']],['下装',['裤装','裙子']],['鞋',['鞋']],['包',['包']],['配饰',['配饰']]];
function inspPhrases(x){
  const t = inspText(x);
  return t.split(/[，,；;。、\n]|和/g)
    .map(p=>p.trim())
    .filter(Boolean)
    .map(p=>{
      const f = inspFingerprint({t:p});
      const sub = [];
      if(/裙/.test(p)) sub.push('裙子');
      else if(/裤|阔腿|直筒|牛仔|灯笼/.test(p)) sub.push('裤装');
      return {text:p, cats:f.cats, colors:f.colors, mats:f.mats, sub:sub};
    })
    .filter(o=>o.cats.length);
}
/* 单品侧的比对文本：商品名 + 材质 + 颜色 */
function itemBlob(it){
  const m = Array.isArray(it.m) ? it.m : (it.m ? [String(it.m)] : []);
  return [(it.n||''), m.join(' '), (it.cl||'')].join(' ');
}
function inspMatch(x){
  const fp = inspFingerprint(x);
  const raw = fp.text;
  const live = ITEMS.filter(it=>!isRet(it));
  const rows = live.map(it=>{
    const blob = itemBlob(it);
    const m = Array.isArray(it.m) ? it.m : (it.m ? [String(it.m)] : []);
    let sc = 3; const why = [];
    // 颜色
    if(fp.colors.indexOf(it.cl)>=0){ sc += 3; why.push(it.cl+'色'); }
    // 材质：灵感里的材质词能在单品名/材质字段找到
    const mh = [];
    fp.mats.forEach(w=>{
      if(blob.indexOf(w)>=0) mh.push(w);
      else if(w.length>=3 && blob.indexOf(w.slice(0,2))>=0) mh.push(w);
      else if(m.some(v=>v && (v.indexOf(w)>=0 || w.indexOf(v)>=0))) mh.push(w);
    });
    if(mh.length){ sc += (mh[0].length>=2?2:1) + Math.min(mh.length-1,2)*0.8; why.push(mh[0]); }
    // 版型/细节
    const dh = fp.dets.filter(w=>blob.indexOf(w)>=0);
    if(dh.length){ sc += 2 + Math.min(dh.length-1,2)*0.8; why.push(dh[0]); }
    // 与商品名的二字词重叠（最能补“油蜡皮”“百褶”这类）
    const g2 = cnGrams(blob);
    let hit = 0; const gh = [];
    fp.grams.forEach(g=>{ if(g2.has(g)){ hit++; if(gh.length<3) gh.push(g); } });
    if(hit){ sc += Math.min(hit,4)*1.3;
      gh.forEach(g=>{
        if(why.length>=3) return;
        if(why.indexOf(g)>=0) return;
        if(g.indexOf('色')>=0) return;
        if(fp.colors.some(c=>g.indexOf(c)>=0)) return;
        why.push(g);
      }); }
    // 风格 / 季节 / 常穿
    const ise = Array.isArray(it.se) ? it.se : (it.se ? [String(it.se)] : []);
    const isg = Array.isArray(it.sg) ? it.sg : (it.sg ? [String(it.sg)] : []);
    if(x.sty && ise.indexOf(x.sty)>=0) sc += 1;
    if((x.sg||[]).some(g=>isg.indexOf(g)>=0)) sc += 0.8;
    sc += (it.f==='A 常穿'?0.8:(it.f==='B 偶尔'?0.3:0));
    if(it.s==='后悔') sc -= 1.5; else if(it.s==='一般') sc -= 0.5;
    return {it, sc, why:why.slice(0,3)};
  });
  const groups = MGROUPS.map(([gname, ks])=>{
    const arr = rows.filter(r=>ks.indexOf(r.it.k)>=0).sort((a,b)=>b.sc-a.sc);
    const relevant = fp.cats.some(c=>ks.indexOf(c)>=0);
    return {name:gname, ks, list:arr.slice(0,2), best:arr.length?arr[0].sc:0, relevant, empty:!arr.length};
  }).filter(g=>g.relevant || g.best>=8.5);
  return {fp, rows, groups};
}
function matchLevel(sc){
  if(sc>=10) return ['很像','hi'];
  if(sc>=8) return ['有点像','mid'];
  return ['只是同类','lo'];
}
function openInspMatch(i){
  const x = INSP[i]; if(!x) return;
  const r = inspMatch(x);
  const fp = r.fp;
  const groups = r.groups;
  const allkw = [].concat(fp.cats, fp.colors.map(c=>c+'色'), fp.mats, fp.dets).filter((v,k,a)=>a.indexOf(v)===k);
  const kw = allkw.filter(v=>!allkw.some(o=>o!==v && o.length>v.length && o.indexOf(v)>=0)).slice(0,8);
  const anyNear = groups.some(g=>g.best>=8);
  const body = groups.map(g=>{
    if(g.empty) return `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="none">衣柜里没有这类的单品</span></div></div>`;
    const good = g.list.filter(o=>o.sc>=8);
    if(!good.length) return `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="none">只有同类的，颜色材质都对不上</span></div></div>`;
    const near = g.best>=10;
    return `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="${near?'ok':'none'}">${near?'有很像的':'有接近的'}</span></div>`
      + good.map(o=>{
        const lv = matchLevel(o.sc);
        return `<div class="mrow">${pic(o.it,'')}<div class="mtx"><b>${esc(o.it.n)}</b><span>${esc(o.it.c)} · ${esc(o.it.k)} · ${esc(o.it.cl||'')}${o.why.length?' · 对上 '+esc(o.why.join('/')):''}</span></div><i class="lv ${lv[1]}">${lv[0]}</i></div>`;
      }).join('') + `</div>`;
  }).join('');
  openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">衣柜里最接近的</span><span class="m">${anyNear?'有对得上的':'没有很像的'}</span></div>
    <div class="mtags">${kw.length?kw.map(k=>`<b>${esc(k)}</b>`).join(''):'<b class="warn">这段文字里没读到品类</b>'}</div>
    <p class="hint" style="margin:8px 2px 12px">拿这段描述里的品类、颜色、材质、版型去比你的商品名和材质记录，图片本身没做视觉识别。</p>
    ${body||'<p class="hint">这段描述里没读出能对上衣柜的线索，补一句它是什么、什么颜色、什么料子，我再找。</p>'}
    <p class="hint">${anyNear?'挂上之后，搭配和「只看衣柜能搭的」都会用这几件。':'这几组都没对上颜色和材质，说明衣柜里确实没有这种感觉的单品——可以考虑加进待购。'}</p>
    <div class="sh-actions"><button class="btn ghost" data-act="imatchclose" data-i="${i}">回去</button>
      <button class="btn" data-act="imatchuse" data-i="${i}">${anyNear?'就挂这几件':'还是挂上'}</button></div>
    <div style="height:6px"></div>`);
}
function openInspDetail(i){
  const x = INSP[i]; if(!x) return;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    ${(()=>{const ps=inspPhs(x); if(!ps.length) return '';
      if(ps.length===1) return `<img class="ish" src="${ps[0]}" alt="">`;
      return `<div class="ishgal">${ps.map((u,k)=>`<div class="gcell"><button class="gopen" data-act="inspbig" data-i="${i}" data-k="${k}"><img src="${u}" alt=""></button>${k>0?`<button class="gsplit" data-act="inssplit" data-i="${i}" data-k="${k}">拆出</button>`:''}</div>`).join('')}</div>`;})()}
    <div class="ishmeta"><span>${esc(x.dt||'')}${x.sc?' · '+esc(x.sc):''}</span>${x.udt?`<span>改于 ${esc(x.udt)}</span>`:''}</div>
    <div class="ishTags">${(x.sg||[]).map(g=>`<b>${esc(g)}</b>`).join('')}${x.sty?`<b class="sty">${esc(x.sty)}</b>`:''}${x.sty2?`<b class="sty2">副 ${esc(x.sty2)}</b>`:''}${(!x.sty&&!(x.sg||[]).length)?'<b class="none">未打标</b>':''}</div>
    <div class="ishtext">${esc(x.t||'（这条只存了一套搭配）')}</div>
    <div class="sec-title"><span class="t">这条拿来干嘛</span><span class="m">定了才进样本库</span></div>
    <div class="iusechips">${INSP_USE.map(u=>`<button class="iusechip${inspUseOf(x)===u?' on':''}" data-act="iused" data-i="${i}" data-u="${u}">${u}</button>`).join('')}</div>
    <div class="sec-title"><span class="t">放进专题</span><span class="m">可多选 · 已有 ${TOPICS.length} 个</span></div>
    <div class="iusechips">${TOPICS.map(t=>`<button class="iusechip${inspTidsOf(x).indexOf(t.id)>=0?' on':''}" data-act="itintod" data-i="${i}" data-id="${t.id}">${esc(t.name)}</button>`).join('')}<button class="iusechip" data-act="itnewd" data-i="${i}">＋ 新建</button></div>
    <div class="sec-title"><span class="t">衣柜里对得上的</span>
      <span class="m" style="display:flex;gap:8px;align-items:center">${(x.ids||[]).length?x.ids.length+' 件':'还没挂'}
        <button class="mini" data-act="imatch" data-i="${i}">找类似的</button>
        <button class="mini" data-act="ipickerd" data-i="${i}">＋ 挂一件</button></span></div>
    ${(x.ids||[]).length?`<div class="ishitems">${x.ids.map(r=>{const it=itemById(r);return it?`<div class="ishrow" data-act="item" data-r="${r}">${it.img?`<img src="${it.img}" alt="">`:`<div class="ph"></div>`}<div class="tx"><b>${esc(it.n)}</b><span>${esc(it.c)} · ${esc(it.b||'品牌未记')}</span></div></div>`:'';}).join('')}</div>`
      :`<div class="empty" style="padding:6px 2px 10px;text-align:left">这条灵感对应到衣柜里的哪几件？可能是一件针织开衫，也可能开衫加一条裤子，有几件挂几件。<br>挂上了，搭配时就能按「只看衣柜能搭的」筛出来。</div>`}
    ${(()=>{const ps2=inspPhs(x); const ws=WISH.filter(w=>wishInspList(w).some(l=>ps2.includes(l.ph))); if(!ws.length) return '';
      return `<div class="sec-title"><span class="t">为这套想买的</span><span class="m">${ws.length} 件</span></div>
      <div class="wlist">${ws.map(w=>{const wi=WISH.indexOf(w);return `<div class="wrow" data-act="wishopen" data-i="${wi}">
        <div class="wtx"><b>${esc(w.nm||'未命名')}</b><span>${esc(w.st||'想买')}${w.cl?' · '+esc(w.cl):''}${w.mt?' '+esc(w.mt):''}${w.concl?' · '+esc(w.concl):''}${w.price?' · ¥'+esc(String(w.price)):''}</span></div>
        <span class="wst${w.st==='决策中'?' mid':''}">${esc(w.concl||w.st||'想买')}</span>
      </div>`;}).join('')}</div>`;})()}
    <div style="display:flex;gap:9px;margin-top:14px">
      <button class="btn" data-act="inspedit" data-i="${i}" style="flex:1">修改</button>
      <button class="btn ghost" data-act="wishfrominsp" data-i="${i}" style="flex:1">加进待购清单</button>
    </div>
    <div class="imore">
      <button data-act="inspmerge" data-i="${i}">并进同套</button>
      <i>·</i>
      ${x.ar
        ? `<button data-act="iunarch" data-i="${i}">移回灵感本</button>`
        : `<button data-act="iarch" data-ar="已经买了" data-i="${i}">已经买了</button><i>·</i><button data-act="iarch" data-ar="不感兴趣了" data-i="${i}">不感兴趣了</button>`}
      <i>·</i>
      <button class="del" data-act="inspdel" data-i="${i}">删除</button>
    </div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function splitInsp(i,k){
  const x = INSP[i]; if(!x) return false;
  const ps = inspPhs(x); if(k<1 || !ps[k]) return false;
  const pic2 = ps[k];
  const rest = ps.filter((_,j)=>j!==k);
  if(!rest.length) return false;
  x.phs = rest; x.ph = rest[0];
  INSP.unshift({ dt:x.dt||todayStr(), udt:todayStr(), sc:x.sc||'', t:'（从同一套里拆出来的一张）', ids:[], ph:pic2, phs:[pic2],
    sg:(x.sg||[]).slice(), sty:x.sty||'', sty2:x.sty2||'' });
  saveInspStore();

  return true;
}
function mergeInsp(f,t){
  const a=INSP[f], b=INSP[t]; if(!a || !b || f===t) return false;
  inspMarkDel(a);
  b.phs = inspPhs(b).concat(inspPhs(a));
  if(a.t && a.t!==b.t) b.t = (b.t? b.t+'\n\n' : '') + a.t;
  b.ids = Array.from(new Set((b.ids||[]).concat(a.ids||[])));
  const sgs=(b.sg||[]).concat(a.sg||[]).filter((v,k,arr)=>arr.indexOf(v)===k);
  if(sgs.length) b.sg = sgs;
  INSP.splice(f,1);
  saveInspStore();
  return true;
}
function filterMerge(q){
  q = (q||'').trim();
  document.querySelectorAll('#sheet .wrow[data-q]').forEach(el=>{
    el.style.display = (!q || (el.dataset.q||'').indexOf(q)>=0) ? '' : 'none';
  });
}
function openInspMerge(i){
  const x = INSP[i]; if(!x) return;
  const others = INSP.map((o,idx)=>({o,idx})).filter(t=>t.idx!==i)
    .sort((a,b)=>{
      const sameA = (a.o.dt===(x.dt||''))?1:0, sameB = (b.o.dt===(x.dt||''))?1:0;
      return sameB-sameA;
    });
  const ps = inspPhs(x);
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">并进同一套</span><span class="m">${ps.length} 张图会一起并过去</span></div>
    <div class="ishtext" style="color:#8A8A8A;font-size:12px">同一次出街的中景／特写／全身，选一条已有的并进去，以后就按一套算。</div>
    <input id="imq" placeholder="搜标题里的字，比如「围巾」" oninput="filterMerge(this.value)" style="margin:10px 2px 6px;width:100%;box-sizing:border-box;padding:11px 13px;border:1px solid #D7D7D7;border-radius:10px;background:#FBF8F3;font-size:13px;color:#333333;-webkit-appearance:none;outline:none">
    ${others.length?`<div class="wlist">${others.map(t=>{
      const o=t.o, op=inspPhs(o);
      return `<div class="wrow" data-act="inspmergego" data-q="${esc((o.t||'').slice(0,60))}" data-f="${i}" data-t="${t.idx}">
        ${op.length?`<img class="winsp" src="${op[0]}" alt="">`:`<div class="winsp"></div>`}
        <div class="wtx"><b>${esc((o.t||'（没写字）').slice(0,22))}</b><span>${esc(o.dt||'')}${o.dt&&o.dt===x.dt?' · 同一天':''}${o.sty?' · '+esc(o.sty):''}${op.length>1?' · '+op.length+' 张':''}</span></div>
      </div>`;}).join('')}</div>`
    :`<div class="empty">还没有别的灵感可以并。</div>`}
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
  sheet.scrollTop = 0;
}
function openPhoto(i,k){
  const x = INSP[i]; if(!x) return; const ps = inspPhs(x); if(!ps.length) return;
  const src = ps[k||0] || ps[0];
  let v = document.getElementById('pv');
  if(!v){ v = document.createElement('div'); v.id='pv'; v.className='pv'; document.body.appendChild(v); }
  v.innerHTML = `<img src="${src}" alt=""><div class="pvb"><p>${esc(x.t||'')}</p><span>${esc(x.dt||'')}${x.sc?' · '+esc(x.sc):''}</span></div><button class="pvx" data-act="pvclose">×</button>`;
  v.classList.add('on'); document.body.style.overflow='hidden';
}
function openInsp(i){
  if(i!=null && INSP[i]){
    const x = INSP[i];
    S.inspE = i; S.inspText = x.t||''; S.inspIds = (x.ids||[]).slice(); S.inspPhs = inspPhs(x); S.inspPh = (S.inspPhs[0]||''); S.inspSc = x.sc||'';
    S.inspSg = (x.sg||[]).slice(); S.inspSty = x.sty||''; S.inspSty2 = x.sty2||'';
  } else {
    S.inspE = null; S.inspText=''; S.inspIds=[]; S.inspPhs=[]; S.inspPh=''; S.inspSc='';
    S.inspSg = (S.iSg!=='全部'?[S.iSg]:[]); S.inspSty = (S.iSty!=='全部'?S.iSty:''); S.inspSty2='';
  }
  renderInspSheet();
}
function moveThumb(from, to){
  const a = (S.inspPhs||[]).slice();
  if(from<0 || from>=a.length || to<0 || to>=a.length || from===to) return;
  const [v] = a.splice(from,1); a.splice(to,0,v);
  S.inspPhs = a; S.inspPh = a[0]||'';
  renderInspSheet();
}
const THUMB = {st:null, bound:false};
function thumbMove(x, y, ev){
  const st = THUMB.st; if(!st) return;
  if(!st.lift){
    if(Math.abs(x-st.sx)>8 || Math.abs(y-st.sy)>8) clearTimeout(st.timer);
    return;
  }
  if(ev && ev.cancelable) ev.preventDefault();
  let best = st.from, d = 1e9;
  st.centers.forEach((cx,i)=>{ const dd = Math.abs(x-cx); if(dd<d){ d=dd; best=i; } });
  st.to = best;
  st.items.forEach((it,i)=>it.classList.toggle('target', i===st.to && i!==st.from));
}
function thumbEnd(){
  const st = THUMB.st; if(!st) return; THUMB.st = null;
  clearTimeout(st.timer);
  st.el.classList.remove('lift');
  st.items.forEach(it=>it.classList.remove('target'));
  if(st.lift && st.to !== st.from) moveThumb(st.from, st.to);
}
function bindThumbDrag(){
  const row = document.querySelector('.iphs'); if(!row) return;
  const items = [...row.querySelectorAll('.it')]; if(items.length<2) return;
  const begin = (el, x, y)=>{
    THUMB.st = {
      el, from:Number(el.dataset.ph), sx:x, sy:y, to:Number(el.dataset.ph), lift:false, items,
      centers: items.map(it=>{ const r = it.getBoundingClientRect(); return r.x + r.width/2; })
    };
    THUMB.st.timer = setTimeout(()=>{ if(THUMB.st){ THUMB.st.lift = true; el.classList.add('lift'); if(navigator.vibrate){ try{ navigator.vibrate(10); }catch(_){} } } }, 340);
  };
  items.forEach(el=>{
    el.addEventListener('mousedown', e=>{ if(e.target.closest('.x')) return; e.preventDefault(); begin(el, e.clientX, e.clientY); });
    el.addEventListener('touchstart', e=>{ if(e.target.closest('.x')) return; const t = e.touches[0]; if(t) begin(el, t.clientX, t.clientY); }, {passive:true});
  });
  if(!THUMB.bound){
    THUMB.bound = true;
    document.addEventListener('mousemove', e=>thumbMove(e.clientX, e.clientY, e));
    document.addEventListener('mouseup', thumbEnd);
    document.addEventListener('touchmove', e=>{ const t = e.touches[0]; if(t) thumbMove(t.clientX, t.clientY, e); }, {passive:false});
    document.addEventListener('touchend', thumbEnd);
    document.addEventListener('touchcancel', thumbEnd);
  }
}
function handleInspFile(e){
  const file = e.target && e.target.files && e.target.files[0]; if(!file) return;
  const fr = new FileReader();
  fr.onload = ev=>{
    const im = new Image();
    im.onload = ()=>{
      const w = Math.min(600, im.width), h = Math.round(im.height*w/im.width);
      const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(im,0,0,w,h);
      const d = cv.toDataURL('image/jpeg',0.6);
      S.inspPhs = (S.inspPhs||[]).slice();
      if(S.inspRep >= 0 && S.inspPhs[S.inspRep]) S.inspPhs[S.inspRep] = d;
      else S.inspPhs.push(d);
      S.inspRep = -1;
      S.inspPh = S.inspPhs[0]||'';
      renderInspSheet();
    };
    im.src = ev.target.result;
  };
  fr.readAsDataURL(file);
}
function renderInspSheet(){
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${S.inspE!=null?'修改这条灵感':'记一条灵感'}</span><span class="m">${S.inspIds.length?'已配 '+S.inspIds.length+' 件':''}</span></div>
    <label class="filebtn bigph">${(S.inspPhs&&S.inspPhs.length)?`<img src="${S.inspPhs[0]}" alt=""><span class="rep">封面 · 换一张</span>`:`<span class="phi">＋ 上传一张截图<em>小红书、街拍、别人身上的都行</em></span>`}<input type="file" accept="image/*" id="inspFile"></label>
    <div class="iphs">
      ${(S.inspPhs||[]).map((u,k)=>`<div class="it${k===0?' cover':''}" data-ph="${k}"><img src="${u}" alt="">${k===0?'<span class="cv">封面</span>':`<button class="x" data-act="iphdel" data-k="${k}">×</button>`}</div>`).join('')}
      <button class="add" data-act="iphplus"><span style="font-size:17px;line-height:1">+</span><span>同套再一张</span></button>
      <input type="file" accept="image/*" id="inspFile2" hidden>
    </div>
    <div class="iphhint">长按缩略图左右拖动可换顺序，第一张就是封面</div>
    <button class="vbtn" data-act="voice" data-t="inspText" data-label="说一句为什么喜欢"><span class="vdot"></span>说一句为什么喜欢</button>
    <textarea id="inspText" placeholder="为什么喜欢它？想试的是哪一点？">${esc(S.inspText)}</textarea>
    <div class="sec-title"><span class="t">什么季节</span><span class="m">可多选</span></div>
    <div class="chips" style="padding-top:0">${ISG.map(k=>`<button class="chip${(S.inspSg||[]).includes(k)?' on':''}" data-act="isg" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">主风格</span><span class="m">选一个</span></div>
    <div class="chips" style="padding-top:0">${ISTY.map(k=>`<button class="chip${S.inspSty===k?' on':''}" data-act="isty" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">副风格</span><span class="m">可空</span></div>
    <div class="chips" style="padding-top:0">${ISTY.map(k=>`<button class="chip${S.inspSty2===k?' on':''}${k===S.inspSty?' off':''}" data-act="isty2" data-s="${k}"${k===S.inspSty?' disabled':''}><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">场景 / 备注标签</span><span class="m">自由填写</span></div>
    <input id="inspSc" class="inspScIn" placeholder="比如 公司年会、看展、回老家" value="${esc(S.inspSc||'')}">
    <div class="sec-title"><span class="t">衣柜里对得上的</span><span class="m">可跳过</span></div>
    <div class="picked">
      ${S.inspIds.map(r=>{const it=itemById(r);return `<div class="pk">${it?pic(it,''):''}<button class="x" data-act="iunpick" data-r="${r}">×</button><span class="lb">${esc(it?it.c:'')}</span></div>`;}).join('')}
      <button class="addbtn" data-act="ipicker"><span style="font-size:18px;line-height:1">+</span><span>选单品</span></button>
    </div>
    <div style="height:14px"></div>
    <button class="btn" data-act="inssave">${S.inspE!=null?'保存修改':'存进灵感本'}</button>
    <div style="height:6px"></div></div>`;
  const ta = document.getElementById('inspText');
  if(ta) ta.addEventListener('input', e=>{ S.inspText = e.target.value; });
  const scIn = document.getElementById('inspSc');
  if(scIn) scIn.addEventListener('input', e=>{ S.inspSc = e.target.value; });
  bindThumbDrag();
  const f2 = document.getElementById('inspFile2');
  if(f2) f2.addEventListener('change', e=>{ handleInspFile(e); if(e.target) e.target.value=''; });
  const f = document.getElementById('inspFile');
  if(f) f.addEventListener('change', e=>{ handleInspFile(e); if(e.target) e.target.value=''; });
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function saveInsp(){
  if(!S.inspText.trim() && !S.inspIds.length && !S.inspPh){ alert('写一句，或者挑几件、放张图'); return; }
  const inspPrev = INSP.slice();
  if(S.inspE!=null && INSP[S.inspE]){
    const o = INSP[S.inspE];
    INSP[S.inspE] = { dt:o.dt, udt:todayStr(), sc:(S.inspSc||'').trim(), t:S.inspText.trim(), ids:S.inspIds.slice(), ph:(S.inspPhs[0]||S.inspPh||''), phs:(S.inspPhs||[]).slice(), sg:(S.inspSg||[]).slice(), sty:S.inspSty||'', sty2:S.inspSty2||'', use:o.use||'', tids:(o.tids||[]).slice(), ar:o.ar };
  } else {
    INSP.unshift({ dt: todayStr(), sc:(S.inspSc||'').trim(), t: S.inspText.trim(), ids: S.inspIds.slice(), ph:(S.inspPhs[0]||S.inspPh||''), phs:(S.inspPhs||[]).slice(), sg:(S.inspSg||[]).slice(), sty:S.inspSty||'', sty2:S.inspSty2||'' });
  }
  S.inspE=null;
  if(!saveInspStore()){
    INSP = inspPrev;
    alert('手机本地存储写满了，这条没存上。\n先删几条不用的灵感（或那几条带大图的），再回来存一次。');
    return;
  }
  closeSheet(); renderInsp();
}

function openInspUseSheet(i){
  const x = INSP[i]; if(!x) return;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">这条拿来干嘛</span><span class="m">选一个</span></div>
    <div class="iusechips">${INSP_USE.map(u=>`<button class="iusechip${inspUseOf(x)===u?' on':''}" data-act="iused" data-i="${i}" data-u="${u}">${u}<em>${esc(INSP_USE_DESC[u]||'')}</em></button>`).join('')}</div>
    <button class="btn ghost" data-act="iusenone" data-i="${i}">先不定 · 留在待整理</button>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

let _tpFrom = null;
function openTopicNewSheet(fromIdx){
  _tpFrom = (fromIdx==null || isNaN(Number(fromIdx)) ? null : Number(fromIdx));
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">新建专题</span><span class="m">用途之外的小抽屉</span></div>
    <div class="tplab">专题名（必填）</div>
    <input class="tpinp" id="tpName" maxlength="12" placeholder="比如 通勤三件 / 秋冬廓形">
    <div class="tplab">一句说明（可不填）</div>
    <input class="tpinp" id="tpDesc" maxlength="30" placeholder="比如 办公室能穿的干净直线条">
    <div class="tphint">专题可以放任意用途的灵感，一条能进多个专题。</div>
    <button class="btn" data-act="itnewok">建好了</button>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
  setTimeout(()=>{ const el=document.getElementById('tpName'); if(el) el.focus(); }, 260);
}

/* ===== 55_diy.js · 穿搭 DIY（滑轨 / 画板 / 我的套装）===== */
/* 2026-12-27 定稿（她点头的稿：mock_diy_F）：
   搭配子页「穿搭库」改名「穿搭 DIY」；里面两枚大下划线标签「滑动搭配 / 画板搭配」，
   右上「我的套装 · N」进列表；滑轨四条轨道（外套/上装/下装/鞋包配饰）横向居中吸附，
   每行左侧标该结构位在役件数，可图钉（钉住的行骰子不重算），骰子按自己的推荐重算未钉住的行。 */

const DIY_PROPS = [
  {key:'外套', cats:['外套']},
  {key:'上装', cats:['T恤','衬衫','针织','吊带']},
  {key:'下装', cats:['裤装','裙子']},
  {key:'鞋包', cats:['鞋','包','配饰']}
];
const DIY_PIN = S.diy && typeof S.diy === 'object' ? S.diy : {sg:'', sty:'', pin:{}, idx:{}, board:null};
S.diy = DIY_PIN;

function diySgs(){
  /* 季节可多选：老数据是字符串（'冬' / '春秋'），统一转成数组 */
  if(Array.isArray(DIY_PIN.sgs)) return DIY_PIN.sgs;
  const v = DIY_PIN.sg || '';
  if(!v) return [];
  return v==='春秋' ? ['春','秋'] : [v];
}
function diySgSet(list){
  DIY_PIN.sgs = (list||[]).slice();
  delete DIY_PIN.sg;
  DIY_PIN.idx = {}; DIY_PIN.board = null;
}
function diyPool(cats){
  const sgs = diySgs();
  return pool().filter(x=>{
    if(cats.indexOf(catOf(x)) < 0) return false;
    if(sgs.length){
      const ok = sgs.indexOf('春秋')>=0 ? ['春','秋'] : sgs;
      if(!(seFree(x) || (x.sg||[]).some(g=>ok.indexOf(g)>=0))) return false;
    }
    if(DIY_PIN.sty && !(sty1Of(x)===DIY_PIN.sty || sty2Of(x)===DIY_PIN.sty)) return false;
    return true;
  });
}
function diyCur(){
  const out = {};
  DIY_PROPS.forEach(p=>{
    const arr = diyPool(p.cats);
    const i = Math.min(DIY_PIN.idx[p.key]||0, Math.max(0, arr.length-1));
    out[p.key] = arr[i] || null;
  });
  return out;
}
function diySetIdx(key, i){ DIY_PIN.idx[key] = i; renderDiyBody(); }

function renderDiy(){
  const el = document.getElementById('lookBody'); if(!el) return;
  const lb = S.diyTab || 'slider';
  el.innerHTML = `
    <div class="diyhd">
      <div class="diytt">
        <span class="diytt1">DIY 搭配</span>
      </div>
      <div class="diy2t">
        ${[['slider','滑动搭配'],['board','画板搭配'],['lib','我的套装 '+LOOKS.length]].map(([k,n])=>
          `<button class="d2${lb===k?' on':''}" data-act="diytab" data-s="${k}">${n}</button>`).join('')}
      </div>
    </div>
    <div id="diyBody"></div>`;
  renderDiyBody();
}

function renderDiyBody(){
  const b = document.getElementById('diyBody'); if(!b) return;
  const tab = S.diyTab || 'slider';
  if(tab==='lib') return renderDiyLib(b);
  if(tab==='board') return renderDiyBoard(b);
  renderDiySlider(b);
}

/* ---------- 滑动搭配 ---------- */
function renderDiySlider(b){
  const cur = diyCur();
  const sgs = diySgs();
  const rows = DIY_PROPS.map(p=>{
    const arr = diyPool(p.cats);
    const n = arr.length;
    const label = `<div class="dlab2"><b>${p.key}</b><em>${n} 件</em></div>`;
    const pin = `<button class="dpin${DIY_PIN.pin[p.key]?' on':''}" data-act="diypin" data-s="${p.key}">
      <svg viewBox="0 0 24 24" width="13" height="13"><path d="M12 2.8l2.9 5.2-2.9 2-2.9-2z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M12 10v9.6" stroke="currentColor" stroke-width="1.3"/></svg></button>`;
    if(!n){
      return `<div class="dtrow">${label}
        <div class="dymiss" data-act="dymiss" data-s="${p.key}">${p.key==='鞋包'?'缺少鞋子':'这一栏空着'} · 点它去待购</div>${pin}</div>`;
    }
    const cells = arr.map((x,i)=>`<div class="dcell${i===(DIY_PIN.idx[p.key]||0)?' cur':''}" data-act="dysel" data-s="${p.key}" data-i="${i}">
        <img src="${x.img||''}" alt=""></div>`).join('');
    return `<div class="dtrow">${label}<div class="dtrack" data-s="${p.key}">${cells}</div>${pin}</div>`;
  }).join('');
  const sgTxt = sgs.length ? sgs.join('·') : '季节';
  const styTxt = DIY_PIN.sty || '风格';
  const shown = DIY_PROPS.reduce((a,p)=>a+diyPool(p.cats).length, 0);
  b.innerHTML = `
    <div class="dyfilt">
      <button class="chip${sgs.length?' on':''}" data-act="diypick" data-t="sg">${sgTxt} ⌄</button>
      <button class="chip${DIY_PIN.sty?' on':''}" data-act="diypick" data-t="sty">${styTxt} ⌄</button>
      <span class="chip slim">筛出 ${shown} 件</span>
    </div>
    ${rows}
    <div class="dyft fix">
      <div class="dyroll" data-act="diyroll">${'<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="3" width="18" height="18" rx="4.4" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8.6" cy="8.6" r="1.5" fill="currentColor"/><circle cx="15.4" cy="8.6" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="8.6" cy="15.4" r="1.5" fill="currentColor"/><circle cx="15.4" cy="15.4" r="1.5" fill="currentColor"/></svg>'}<em>换一套</em></div>
      <button class="btn" data-act="diysave" style="flex:1">存这一套</button>
    </div>
    <div style="height:92px"></div>`;
  /* 滚动位置：同一页内的重渲染（点图钉 / 换筛选 / 骰子）不跳，只有换页才按 idx 定位 */
  requestAnimationFrame(()=>{
    document.querySelectorAll('.dtrack').forEach(tk=>{
      const saved = DIY_PIN.scroll && DIY_PIN.scroll[tk.dataset.s];
      if(typeof saved === 'number' && !DIY_PIN.scrollReset){
        tk.scrollLeft = saved;
      }else{
        diyScrollToCell(tk, DIY_PIN.idx[tk.dataset.s]||0);
      }
      tk.addEventListener('scroll', ()=>{ diyMemoScroll(); diyTrackFx(tk); }, {passive:true});
      diyTrackFx(tk);
    });
    DIY_PIN.scrollReset = false;
  });
}
function diyMemoScroll(){
  const m = {};
  document.querySelectorAll('.dtrack').forEach(tk=>{ m[tk.dataset.s] = tk.scrollLeft; });
  DIY_PIN.scroll = m;
}
function diyScrollToCell(tk, i){
  const cells = tk.querySelectorAll('.dcell');
  if(!cells.length) return;
  const c = cells[Math.max(0, Math.min(i, cells.length-1))];
  tk.scrollLeft = Math.max(0, c.offsetLeft + c.offsetWidth/2 - tk.clientWidth/2);
}
function diyTrackFx(tk){
  if(tk._raf) return;
  tk._raf = requestAnimationFrame(()=>{
    tk._raf = 0;
    const mid = tk.scrollLeft + tk.clientWidth/2;
    tk.querySelectorAll('.dcell').forEach(c=>{
      const cx = c.offsetLeft + c.offsetWidth/2;
      const d = Math.min(1, Math.abs(cx-mid) / (c.offsetWidth*1.15));
      c.style.transform = 'scale(' + (1 - d*0.16).toFixed(3) + ')';
      /* 不再按距离压暗：之前 1-d*0.5 会把两侧格压到 0.5~0.8，整排看起来像蒙了层灰膜 */
      c.style.opacity = '1';
    });
    /* 停稳后把最近的格当作这一行的当前件 */
    clearTimeout(tk._st);
    tk._st = setTimeout(()=>{
      let best = 0, bd = 1e9;
      tk.querySelectorAll('.dcell').forEach((c, i)=>{
        const cx = c.offsetLeft + c.offsetWidth/2;
        const d = Math.abs(cx-mid);
        if(d < bd){ bd = d; best = i; }
      });
      if((DIY_PIN.idx[tk.dataset.s]||0) !== best){ DIY_PIN.idx[tk.dataset.s] = best; }
    }, 120);
  });
}


/* ---------- 筛选面板：季节 / 风格 真正可选（原来点一下只会切到默认值）---------- */
function diyPickPanel(t){
  const cur = t==='sg' ? '' : (DIY_PIN.sty||'');
  const sgs = diySgs();
  const SG_OPTS = [['春','春'],['夏','夏'],['秋','秋'],['冬','冬'],['春秋','春秋']];
  const rows = t==='sg'
    ? `<button class="chip slim${sgs.length?'':' on'}" data-act="diypickset" data-t="sg" data-v="__all">全部季节</button>`
      + SG_OPTS.map(([v,n])=>`<button class="chip slim${sgs.indexOf(v)>=0?' on':''}" data-act="diypickset" data-t="sg" data-v="${v}">${n}</button>`).join('')
    : `<button class="chip slim${cur===''?' on':''}" data-act="diypickset" data-t="sty" data-v="">全部风格</button>`
      + ITEM_STY.map(v=>`<button class="chip slim${cur===v?' on':''}" data-act="diypickset" data-t="sty" data-v="${v}">${v}</button>`).join('');
  openSheet(`
    <div class="sh-h">${t==='sg'?'按季节挑':'按风格挑'}</div>
    <p class="msave" style="margin:0 0 10px">${t==='sg'?'季节可以多选（冷热交替时春装和夏装能一起出现）；只影响这一屏滑轨，不动你的衣橱数据。':'只影响这一屏滑轨里出现的件，不动你的衣橱数据。'}</p>
    <div class="dyfilt" style="flex-wrap:wrap;overflow:visible;gap:8px">${rows}</div>
    <div class="dyft"><button class="btn ghost" data-act="diypickclose">收起</button></div>`);
}
function diyPickSet(t, v){
  if(t==='sg'){
    if(v==='__all'){ diySgSet([]); }
    else{
      const list = diySgs().slice();
      const i = list.indexOf(v);
      if(i>=0) list.splice(i,1); else list.push(v);
      diySgSet(list.length ? list : []);
    }
  }else{
    DIY_PIN.sty = v || '';
    DIY_PIN.idx = {}; DIY_PIN.board = null;
  }
  renderDiyBody(); diyPickPanel(t);
}

/* ---------- 画板用：把单品的白底抠成透明（从四边 flood，白衣服内部不吃）---------- */
const DIY_CUT = {};
function diyCut(src){
  if(DIY_CUT[src] === null) return new Promise(()=>{});
  if(DIY_CUT[src]) return Promise.resolve(DIY_CUT[src]);
  DIY_CUT[src] = null;
  return new Promise(res=>{
    const im = new Image();
    im.onload = ()=>{
      const W = im.width, H = im.height;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      let d;
      try{ d = g.getImageData(0,0,W,H); }catch(e){ DIY_CUT[src] = src; return res(src); }
      const p = d.data;
      const idx = (x,y)=> y*W + x;
      const isBg = id=>{
        const k = id*4, r = p[k], gg = p[k+1], b = p[k+2];
        const mx = Math.max(r,gg,b), mn = Math.min(r,gg,b);
        return mn >= 246 && (mx-mn) <= 12;
      };
      const seen = new Uint8Array(W*H);
      const q = [];
      for(let x=0;x<W;x++){ q.push(idx(x,0), idx(x,H-1)); }
      for(let y=0;y<H;y++){ q.push(idx(0,y), idx(W-1,y)); }
      while(q.length){
        const id = q.pop();
        if(seen[id]) continue;
        if(!isBg(id)) continue;
        seen[id] = 1;
        p[id*4+3] = 0;
        const x = id % W;
        if(x > 0) q.push(id-1);
        if(x < W-1) q.push(id+1);
        if(id-W >= 0) q.push(id-W);
        if(id+W < W*H) q.push(id+W);
      }
      /* 边缘羽化：被抠掉的像素相邻的前景，按“离白多近”给半透明，避免锯齿硬边 */
      for(let y=1;y<H-1;y++){
        for(let x=1;x<W-1;x++){
          const id = idx(x,y);
          if(p[id*4+3] === 0) continue;
          if(p[(id-1)*4+3] === 0 || p[(id+1)*4+3] === 0 || p[(id-W)*4+3] === 0 || p[(id+W)*4+3] === 0){
            const k = id*4, r = p[k], gg = p[k+1], b = p[k+2];
            const mn = Math.min(r,gg,b), mx = Math.max(r,gg,b);
            if(mn >= 228 && (mx-mn) <= 22) p[k+3] = Math.round(255 * (1 - (mn-228)/27));
          }
        }
      }
      g.putImageData(d,0,0);
      const out = c.toDataURL('image/png');
      DIY_CUT[src] = out;
      res(out);
    };
    im.onerror = ()=>{ DIY_CUT[src] = src; res(src); };
    im.src = src;
  });
}
function diyApplyCut(){
  document.querySelectorAll('.dlayer img').forEach(el=>{
    const s = el.getAttribute('src') || '';
    if(s.indexOf('data:image/png') === 0 && el.dataset.cut === '1') return;
    diyCut(s).then(u=>{
      if(u && u !== s && el.isConnected){ el.src = u; el.dataset.cut = '1'; }
    });
  });
}

/* ---------- 画板搭配（拖动 / 缩放 / 旋转 / 背景 / 加单品 / 描边 / 打标 / 存图）---------- */
const BOARD_BGS = ['#FFFFFF','#F6F1E7','#EDE7F1','#E8E2D6','#1A1A1A'];
const DIY_STY = ['优雅知性','时尚酷感','休闲日常','甜美柔和'];
const DIY_SG  = ['春','夏','秋','冬'];
function diyBoardLayout(n){
  /* 返回 n 个 [x,y,w]：x/w 是画布宽的占比，y 也是「按宽算」的占比（画布高 = 宽 × 4/3） */
  const CH = 4/3;
  if(n<=0) return [];
  if(n===1) return [[.16,.24,.68]];
  if(n===2) return [[.10,.05,.80],[.10,.70,.80]];
  const cols=2, rows=Math.ceil(n/2), pad=.02, gap=.02;
  const cw=(1-pad*2-gap*(cols-1))/cols, ch=(CH-pad*2-gap*(rows-1))/rows;
  const out=[];
  for(let i=0;i<n;i++){
    const r=Math.floor(i/cols), c=i%cols, k=Math.min(cw,ch);
    const lastRow = n%2===1 && r===rows-1;
    const left = lastRow ? (1-k)/2 : pad+c*(cw+gap)+(cw-k)/2;
    out.push([left, pad+r*(ch+gap)+(ch-k)/2, k]);
  }
  return out;
}
function boardInit(){
  if(DIY_PIN.board && (DIY_PIN.board.items||[]).length) return DIY_PIN.board;
  const cur = diyCur();
  const list = ['外套','上装','下装','鞋包'].map(k=>cur[k]).filter(it=>it&&it.img);
  const cells = diyBoardLayout(list.length);
  const items = list.map((it,idx)=>({i:it.i, img:it.img, k:it.k, x:cells[idx][0], y:cells[idx][1], w:cells[idx][2], rot:0, st:0}));
  DIY_PIN.board = {bg:BOARD_BGS[0], items, sel:Math.max(0,items.length-1), sg:'', sty:''};
  return DIY_PIN.board;
}

function diyBoardFrom(ids, opt){
  const its = (ids||[]).map(r=>itemById(r)).filter(x=>x&&x.img);
  const cells = diyBoardLayout(its.length);
  DIY_PIN.board = {
    bg:BOARD_BGS[0],
    items: its.map((it,idx)=>({i:it.i, img:it.img, k:catOf(it), x:cells[idx]?cells[idx][0]:.16, y:cells[idx]?cells[idx][1]:.24, w:cells[idx]?cells[idx][2]:.68, rot:0, st:0})),
    sel: Math.max(0, its.length-1),
    editLook: (opt && opt.editLook != null) ? opt.editLook : null,
    sg: (opt&&opt.sg)||'', sty: (opt&&opt.sty)||''
  };
  return DIY_PIN.board;
}
function boardIsDark(hex){
  const h=(hex||'#FFFFFF').replace('#','');
  const r=parseInt(h.substr(0,2),16), gg=parseInt(h.substr(2,2),16), b=parseInt(h.substr(4,2),16);
  return (0.299*r+0.587*gg+0.114*b)/255 < 0.55;
}
function boardStrokeFx(st, bg){
  if(!st) return '';
  const off = st===1?1:(st===2?2:3.4);
  const c = boardIsDark(bg) ? 'rgba(255,255,255,.92)' : 'rgba(26,26,26,.55)';
  const arr=[];
  for(let a=0;a<8;a++){ const rad=a*Math.PI/4, dx=Math.cos(rad)*off, dy=Math.sin(rad)*off;
    arr.push(`drop-shadow(${dx.toFixed(2)}px ${dy.toFixed(2)}px 0 ${c})`); }
  return `filter:${arr.join(' ')}`;
}
function diyTagLabel(bd){
  const a = bd.sg ? bd.sg+'季' : '';
  return [a, bd.sty].filter(Boolean).join(' · ') || '打标';
}
function diyTagPanel(){
  const bd = boardInit();
  openSheet(`
    <div class="sh-h">这套打标</div>
    <p class="msave" style="margin:0 0 8px">季节和风格会跟着这套一起存进「我的套装」，用来筛选。</p>
    <div class="dyfilt" style="flex-wrap:wrap;overflow:visible">
      ${DIY_SG.map(g=>`<button class="chip slim${bd.sg===g?' on':''}" data-act="diytag" data-t="sg" data-v="${g}">${g}</button>`).join('')}
    </div>
    <div class="dyfilt" style="flex-wrap:wrap;overflow:visible;margin-top:9px">
      ${ITEM_STY.map(v=>`<button class="chip slim${bd.sty===v?' on':''}" data-act="diytag" data-t="sty" data-v="${v}">${v}</button>`).join('')}
    </div>
    <div class="dyft"><button class="btn ghost" data-act="diytagclose">收起</button></div>`);
}
function renderDiyBoard(b){
  const bd = boardInit();
  const sel = bd.sel|0;
  b.innerHTML = `
    ${bd.editLook != null && LOOKS[bd.editLook] ? `<p class="dyhint" style="margin:0 0 8px">正在改：${esc(LOOKS[bd.editLook].t||'刚存的那套')} · 点「存这张」覆盖它，直接退出就保持原样</p>` : ''}
    <div class="dyfilt">
      <span class="chip slim on">这套 ${bd.items.length} 件</span>
      <button class="chip slim" data-act="diyadd">＋ 添加单品</button>
      <button class="chip slim${(bd.sg||bd.sty)?' on':''}" data-act="diytagopen">${diyTagLabel(bd)}</button>
    </div>
    <div class="dcanvas" id="diyCanvas" style="background:${bd.bg}">
      ${bd.items.map((it,idx)=>{
        const s = idx===sel;
        return `<div class="dlayer${s?' sel':''}" data-i="${idx}" style="left:${(it.x*100).toFixed(2)}%;top:${(it.y/1.3333*100).toFixed(2)}%;width:${(it.w*100).toFixed(2)}%${it.rot?';transform:rotate('+it.rot+'deg)':''}">
          <img src="${it.img}" alt="" draggable="false" style="${boardStrokeFx(it.st, bd.bg)}">
          ${s?`<b class="dlx" data-act="dydel" data-i="${idx}">×</b><b class="dlrs" title="缩放"></b><b class="dlrr" title="旋转"></b>`:''}
        </div>`;}).join('')}
    </div>
    <div class="dbgs">
      ${BOARD_BGS.map(c=>`<button class="dbg${bd.bg===c?' on':''}" data-act="diybg" data-c="${c}" style="background:${c}"></button>`).join('')}
      <span class="dbglab">底色</span>
      <span class="dbglab" style="margin-left:6px">描边</span>
      ${['无','细','中','粗'].map((t,n)=>`<button class="chip slim${((bd.items[sel]&&bd.items[sel].st)||0)===n?' on':''}" data-act="diyst" data-n="${n}">${t}</button>`).join('')}
    </div>
    <div class="dyft"><button class="btn ghost" data-act="diytab" data-s="slider">回滑轨</button><button class="btn" data-act="diyshot">存这张</button></div>`;
  setTimeout(diyApplyCut, 0);
}

/* ---------- 我的套装（两列等宽拼贴卡）---------- */
function diyCover(its){
  /* 卡面 = 方形白块，结构位均匀铺满：1 件居中、2 件一上一下、3~4 件两列均分、5 件以上两列多行 */
  const by = {外套:[],上装:[],下装:[],鞋包:[]};
  (its||[]).forEach(x=>{
    const k = catOf(x);
    if(k==='外套') by.外套.push(x);
    else if(['T恤','衬衫','针织','吊带'].indexOf(k)>=0) by.上装.push(x);
    else if(['裤装','裙子','连衣裙'].indexOf(k)>=0) by.下装.push(x);
    else by.鞋包.push(x);
  });
  const list = ['外套','上装','下装','鞋包'].map(k=>by[k][0]).filter(x=>x&&x.img);
  const n = list.length;
  /* 统一「D · 人台式错落」：四角摆，跟画板坐标同源，套数多了每张卡结构也一致 */
  let cells = [];
  if(n===1) cells = [[10,10,80,80]];
  else if(n===2) cells = [[1,7,48,86],[51,7,48,86]];
  else if(n===3) cells = [[2,3,48,48],[51,4,47,47],[6,45,88,52]];
  else cells = [[2,2,47,47],[51,3,47,47],[3,45,45,53],[52,50,44,48]];
  let out = '';
  list.forEach((it,i)=>{
    const p = cells[i] || [2,2,46,46];
    out += `<div class="dmp" style="left:${p[0]}%;top:${p[1]}%;width:${p[2]}%;height:${p[3]}%"><img src="${it.img}" alt=""></div>`;
  });
  return `<div class="dcov">${out}</div>`;
}
function diyStyNorm(v){
  /* 风格标签归一：库里写法不统一（优雅知性 / 知性优雅），筛选时并成同一档 */
  const t = (v||'').trim(); if(!t) return '';
  if(/优雅|知性|文艺|复古/.test(t)) return '优雅知性';
  if(/酷|帅|机能|街头/.test(t)) return '时尚酷感';
  if(/休闲|日常|通勤/.test(t)) return '休闲日常';
  if(/甜|柔和|温柔/.test(t)) return '甜美柔和';
  return t;
}
function renderDiyLib(b){
  const all = LOOKS.slice().reverse();
  const favOnly = !!S.diyFav;
  const styF = S.diyStyF || '';
  let list = all.filter(l => (!favOnly || l.fav) && (!styF || diyStyNorm(l.sty)===styF));
  const stys = [];
  all.forEach(l=>{ const nk = diyStyNorm(l.sty); if(nk && stys.indexOf(nk)<0) stys.push(nk); });
  b.innerHTML = `
    <div class="dyfilt">
      <button class="chip${styF?'':' on'}" data-act="diyfil" data-s="">全部 ${all.length}</button>
      ${stys.slice(0,3).map(s=>`<button class="chip${styF===s?' on':''}" data-act="diyfil" data-s="${esc(s)}">${esc(s)}</button>`).join('')}
      <button class="chip slim${favOnly?' on':''}" data-act="diyfavf">♡ 只看收藏</button>
    </div>
    <div class="dgrid">${list.length ? list.map(l=>{
      const li = LOOKS.indexOf(l);
      const its = (l.ids||[]).map(r=>itemById(r)).filter(Boolean);
      return `<div class="dcard" data-li="${li}">
        <div data-act="libopen" data-i="${li}">${diyCover(its)}</div>
        <div class="dcmeta"><b>${esc(l.t||'这套')}</b><em>${its.length} 件${l.sty?' · '+esc(l.sty):''}${l.fav?' · ★':''}</em></div>
        <div class="dcacts">
          <button class="mini star${l.fav?' on':''}" data-act="libfav" data-i="${li}">${l.fav?'★':'☆'}</button>
          <button class="mini" data-act="libplan" data-i="${li}">排期</button>
          <button class="mini ghost" data-act="libdel" data-i="${li}">删</button>
        </div>
      </div>`;}).join('')
      : `<div class="empty">${favOnly?'收藏夹还空着。':'这个筛选下还没有套装。'}</div>`}</div>
    <div class="dyft"><button class="btn ghost" data-act="libnew">＋ 新建一套</button></div>
    <p class="dyhint">轻点看详情，长按直接排期；改过的显示你存的拼贴，没改过的按预设排版铺。</p>`;
  setTimeout(diyLibCovers, 0);
}

/* ---------- 画板拖动 / 缩放 / 旋转 ---------- */
const soft = (v, lo, hi)=> v < lo ? lo - (lo - v) * 0.2 : (v > hi ? hi + (v - hi) * 0.2 : v);
document.addEventListener('pointerdown', e=>{
  let ly = e.target.closest && e.target.closest('.dlayer');
  if(!ly || !DIY_PIN.board) return;
  if(e.target.classList.contains('dlx')) return;
  const bd = DIY_PIN.board;
  let idx = +ly.dataset.i;
  const it = bd.items[idx]; if(!it) return;
  e.preventDefault();
  const isScale = e.target.classList.contains('dlrs');
  const isRot = e.target.classList.contains('dlrr');
  /* 点哪件，哪件就提到最上层（数组末尾＝最后绘制） */
  const wasSel = (bd.sel === idx);
  if(idx !== bd.items.length - 1){
    bd.items.splice(idx, 1);
    bd.items.push(it);
    idx = bd.items.length - 1;
    bd.sel = idx;
    renderDiyBody();
    const sc0 = document.getElementById('diyCanvas');
    ly = sc0 ? sc0.querySelector('.dlayer[data-i="' + idx + '"]') : null;
    if(!ly) return;
  }else if(!wasSel){
    bd.sel = idx;
    renderDiyBody();
    const sc0 = document.getElementById('diyCanvas');
    ly = sc0 ? sc0.querySelector('.dlayer[data-i="' + idx + '"]') : null;
    if(!ly) return;
  }
  const sc = document.getElementById('diyCanvas');
  if(!sc) return;
  /* 抓住指针：手指拖出画布边界再抬起，up 也收得到，不会卡在跟手状态 */
  try{ ly.setPointerCapture(e.pointerId); }catch(_){}
  const rect = sc.getBoundingClientRect();
  const sx = e.clientX, sy = e.clientY;
  const ox = it.x, oy = it.y, ow = it.w, orot = it.rot||0;
  const cx = rect.left + (it.x + it.w/2)*rect.width;
  const cy = rect.top + (it.y + it.w/2)/1.3333*rect.width;
  const a0 = Math.atan2(sy - cy, sx - cx);
  const move = ev=>{
    const dx = (ev.clientX - sx)/rect.width, dy = (ev.clientY - sy)/rect.width;
    if(isScale){
      /* 用拖拽位移的平均值，向右下放大、向左上缩小，两头对称 */
      const d = (dx + dy) / 2 * 1.3;
      it.w = Math.max(.10, Math.min(1.5, ow + d));
      ly.style.width = (it.w*100).toFixed(2) + '%';
    }else if(isRot){
      const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      it.rot = Math.round((orot + (a - a0)*180/Math.PI)/5)*5;
      ly.style.transform = 'rotate(' + it.rot + 'deg)';
    }else{
      /* 边界不再是撞墙：越界只走 20%，松手再弹回 */
      it.x = soft(ox + dx, -.3, .95);
      it.y = soft(oy + dy, -.3, 1.3);
      ly.style.left = (it.x*100).toFixed(2) + '%';
      ly.style.top = (it.y/1.3333*100).toFixed(2) + '%';
    }
  };
  const unbind = ()=>{
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', cancel);
  };
  const up = ()=>{
    unbind();
    /* 越界了就弹回边界内（只回位，不加惯性/弹簧） */
    const nx = Math.max(-.3, Math.min(.95, it.x));
    const ny = Math.max(-.3, Math.min(1.3, it.y));
    if(nx !== it.x || ny !== it.y){
      it.x = nx; it.y = ny;
      ly.style.transition = 'left .18s cubic-bezier(.2,.9,.3,1),top .18s cubic-bezier(.2,.9,.3,1)';
      ly.style.left = (nx*100).toFixed(2) + '%';
      ly.style.top = (ny/1.3333*100).toFixed(2) + '%';
      setTimeout(()=>{ ly.style.transition = ''; }, 240);
    }
    DIY_PIN.boardDirty = true;
  };
  const cancel = ()=>{
    /* 浏览器中途接管指针（滚动/系统手势）：回退到按下时的样子，不算改过 */
    unbind();
    ly.style.transition = '';
    it.x = ox; it.y = oy; it.w = ow; it.rot = orot;
    ly.style.left = (ox*100).toFixed(2) + '%';
    ly.style.top = (oy/1.3333*100).toFixed(2) + '%';
    ly.style.width = (ow*100).toFixed(2) + '%';
    ly.style.transform = orot ? 'rotate(' + orot + 'deg)' : '';
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', cancel);
}, {passive:false});

/* ---------- 加单品：从库里再挑一件铺到画板 ---------- */
function diyAddPanel(){
  const bd = boardInit();
  const on = bd.items.map(x=>x.i);
  const fSg = S.diyAddSg || '', fCat = S.diyAddCat || '';
  const CATS = [['','全部'],['外套','外套'],['上装','上装'],['下装','下装'],['鞋包','鞋包']];
  const catOf2 = x=>{
    const k = catOf(x);
    if(k==='外套') return '外套';
    if(['T恤','衬衫','针织','吊带'].indexOf(k)>=0) return '上装';
    if(['裤装','裙子'].indexOf(k)>=0) return '下装';
    return '鞋包';
  };
  const all = pool().filter(x=>x.img && on.indexOf(x.i)<0)
    .filter(x=>{
      if(fCat && catOf2(x)!==fCat) return false;
      if(fSg){
        const gs = fSg==='春秋' ? ['春','秋'] : [fSg];
        if(!(seFree(x) || (x.sg||[]).some(g=>gs.indexOf(g)>=0))) return false;
      }
      return true;
    }).slice(0, 80);
  openSheet(`
    <div class="sh-h">再加一件</div>
    <div class="dyfilt" style="flex-wrap:wrap;overflow:visible;gap:7px;margin-bottom:9px">
      ${[['','全部季节'],['春秋','春秋'],['春','春'],['夏','夏'],['秋','秋'],['冬','冬']].map(([v,n])=>
        `<button class="chip slim${fSg===v?' on':''}" data-act="diyaddf" data-t="sg" data-v="${v}">${n}</button>`).join('')}
    </div>
    <div class="dyfilt" style="flex-wrap:wrap;overflow:visible;gap:7px;margin-bottom:11px">
      ${CATS.map(([v,n])=>`<button class="chip slim${fCat===v?' on':''}" data-act="diyaddf" data-t="cat" data-v="${v}">${n}</button>`).join('')}
      <em class="dmade">${all.length} 件可选</em>
    </div>
    <div class="dyaddgrid">
      ${all.map(x=>`<button class="dyaddc" data-act="diyaddok" data-i="${x.i}"><span><img src="${x.img}" alt=""></span><em>${(x.n||x.c||'').slice(0,8)}</em></button>`).join('') || '<div class="empty">这个筛选下没有能加的件</div>'}
    </div>`);
}
function diyReflow(bd){
  const cells = diyBoardLayout(bd.items.length);
  bd.items.forEach((it,idx)=>{
    const c = cells[idx]; if(!c) return;
    it.x=c[0]; it.y=c[1]; it.w=c[2]; it.rot=0;
  });
  bd.sel = Math.max(0, bd.items.length-1);
}
function diyAddOne(code){
  const it = itemById(code); if(!it || !it.img) return;
  const bd = boardInit();
  bd.items.push({i:it.i, img:it.img, k:catOf(it), x:.16, y:.24, w:.68, rot:0, st:0});
  diyReflow(bd);
  DIY_PIN.board = bd;
  closeSheet(); renderDiyBody();
  toast('加进来了 · 拖一拖摆位置');
}

/* ---------- 存图：canvas 合成（含旋转）→ IndexedDB → LOOKS.collage ---------- */
function diyShot(){
  const bd = boardInit();
  if(!bd.items.length){ toast('画布还是空的'); return; }
  Promise.all(bd.items.map(it=>diyCut(it.img))).then(()=>diyShotNow(bd));
}
function diyShotNow(bd){
  const W = 900, H = 1200;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = bd.bg; g.fillRect(0,0,W,H);
  let done = 0;
  const total = bd.items.length;
  bd.items.forEach(it=>{
    const im = new Image();
    im.onload = ()=>{
      const box = it.w*W, cx = it.x*W + box/2, cy = it.y*W + box/2;
      const k = Math.min(box/im.width, box/im.height);
      const dw = im.width*k, dh = im.height*k;
      g.save();
      g.translate(cx, cy);
      if(it.rot) g.rotate(it.rot*Math.PI/180);
      g.drawImage(im, -dw/2, -dh/2, dw, dh);
      g.restore();
      if(++done===total) finish();
    };
    im.onerror = ()=>{ if(++done===total) finish(); };
    im.src = DIY_CUT[it.img] || it.img;
  });
  function finish(){
    const url = cv.toDataURL('image/jpeg', 0.85);
    const key = 'col_' + Date.now();
    const cur = diyCur();
    const ids = Object.keys(cur).map(k=>cur[k]&&cur[k].i).filter(Boolean);
    bd.items.forEach(x=>{ if(ids.indexOf(x.i)<0) ids.push(x.i); });
    const sorted = ids.slice().sort().join(',');
    /* 从「存这一套」进来的：覆盖那一条，不新增记录 */
    let li = (bd.editLook != null && LOOKS[bd.editLook]) ? bd.editLook : LOOKS.findIndex(l=>(l.ids||[]).slice().sort().join(',')===sorted);
    if(li<0){
      LOOKS.push({t:todayStr().slice(5)+' DIY 拼贴', ids:ids, sty:bd.sty||'', src:'拼贴', at:Date.now(), fav:1});
      li = LOOKS.length-1;
    }else{
      LOOKS[li].ids = ids.slice();
      LOOKS[li].fav = 1;
      if(bd.sty) LOOKS[li].sty = bd.sty;
    }
    bd.editLook = null;
    DIY_PIN.editLook = null;
    if(bd.sg) LOOKS[li].sgv = bd.sg;
    LOOKS[li].collage = {key:key, w:9, h:12, at:Date.now()};
    const ok = saveLooks();
    Promise.resolve().then(()=>idbPut(key, url)).then(()=>{
      if(!ok) toast('拼图存下了，但套装列表没写进本地');
      else toast('存好一张 · 已进收藏夹');
      S.diyTab = 'lib'; renderDiy();
    }).catch(()=>toast('拼图没存进手机仓库'));
  }
}

/* ---------- 骰子：把没钉住的行按推荐重新配一套（钉住的行当锚点）---------- */
function diyClFam(v){
  const t = (v||'') + '';
  if(!t) return '';
  if(/黑|炭/.test(t)) return '黑';
  if(/灰|银/.test(t)) return '灰';
  if(/白|米|奶|杏|象牙|燕麦/.test(t)) return '浅';
  if(/驼|棕|咖|卡其|褐|焦糖/.test(t)) return '棕';
  if(/红|橘|橙|黄|金/.test(t)) return '暖';
  if(/蓝|绿|青|紫/.test(t)) return '冷';
  if(/粉/.test(t)) return '粉';
  return '';
}
function diyRoll(){
  const cur = diyCur();
  const anchorSty = {}, anchorCl = {};
  DIY_PROPS.forEach(p=>{
    if(!DIY_PIN.pin[p.key]) return;
    const it = cur[p.key]; if(!it) return;
    [sty1Of(it), sty2Of(it)].forEach(v=>{ if(v) anchorSty[v]=1; });
    const cf = diyClFam(it.cl); if(cf) anchorCl[cf]=1;
  });
  const tags = lookTags();
  const NEUT = {黑:1, 灰:1, 浅:1};   /* 中性色互搭的桥 */
  let moved = 0;
  DIY_PROPS.forEach(p=>{
    if(DIY_PIN.pin[p.key]) return;
    const all = diyPool(p.cats);
    if(all.length < 2) return;
    const curId = cur[p.key] && cur[p.key].i;
    const scored = all.filter(x=>x.i!==curId).map(x=>{
      let sc = 0;
      if(sty1Of(x) in anchorSty) sc += 4;
      else if(sty2Of(x) in anchorSty) sc += 2;
      (x.se||[]).forEach(g=>{ if(tags.indexOf(g)>=0) sc += 1.6; });
      /* 跟钉住的件颜色搭得上：同色系 +1.6，中性色之间 +1.2 */
      const cf = diyClFam(x.cl);
      if(cf && anchorCl[cf]) sc += 1.6;
      else if(cf && NEUT[cf] && Object.keys(anchorCl).some(k=>NEUT[k])) sc += 1.2;
      const wv = Number(x.w);
      if(isFinite(wv)) sc += Math.min(3, wv*0.4);
      if(x.s==='后悔'||x.s==='不喜欢') sc -= 2.5;
      return {sc, x};
    }).sort((a,b)=>b.sc-a.sc);
    if(!scored.length) return;
    /* 前 3 名里带一点随机，避免每次点都固定跳到同一件 */
    const top = scored.slice(0, 3);
    const r = Math.random();
    let pick = top[0];
    if(top.length > 1 && r > 0.62) pick = top[1];
    if(top.length > 2 && r > 0.88) pick = top[2];
    const best = pick.x;
    const idx = all.findIndex(a=>a.i===best.i);
    if(idx>=0){ DIY_PIN.idx[p.key] = idx; moved++; }
  });
  if(DIY_PIN.board) DIY_PIN.board = null;
  DIY_PIN.scroll = null;
  DIY_PIN.scrollReset = true;
  renderDiyBody();
  toast(moved ? ('重新配了 ' + moved + ' 行' + (Object.keys(anchorSty).length?' · 钉住的没动':'')) : '这行没有可换的件');
}

/* ---------- 预设封面模板（D 式）：四角错落，1:1，白底 ---------- */
function diyTplCanvas(its, cb){
  const N = 1024;
  const slots = its.length >= 4 ? [[0.02,0.02,0.47,0.47],[0.51,0.03,0.47,0.47],[0.03,0.45,0.45,0.53],[0.52,0.50,0.44,0.48]]
    : its.length === 3 ? [[0.02,0.03,0.48,0.48],[0.51,0.04,0.47,0.47],[0.06,0.45,0.88,0.52]]
    : its.length === 2 ? [[0.01,0.07,0.48,0.86],[0.51,0.07,0.48,0.86]]
    : [[0.10,0.10,0.80,0.80]];
  const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, N, N);
  let left = Math.min(its.length, 4), done = false;
  const finish = ()=>{ if(done) return; done = true; try{ cb(cv.toDataURL('image/jpeg', 0.86)); }catch(_){ cb(''); } };
  if(!left){ finish(); return; }
  its.slice(0, 4).forEach((it, i)=>{
    const s = slots[i] || slots[slots.length - 1];
    const bx = s[0]*N, by = s[1]*N, bw = s[2]*N, bh = s[3]*N;
    const im = new Image();
    im.onload = ()=>{
      const k = Math.min(bw/im.width, bh/im.height);
      const w = im.width*k, h = im.height*k;
      g.drawImage(im, bx + (bw - w)/2, by + (bh - h)/2, w, h);
      if(--left === 0) finish();
    };
    im.onerror = ()=>{ if(--left === 0) finish(); };
    im.src = DIY_CUT[it.img] || it.img;
  });
}
function diyTplCover(its, cb){
  diyTplCanvas(its, url=>{
    if(!url){ cb(''); return; }
    const key = 'tpl_' + Date.now();
    Promise.resolve().then(()=>idbPut(key, url)).then(()=>cb(key)).catch(()=>cb(''));
  });
}

/* ---------- 存这一套：先存档（带预设封面）→ 再进画板继续拼 ---------- */
function diySaveLook(){
  const cur = diyCur();
  const ids = Object.keys(cur).map(k=>cur[k]&&cur[k].i).filter(Boolean);
  if(ids.length < 2){ toast('至少两件才能存成一套'); return; }
  const sorted = ids.slice().sort().join(',');
  if(LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===sorted)){ toast('穿搭库里已有这套'); return; }
  const an = cur['上装'] || cur['下装'] || cur['外套'] || {};
  const its = DIY_PROPS.map(p=>cur[p.key]).filter(Boolean);
  LOOKS.push({t:todayStr().slice(5)+' DIY 手滑', ids:ids, sty:(sty1Of(an)||''), src:'手滑', at:Date.now()});
  const li = LOOKS.length - 1;
  if(!saveLooks()){ LOOKS.pop(); toast('没存进去：手机本地空间满了'); return; }
  /* 预设封面异步补上，不挡她进画板 */
  diyTplCover(its, key=>{
    if(!key || !LOOKS[li]) return;
    LOOKS[li].tcov = {key:key, w:1, h:1, at:Date.now()};
    saveLooks();
  });
  DIY_PIN.editLook = li;
  diyBoardFrom(ids, {sty:sty1Of(an)||'', editLook:li});
  toast('已存进收藏夹 · 要改就在画板上改，存这张会覆盖它');
  S.diyTab = 'board'; renderDiy();
}

/* 我的套装卡面：有拼贴就用拼贴，没有就结构位拼贴 */
function diyLibCovers(){
  (LOOKS||[]).forEach(l=>{
    const kk = (l.collage && l.collage.key) || (l.tcov && l.tcov.key) || '';
    if(!kk) return;
    const isTpl = !(l.collage && l.collage.key);
    idbGet(kk).then(url=>{
      if(!url) return;
      const cards = document.querySelectorAll('.dcard');
      cards.forEach(c=>{
        const li = +c.dataset.li;
        if(LOOKS[li] !== l) return;
        const cov = c.querySelector('.dcov');
        if(cov) cov.innerHTML = '<img src="'+url+'" alt="" style="width:100%;height:100%;object-fit:'+(isTpl?'cover':'cover')+'">';
      });
    }).catch(()=>{});
  });
}

/* ===== 60_buy.js · 买不买：待购清单与深度决策 ===== */
/* ---------- 买不买：待购清单 + 深度决策 ---------- */
const LS_WISH='wardrobe_wish_v1', LS_DEC='wardrobe_dec_v1';
let WISH = lsGet(LS_WISH, []);

let DEC  = lsGet(LS_DEC, []);
const LS_WISH_SEED='wardrobe_wish_seed_v1';
const SEED_WISH = [];
/* ---------- 飞书 Base 全量待购（构建时注入，见 work_tmp/wish_base.json） ----------
   App 读不到 Base，所以构建时把 Base 的 29 条打进包里，按 record_id 幂等合并进本地 WISH：
   Base 的字段（状态/备注/价格/加入日期/灵感关联）以 Base 为准覆盖，本地的照片和 inss 保留。 */
const WISH_BASE = __WISH_BASE__;
const WISH_BASE_ON = !!(WISH_BASE && WISH_BASE.items && WISH_BASE.items.length);
if(WISH_BASE_ON){
  const _wb = WISH_BASE.items;
  const _old = {}; WISH.forEach(w=>{ if(w.rid) _old[w.rid] = w; });
  const _inBase = {};
  const _merged = _wb.map(b=>{
    _inBase[b.rid] = 1;
    const o = _old[b.rid] || {};
    return {
      id: o.id || ('b' + String(b.rid).slice(-6)),
      rid: b.rid,
      nm: b.nm, cat: b.cat, cl: b.cl, mt: b.mt, url: b.url || '',
      price: b.price, times: b.times, why: b.why,
      st: b.st, dt: b.dt, bg: b.bg || '',
      inspT: b.inspT || o.inspT || '',
      inspPh: b.inspPh || o.inspPh || '',
      ph: o.ph || '',
      inss: (o.inss && o.inss.length) ? o.inss : ((SEED_WISH.filter(x=>x.nm===b.nm)[0]||{}).inss||[]),
      _base: 1
    };
  });
  /* 本地新加、Base 里还没有的（rid 为空或对不上），原样留在后面 */
  const _localOnly = WISH.filter(w=>!(w.rid && _inBase[w.rid]));
  WISH = _merged.concat(_localOnly);
  const _k = 'wardrobe_wish_sync_v1', _tag = WISH_BASE.at + '_' + WISH_BASE.n;
  if(lsGet(_k, '') !== _tag){ saveWish(); try{ lsSet(_k, _tag); }catch(e){} }
}
const SEED_WISH_V=lsGet(LS_WISH_SEED,'');
if(!WISH_BASE_ON && SEED_WISH_V!=='v2'){
  const add=[];
  if(!SEED_WISH_V) WISH = SEED_WISH.concat(WISH);
  add.forEach(n=>{ if(!WISH.some(w=>w.id===n.id)) WISH.unshift(n); });
  saveWish(); try{ lsSet(LS_WISH_SEED,'v2'); }catch(e){}
}
if(!WISH_BASE_ON && lsGet('wardrobe_wish_patch','')!=='v3'){ const t=WISH.find(w=>w.id==='ws2'); if(t){ t.st='不买'; t.why='¥469，2026-12-17 决定不买：风格不算特别喜欢，柜里能搭的少'; saveWish(); } try{ lsSet('wardrobe_wish_patch','v3'); }catch(e){} }
/* 待购里的图同样是过期外链，按 token 换回种子内嵌图 */
(()=>{
  const M = {};
  SEED_WISH.forEach(w=>{ if(w.ph && w._tk) M[w._tk]=w.ph; (w.inss||[]).forEach(l=>{ if(l._tk && l.ph) M[l._tk]=l.ph; }); });
  const fx = u => {
    if(!u || typeof u !== 'string') return '';
    if(/^data:image\//.test(u)) return u;
    return M[String(u).split('?')[0].split('/').pop()] || '';
  };
  let ch = false;
  WISH.forEach(w=>{
    const np = fx(w.ph); if(np !== (w.ph||'')){ w.ph = np; ch = true; }
    const ni = fx(w.inspPh); if(ni !== (w.inspPh||'')){ w.inspPh = ni; ch = true; }
    if(Array.isArray(w.inss)){ const a = w.inss.map(l=>{ const p = fx(l.ph); if(p !== (l.ph||'')){ ch = true; l.ph = p; } return l; }).filter(l=>l.ph); if(a.length !== w.inss.length) ch = true; w.inss = a; }
  });
  if(ch) saveWish();
})();
function saveWish(){ try{ lsSet(LS_WISH, WISH); }catch(e){ alert('本地存满了'); } }
function saveDEC(){ try{ lsSet(LS_DEC, DEC); }catch(e){} }
function wishPics(w){
  return wishInspList(w).map(l=>l&&l.ph).filter(u=>u&&String(u).trim()&&!/^(undefined|null)$/.test(String(u).trim()));
}
function wishCover(w){
  const own = w && w.ph && String(w.ph).trim() && !/^(undefined|null)$/.test(String(w.ph).trim());
  if(own) return w.ph;
  const ps = wishPics(w);
  return ps.length ? ps[0] : '';
}
function wishExtra(w){
  const c = wishCover(w), ps = wishPics(w);
  const rest = ps.filter(u=>u!==c);
  return rest.length ? rest[0] : '';
}
function wishInspList(w){
  const a = (w && w.inss) ? w.inss.slice() : [];
  if(!a.length && w && w.inspPh && w.inspT) a.push({t:w.inspT, ph:w.inspPh});
  return a;
}
function wishLinkInsp(w, it){
  w.inss = wishInspList(w);
  if(it.ph && w.inss.some(l=>l.ph===it.ph)) return false;
  w.inss.push({t:it.t||'', ph:it.ph||''});
  w.inspT = w.inspT || it.t || '';
  w.inspPh = w.inspPh || it.ph || '';
  saveWish();
  return true;
}
function wishLive(){ return WISH.filter(w=>!(w.st==='已买'||w.st==='不买'||w.st==='放弃')); }
/* 2026-12-26：她实机的收纳盒里有重复条目（历史多次录入/回写留下的），
   而且同一件会既挂在「已买」又挂在「没买」。渲染前按名称归一收一次：
   同一件只留"最终定论"——已买 > 不买 > 放弃，同状态取最新 dt。原始数据不动，只影响展示。 */
function wishKeyOf(w){
  return String((w && (w.nm || w.n || '')) || '').replace(/[\s　]+/g,'').replace(/[（）()【】\[\]·,，。;；:：]/g,'').toLowerCase();
}
function wishDone(){
  const raw = WISH.filter(w=>w.st==='已买'||w.st==='不买'||w.st==='放弃');
  const RANK = {'已买':0,'不买':1,'放弃':2};
  const map = new Map();
  raw.forEach(w=>{
    const k = wishKeyOf(w) || ('#'+String(w.id||''));
    const prev = map.get(k);
    if(!prev){ map.set(k, w); return; }
    const pr = RANK[prev.st], nr = RANK[w.st];
    if((nr===undefined?9:nr) <= (pr===undefined?9:pr)) map.set(k, w);
  });
  raw.forEach(w=>{ /* 已买的永远优先于没买的那条 */
    const k = wishKeyOf(w);
    const cur = map.get(k);
    if(w.st==='已买' && cur && cur.st!=='已买') map.set(k, w);
  });
  return [...map.values()];
}

/* ---------- 待购清单 v2：临时规划在前、年度规划在后 ---------- */
/* 年度规划 = 预算位落在 12 格里；待定 / 计划外 / 空 一律算临时规划。
   2026-12-26 按她的话改：年度清单只放她与我逐格定下来的那 20 件，不许有杂音。
   没有 bg 的（本机手加、还没进 Base）退回旧规则：有灵感来源算临时。 */
const GRID_SLOTS=['夏·外套','夏·上装','夏·下装','夏·连衣裙','春秋·外套','春秋·上装','春秋·下装','冬·外套','冬·上装','冬·下装'];
function wishGridOf(w){ return String((w && (w.bg || w['预算位'])) || '').trim(); }
function wishIsTemp(w){
  if(!w) return true;
  const bg = wishGridOf(w);
  if(bg) return GRID_SLOTS.indexOf(bg) < 0;
  /* Base 已接管待购清单：没有预算位 = 没进 12 格 = 临时（本地孤儿老数据也走这条，别再混进年度） */
  if(typeof WISH_BASE_ON!=='undefined' && WISH_BASE_ON) return true;
  return !!(wishInspList(w).length || (w.inspT && String(w.inspT).trim()));
}
const WSEASONS = ['夏','春秋','冬'];
function wishSeasonOf(w){ const bg = wishGridOf(w); if(!bg) return ''; const p = String(bg).split('·')[0]; return WSEASONS.indexOf(p)>=0 ? p : ''; }
function wishDays(w){
  const t = w && w.dt ? Date.parse(w.dt) : NaN;
  if(isNaN(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}
function wishCoverHtml(w){
  const c = wishCover(w);
  return c ? `<img class="wcv" src="${c}" alt="">` : `<span class="wcv">${esc((w.cat||'待').slice(0,1))}</span>`;
}
function wlCard(w){
  const i = WISH.indexOf(w), days = wishDays(w), temp = wishIsTemp(w);
  const deep = temp && days >= 60;
  const dust = temp && days >= 30 && days < 60;
  if(deep) return `<div class="wcard deep" data-act="wishopen" data-i="${i}">
      ${wishCoverHtml(w)}
      <div class="wcbody"><div class="wc1"><span class="n">${esc(w.nm||'未命名')}</span><span class="p">挂了 ${days} 天</span></div></div>
    </div>`;
  const tags = [];
  if(w.cl) tags.push(`<span class="wtag">${esc(w.cl)}</span>`);
  if(w.mt) tags.push(`<span class="wtag">${esc(w.mt)}</span>`);
  if(temp){ const l = wishInspList(w)[0]; if(l && l.t) tags.push(`<span class="wtag insp">灵感 · ${esc(String(l.t).slice(0,12))}</span>`); }
  else if(w.cat) tags.push(`<span class="wtag">${esc(w.cat)}</span>`);
  const price = w.price ? `<span class="p">¥${esc(String(w.price))}</span>` : `<span class="p no">未填价</span>`;
  const head = dust ? `<span class="wdustb">挂了 ${days} 天</span>` : '';
  const age = dust ? '' : `<div class="wage">挂了 ${days} 天</div>`;
  const ask = dust ? `<div class="wask"><span>还想要吗？</span><span class="a go" data-act="wpush" data-i="${i}">推进</span><span class="a warn" data-act="wcut" data-i="${i}">撤掉</span></div>` : '';
  return `<div class="wcard${dust?' dust':''}"${dust?'':` data-act="wishopen" data-i="${i}"`}>
    ${wishCoverHtml(w)}
    <div class="wcbody">
      <div class="wc1"><span class="n">${esc(w.nm||'未命名')}</span>${price}</div>
      <div class="wc2">${head}${tags.join('')}</div>
      ${age}${ask}
    </div></div>`;
}
function wlBoxRow(w, kind){
  const i = WISH.indexOf(w);
  const why = String(w.note||w.why||'').trim();
  const sub = [w.cl, w.mt, w.dt].filter(Boolean).join(' · ') || (w.cat||'');
  const tag = kind==='buy'
    ? `<span class="tagx buy">已买${w.price?' ¥'+esc(String(w.price)):''}</span>`
    : `<span class="tagx no">${esc(w.st||'不买')}</span>`;
  let lk = '';
  if(w.link){ const it = itemById(w.link); if(it) lk = `<span class="lnk">↔ ${esc(it.c)} ${esc((it.n||'').slice(0,12))}</span>`; }
  /* 左滑露出「关联 / 删除」，行本身照旧点开详情 */
  return `<div class="wslide">
    <div class="wacts">
      <button class="wa lk${w.link?' on':''}" data-act="wboxlink" data-i="${i}">${w.link?'改挂':'关联'}</button>
      <button class="wa del" data-act="wdel" data-i="${i}">删除</button>
    </div>
    <div class="wrow2" data-act="wishopen" data-i="${i}">
      <span class="wcv" style="width:36px;height:36px;flex:0 0 36px;font-size:11px">${esc((w.cat||'待').slice(0,1))}</span>
      <div class="t"><b>${esc(w.nm||'未命名')}</b><i>${esc(why||sub)}</i>${lk}</div>
      ${tag}</div>
  </div>`;
}

/* ---------------- 收纳盒行：微信式左滑 ---------------- */
function closeWSlides(except){
  document.querySelectorAll('.wslide.open').forEach(el=>{
    if(except && el === except) return;
    el.classList.remove('open');
    const row = el.querySelector('.wrow2');
    if(row) row.style.transform = '';
  });
}
function bindWishSlide(){
  document.querySelectorAll('.wslide').forEach(el=>{
    if(el._wsl) return; el._wsl = 1;
    const W = 118;
    let x0 = 0, y0 = 0, dx = 0, lock = null;
    el.addEventListener('touchstart', e=>{
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; lock = null;
    }, { passive:true });
    el.addEventListener('touchmove', e=>{
      const t = e.touches[0]; const mx = t.clientX - x0, my = t.clientY - y0;
      if(lock === null && (Math.abs(mx) > 7 || Math.abs(my) > 7)) lock = Math.abs(mx) > Math.abs(my) + 2 ? 'h' : 'v';
      if(lock !== 'h') return;
      if(e.cancelable) e.preventDefault();
      dx = Math.max(-W, Math.min(0, mx));
      const row = el.querySelector('.wrow2');
      /* 拖动阶段不许带 transition，否则行比手指慢 .18s；松手再恢复，弹回才有动画 */
      if(row && row.style.transition !== 'none') row.style.transition = 'none';
      if(row) row.style.transform = 'translateX(' + dx + 'px)';
      el.classList.toggle('open', dx < -46);
    }, { passive:false });
    const fin = ()=>{
      const row = el.querySelector('.wrow2');
      const open = dx < -46;
      if(row){ row.style.transition = ''; row.style.transform = open ? 'translateX(-' + W + 'px)' : ''; }
      el.classList.toggle('open', open);
      if(open) closeWSlides(el);
    };
    el.addEventListener('touchend', fin);
    el.addEventListener('touchcancel', fin);
  });
}
/* 左滑打开时点行内容，不要顺带打开详情，只把它收回去 */
document.addEventListener('click', e=>{
  const s = e.target && e.target.closest ? e.target.closest('.wslide.open') : null;
  if(s && !e.target.closest('.wa')){ e.preventDefault(); e.stopPropagation(); closeWSlides(); }
}, true);

var WDEL = lsGet('wardrobe_wish_del_v1', []);  /* 收纳盒删除墓碑：导出/回写时按它删 Base 对应记录，否则下次同步会复活 */
function wishDel(i){
  const w = WISH[i]; if(!w) return;
  if(!confirm('从这份清单里删掉「' + (w.nm||'这条') + '」？衣橱里的单品不受影响。')) return;
  WDEL.unshift({id:w.id||'', rid:w.rid||w._base||'', nm:w.nm||'', at:todayStr()});
  lsSet('wardrobe_wish_del_v1', WDEL);
  WISH.splice(i, 1);
  saveWish();
  toast('已删掉这条');
  openWishBox();
}
function openWishLink(i){
  S.wLinkIdx = i;
  closeWSlides();
  openPicker('wlink');
}

function renderDecide(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const live = wishLive(), done = wishDone();
  const temps = live.filter(wishIsTemp), years = live.filter(w=>!wishIsTemp(w));
  const tab = S.wtab || 'temp';
  if(!Array.isArray(S.wcf)) S.wcf = [];
  const cf = S.wcf;
  const ss = S.wss || 'all';
  let poolAll = tab==='temp' ? temps : years;
  let pool = ss==='all' ? poolAll : poolAll.filter(w=> ss==='none' ? !wishSeasonOf(w) : wishSeasonOf(w)===ss);
  let shown = cf.length ? pool.filter(w=>cf.includes(w.cat)) : pool.slice();
  /* 自愈：有筛选却一件都不剩（多半是上次留下的隐形筛选），直接把它清掉，别让清单看起来空了 */
  if(!shown.length && poolAll.length){
    S.wcf = []; S.wss = 'all';
    pool = poolAll; shown = poolAll.slice();
    toast('原来的筛选把清单筛空了，已帮你清掉');
  }
  const ssCnt = {all:poolAll.length, none:poolAll.filter(w=>!wishSeasonOf(w)).length};
  WSEASONS.forEach(k=>{ ssCnt[k] = poolAll.filter(w=>wishSeasonOf(w)===k).length; });

  const normal=[], dust=[], deep=[];
  shown.forEach(w=>{
    const d = wishDays(w);
    if(tab==='temp' && d>=60) deep.push(w);
    else if(tab==='temp' && d>=30) dust.push(w);
    else normal.push(w);
  });
  const byDay = (a,c)=>wishDays(a)-wishDays(c);
  normal.sort(byDay); dust.sort(byDay); deep.sort(byDay);
  const listArr = normal.concat(dust);

  const cats = [...new Set(pool.map(w=>w.cat).filter(Boolean))];
  const priced = shown.filter(w=>w.price);
  const total = priced.reduce((t,w)=>t+(Number(w.price)||0),0);
  const bought = done.filter(w=>w.st==='已买');
  const rejected = done.filter(w=>w.st==='不买'||w.st==='放弃');
  const decs = DEC.slice().sort((x,y)=>(y.dt||'').localeCompare(x.dt||''));

  b.innerHTML = `
    <div class="insp-top"><div><span class="t">待购清单</span><span class="m">${live.length} 件想买</span></div>
      ${done.length?`<button class="boxchip" data-act="wboxopen"><span class="bxi">▣</span><span class="bxt"><b>收纳盒</b><em>${done.length} 件</em></span></button>`:''}</div>
    <div class="wtabs">
      <button class="wtab${tab==='temp'?' on':''}" data-act="wtabs" data-s="temp">临时规划 <b>${temps.length}</b></button>
      <button class="wtab${tab==='year'?' on':''}" data-act="wtabs" data-s="year">年度规划 <b>${years.length}</b></button>
    </div>
    ${cats.length>1?`<div class="wcf">
      <button class="${cf.length?'':'on'}" data-act="wcft" data-c="__all">全部</button>
      ${cats.map(c=>`<button class="${cf.includes(c)?'on':''}" data-act="wcft" data-c="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>`:''}
    ${WSEASONS.some(k=>ssCnt[k]>0)?`<div class="wssh"><span class="lab">季</span><button class="wssb${ss!=='all'?' on':''}" data-act="wssopen">${ss==='all'?'全部':(ss==='none'?'没定季':ss)}<em>▾</em></button></div>`:'<div style="height:4px"></div>'}
    ${S.wsOpen?`<div class="wssrow">
      <button class="${ss==='all'?'on':''}" data-act="wsst" data-s="all">全部 <b>${ssCnt.all}</b></button>
      ${WSEASONS.map(k=>`<button class="${ss===k?'on':''}" data-act="wsst" data-s="${k}">${k} <b>${ssCnt[k]}</b></button>`).join('')}
      ${ssCnt.none?`<button class="${ss==='none'?'on':''}" data-act="wsst" data-s="none">没定季 <b>${ssCnt.none}</b></button>`:''}
    </div>`:''}
    <div class="wsum">
      <span><b>${shown.length}</b> 件</span>
      ${priced.length?`<span>已填价 ${priced.length} 件 ¥${total}</span>`:`<span>都还没填价</span>`}
      ${tab==='temp' && (deep.length+dust.length)?`<span class="hot">${deep.length+dust.length} 件落灰</span>`:``}
      ${tab==='temp'?`<span>· 不占年度格</span>`:``}
    </div>
    ${listArr.length?`<div class="wlist">${listArr.map(wlCard).join('')}</div>`
      : `<div class="empty">${tab==='temp'?'灵感本里看到「就差这一件」的，点进来会挂在这儿。':'还没定年度要买什么。<br>定了的会长期挂在这儿，跨年不催。'}</div>`}
    ${deep.length?`<details class="wfold"><summary><span>落灰区 <b>${deep.length} 件</b> · 都超 60 天没动</span><span>▾</span></summary>
      <div class="bd">${deep.map(wlCard).join('')}</div></details>`:''}
    <div style="height:76px"></div>
    <div class="wfab"><button data-act="wishadd">＋ 加一件</button></div>`;
}

/* 待购：新增 */
function openWishAdd(inspI){
  S.wNew = true;
  S.wCat=''; S.wCl=''; S.wMt=''; S.wNm=''; S.wPrice=''; S.wUrl=''; S.wTimes=''; S.wWhy=''; S.wNote='';
  S.wInsp = (inspI!=null && INSP[inspI]) ? {t:INSP[inspI].t, ph:INSP[inspI].ph} : null;
  renderWishSheet(true);
}
function openWish(i){
  const w = WISH[i]; if(!w) return;
  S.wNew=false; S.wIdx=i;
  S.wNm=w.nm||''; S.wCat=w.cat||''; S.wCl=w.cl||''; S.wMt=w.mt||''; S.wPrice=w.price||''; S.wUrl=w.url||''; S.wTimes=w.times||''; S.wWhy=w.why||''; S.wNote=w.note||'';
  S.wInsp = (w.inspT||w.inspPh) ? {t:w.inspT, ph:w.inspPh} : null;
  renderWishSheet(false);
}

function wishCalc(w){
  const live = ITEMS.filter(x=>!isRet(x));
  const topCats=['T恤','衬衫','针织','吊带'], botCats=['裤装','裙子'];
  const cnt = cs => live.filter(x=>fitSeason(x) && cs.includes(x.k)).length;
  const cat = w.cat||'';
  let sets = null;
  if(cat==='外套') sets = Math.min(cnt(topCats), cnt(botCats));
  else if(topCats.includes(cat)) sets = Math.min(cnt(botCats)+1, cnt(['外套'])+1);
  else if(botCats.includes(cat)) sets = Math.min(cnt(topCats), cnt(['外套'])+1);
  const sameCat = live.filter(x=>normCat(x.k)===cat).length;
  const sameCl = w.cl ? live.filter(x=>String(x.cl||'').includes(w.cl)).length : 0;
  const nums = live.filter(x=>normCat(x.k)===cat && typeof x.w==='number' && x.w>0 && x.w<300).map(x=>x.w).sort((a,b)=>a-b);
  const est = nums.length ? nums[Math.floor(nums.length/2)] : 6;
  if(sets!=null && sets>8) sets = 8;
  return {sets, sameCat, sameCl, est: Math.max(1, Math.min(60, Math.round(est)))};
}

function wishSuggest(m, cost){
  let sug = cost==null ? '再想想' : (cost<=3?'买':(cost<=10?'再想想':'不买'));
  if(m.sameCat>=3 && sug!=='不买') sug = '已有替代';
  if(m.sets!=null && m.sets<2 && sug==='买') sug = '再想想';
  return sug;
}
/* 翻历史点评：同品类踩过什么坑 */
function wishRevWarnHtml(catRaw){
  const c0 = String(catRaw||'').trim();
  if(!c0) return '';
  const cat = /裙/.test(c0) ? '裙子' : normCat(c0);
  const hits = [];
  ITEMS.forEach(it=>{
    if(catOf(it)!==cat) return;
    const r = REV[revKey(it)];
    if(!r || !Array.isArray(r.tags) || !r.tags.length) return;
    const bad = r.tags.filter(t=>REV_TAGS.indexOf(t)>=0);
    if(bad.length) hits.push({c:it.c, tags:bad});
  });
  if(!hits.length) return '';
  const cnt = {};
  hits.forEach(h=>h.tags.forEach(t=>{ cnt[t]=(cnt[t]||0)+1; }));
  const top = Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,2);
  const cs = hits.slice(0,3).map(h=>esc(h.c)).join('、');
  return `<p class="revwarn"><b>你在「${esc(cat)}」上踩过坑</b>${hits.length} 件留过差评${cs?`（${cs}${hits.length>3?' 等':''}）`:''}，主要是${top.map(t=>'「'+t+'」').join('')}。<br>这件先想清楚：同一个问题会不会再犯一次。</p>`;
}

function wishResHtml(){
  const m = wishCalc({cat:S.wCat, cl:S.wCl});
  const price = Number(S.wPrice||0);
  const times = Number(S.wTimes||0) || (price?m.est:0);
  const cost = price&&times ? Math.round(price/times*10)/10 : null;
  const sug = wishSuggest(m, cost);
  return (price?`<div class="verdict ${cost&&cost<=3?'good':(cost&&cost<=10?'mid':'bad')}"><span class="v">${esc(S.wConcl||sug||'再想想')}</span><em>${cost?`单次 ¥${cost}`:'—'}</em></div>`:'')
    + `<div class="reasons">
        ${wishRevWarnHtml(S.wCat)}
        ${m.sameCat?`<p>衣柜里${S.wCat||'同品类'}已有 <b>${m.sameCat}</b> 件${m.sameCl?`，含同色 <b>${m.sameCl}</b> 件`:''}${m.sameCat>=3?'，<b>重复度偏高</b>':''}。</p>`:''}
        ${m.sets!=null?`<p>按当前季节和已有单品，大概能搭 <b>${m.sets}</b> 套${m.sets<2?'，不太好搭':''}。</p>`:''}
        ${cost?`<p>按 <b>${times}</b> 次算，单次成本 <b>¥${cost}</b>。</p>`:''}
      </div>`;
}
function repaintWishRes(){ const el=document.getElementById('wres'); if(el) el.innerHTML = wishResHtml(); }
function renderWishSheet(isNew){
  const w = {nm:S.wNm, cat:S.wCat, cl:S.wCl, price:S.wPrice, url:S.wUrl, pm:S.wPrice};
  const m = wishCalc(w);
  const price = Number(S.wPrice||0);
  const times = Number(S.wTimes||0) || (price?m.est:0);
  const cost = price&&times ? Math.round(price/times*10)/10 : null;
  const sug = wishSuggest(m, cost);
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${isNew?'想买点什么':'这件到底要不要买'}</span><span class="m">${isNew?'先记一笔':'填链接后再算'}</span></div>
    ${(isNew && S.wInsp && wishLive().length)?`<div class="tgsec" style="margin-bottom:12px">
      <div class="tghead"><b>还是同一件？</b><em>挂到已有待购，不再重复一条</em></div>
      <div class="wlist">${wishLive().map(w=>{const i=WISH.indexOf(w);const ls=wishInspList(w);return `<div class="wrow" data-act="wlink" data-i="${i}">
        <div class="wlead">${ls.length&&ls[0].ph?`<img src="${ls[0].ph}" alt="">`:`<span class="wph">${esc((w.cat||'待').slice(0,1))}</span>`}</div>
        <div class="wtx"><b>${esc(w.nm||'未命名')}</b><span>${esc([w.cat,w.cl,w.mt].filter(Boolean).join(' · ')||'—')}${ls.length?' · 已挂 '+ls.length+' 条灵感':''}</span></div>
      </div>`;}).join('')}</div>
    </div>`:''}
    <div class="fld"><label>想买的单品</label><input type="text" id="wNm" placeholder="比如 米白蕾丝半裙" value="${esc(S.wNm||'')}"></div>
    <div class="sec-title"><span class="t">为什么想买</span><span class="m">可不填</span></div>
    <textarea id="wWhy" placeholder="比如：缺这一条就能凑成灵感那套 / 版型跟我已有那条不一样">${esc(S.wWhy||'')}</textarea>
    ${((S.wNm||'').length>18||(S.wWhy||'').length>36)?`<button class="swapbtn" data-act="wswap">填反了？↑ 把这两栏内容对调</button>`:''}
    ${S.wInsp?`<div class="winsp2"><div><span class="lb">来自这条灵感</span><p>${esc(String(S.wInsp.t||'').slice(0,42))}</p></div>${S.wInsp.ph?`<img src="${S.wInsp.ph}" alt="">`:''}</div>`:''}
    <div class="fld"><label>品类</label><div class="chips wrap" style="padding:0">${CATS.filter(c=>c!=='全部').map(c=>`<button class="chip${S.wCat===c?' on':''}" data-act="wcatx" data-c="${c}"><span>${c}</span></button>`).join('')}</div></div>
    <div class="frow">
      <div class="fld" style="flex:1;margin:0"><label>颜色</label><input type="text" id="wCl" placeholder="米白" value="${esc(S.wCl||'')}"></div>
      <div class="fld" style="flex:1;margin:0"><label>材质</label><input type="text" id="wMt" placeholder="蕾丝" value="${esc(S.wMt||'')}"></div>
    </div>
    <div class="fld"><label>链接</label><input type="text" id="wUrl" placeholder="决定好买哪件再贴，可不填" value="${esc(S.wUrl||'')}"></div>
    ${isNew?'':`<div class="fld"><label>价格</label><input type="number" id="wPrice" inputmode="decimal" placeholder="¥" value="${esc(String(S.wPrice||''))}"></div>
    <div class="fld"><label>一年大概穿几次</label><input type="number" id="wTimes" inputmode="numeric" placeholder="留空按同品类平均：${m.est} 次" value="${esc(String(S.wTimes||''))}"></div>`}
    ${isNew?'':`<div id="wres">${wishResHtml()}</div>
    <div class="sec-title"><span class="t">结论</span><span class="m">存下来会留痕</span></div>
    <div class="chips" style="padding-top:0">${['买','不买','已有替代','等打折','再想想'].map(k=>`<button class="chip${S.wConcl===k?' on':''}" data-act="wconcl" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="fld" style="margin-top:10px"><label style="display:flex;justify-content:space-between;align-items:center"><span>为什么这么定</span>
        <button class="vmini" data-act="wnotevoice"><span class="vdot"></span>说一句</button></label>
      <textarea id="wNote" placeholder="一句话就行，也可以直接说，说完自动去掉口癖">${esc(S.wNote||'')}</textarea></div>`}
    <div style="display:flex;gap:9px;margin-top:14px">
      ${isNew?``:`<button class="btn ghost" data-act="wdrop" data-i="${S.wIdx}" style="flex:0 0 92px;color:#8C8C8C">放弃</button>`}
      <button class="btn" data-act="${isNew?'wishsave':'wsave'}" style="flex:1">${isNew?'加入待购清单':'保存决策'}</button>
    </div>
    <div style="height:8px"></div></div>`;
  const bind=(id,key)=>{ const el=document.getElementById(id); if(el) el.addEventListener('input', e=>{ S[key]=e.target.value; }); };
  bind('wNm','wNm'); bind('wCl','wCl'); bind('wMt','wMt'); bind('wUrl','wUrl'); bind('wWhy','wWhy'); bind('wNote','wNote');
  const p=document.getElementById('wPrice'); if(p) p.addEventListener('input', e=>{ S.wPrice=e.target.value; repaintWishRes(); });
  const t=document.getElementById('wTimes'); if(t) t.addEventListener('input', e=>{ S.wTimes=e.target.value; repaintWishRes(); });
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}
function saveWishNew(){
  if(!S.wNm.trim()){ alert('先写个名字'); return; }
  WISH.unshift({ id:'w'+Date.now(), nm:S.wNm.trim(), cat:S.wCat||'', cl:(S.wCl||'').trim(), mt:(S.wMt||'').trim(), url:S.wUrl||'', price:S.wPrice||'', times:S.wTimes||'',
    why:(S.wWhy||'').trim(), st:'想买', dt:todayStr(), inspT:S.wInsp?S.wInsp.t:'', inspPh:S.wInsp?S.wInsp.ph:'',
    inss:S.wInsp?[{t:S.wInsp.t||'', ph:S.wInsp.ph||''}]:[] });
  saveWish();
  if(S.wInsp){ S.lsub='insp'; closeSheet(); renderLook(); }
  else { S.lsub='decide'; closeSheet(); renderLook(); }
}
function saveWishDecision(){
  const i = S.wIdx, w = WISH[i]; if(!w) return;
  const price = Number(S.wPrice||0), times = Number(S.wTimes||0) || wishCalc(w).est;
  const cost = price&&times ? Math.round(price/times*10)/10 : null;
  const m = wishCalc({cat:S.wCat||w.cat, cl:S.wCl||w.cl});
  const concl = S.wConcl || wishSuggest(m, cost);
  const tone = concl==='买'?'good':(concl==='不买'||concl==='已有替代'?'bad':'mid');
  DEC.unshift({ dt: todayStr(), nm:S.wNm||w.nm, cat:S.wCat||w.cat, url:S.wUrl||'', price:price||null, concl, tone,
    why:(S.wWhy||'').trim(), note:(S.wNote||'').trim(), sets:m.sets, dup:m.sameCat, cost });
  w.nm=S.wNm||w.nm; w.cat=S.wCat||w.cat; w.cl=(S.wCl||'').trim(); w.mt=(S.wMt||'').trim(); w.url=S.wUrl||''; w.price=S.wPrice||''; w.times=S.wTimes||'';
  w.why=(S.wWhy||'').trim(); w.note=(S.wNote||'').trim(); w.concl=concl;
  w.st = concl==='买' ? '已买' : ((concl==='不买'||concl==='已有替代') ? '不买' : '决策中');
  saveWish(); saveDEC(); S.lsub='decide'; closeSheet(); renderLook();
}
function openDecDetail(i){
  const d = DEC[i]; if(!d) return;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${esc(d.nm||'未命名')}</span><span class="m">${esc(d.dt||'')}</span></div>
    <div class="verdict ${esc(d.tone||'mid')}" style="margin-top:6px"><span class="v">${esc(d.concl||'—')}</span><em>${d.cost?`单次 ¥${d.cost}`:'没填价格'}</em></div>
    <div class="reasons">
      ${d.sets!=null?`<p>当时能搭 <b>${d.sets}</b> 套。</p>`:''}
      ${d.dup?`<p>同品类已有 <b>${d.dup}</b> 件。</p>`:''}
      ${wishRevWarnHtml(d.cat)}
      ${d.note?`<p class="dnote">当时想的是：${esc(d.note)}</p>`:''}
      ${d.why?`<p>${esc(d.why)}</p>`:''}
    </div>
    ${d.url?`<div class="hint" style="word-break:break-all">链接：${esc(d.url)}</div>`:''}
    <div class="sh-actions"><button class="btn" data-act="close">好</button></div>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

const NEUT_CL = /黑|白|灰|米|驼|棕|卡其|裸|藏青|咖|银/;
function isNeut(c){ return NEUT_CL.test(String(c||'')); }
function matOf(x){ const m=x&&x.m; return Array.isArray(m)?(m[0]||''):(m||''); }
function lookReason(lk){
  /* 只用能说得出依据的话：规则命中 / 打卡共现 / 明度差 / 唯一跳色 / 材质反差。
     一条依据都说不出来就不写（需求18 第七节：宁可没有解说，不要模板套话）。 */
  const ev = lookEv(lk);
  return ev.length ? ev.slice(0,3).join('；')+'。' : '';
}
function partWhy(p,lk){
  const it = itemById(p.i) || {};
  const bits=[];
  if(p.i===S.anchor) bits.push('这套从它出发');
  const w = Number(p.w||0), s = p.s||it.s||'';
  if(w>0) bits.push('穿过 '+w+' 次'); else bits.push('一次没穿过');
  if(s==='喜欢') bits.push('标了喜欢');
  const se = (p.se||it.se||[]).filter(Boolean);
  if(se.length) bits.push(se.slice(0,2).join('／'));
  const cl = String(p.cl||it.cl||'');
  if(cl){
    if(isNeut(cl)) bits.push('中性色，不抢');
    else { const accs = lk.filter(q=>!isNeut(q.cl)); if(accs.length===1) bits.push(cl+'，这套里唯一一处色'); else bits.push(cl); }
  }
  const m = matOf(it) || matOf(p);
  if(m) bits.push('材质 '+m);
  return bits.join('，');
}

function lookDiffNote(looks){
  if(looks.length<2) return '';
  const common=looks[0].filter(p=>looks.every(l=>l.some(q=>q.i===p.i))).map(p=>p.c);
  const slots=['外套','上装','下装','配件'];
  const vary=slots.filter(sl=>{ const arr=looks.map(l=>{ const q=l.find(p=>p.label===sl); return q?q.c:'—'; }); return new Set(arr).size>1; });
  const out=[];
  if(common.length) out.push(`三套都穿 ${common.join('、')}`);
  if(vary.length===slots.length) out.push('其余四件各套都不一样');
  else if(vary.length) out.push(`换掉的是 ${vary.join('、')}`);
  return out.length? out.join('，')+'，按场合挑一套就行。' : '';
}
function renderLooks(){
  if(!S.looks.length) return `<div class="empty">这个品类组合还凑不齐，换一个场合试试</div>`;
  const note=lookDiffNote(S.looks);
  return (note?`<div class="lnote">${esc(note)}</div>`:'') + S.looks.map((lk,i)=>`
    <div class="look">
      <div class="lt"><b>方案 ${['一','二','三'][i]}</b><em>${lk.length} 件 · ${recoIsChu()?'出彩 · 压箱底':'日常 · 常穿'}</em></div>
      <div class="lookrow">${lk.map(p=>`<div class="lk" data-act="item" data-r="${p.i}">${pic(p,'')}${p.s==='喜欢'?FAVICON:''}<span class="c"${p.i===S.anchor?' style="color:#8A8A8A;font-weight:600"':''}>${esc(p.c)}${p.i===S.anchor?' 主角':''}</span></div>`).join('')}</div>
      ${lookReason(lk)?`<p class="lwhy">${esc(lookReason(lk))}</p>`:''}
      ${S.lookMode==='item'?`<div class="lookacts"><button class="mini ghost libsave" data-act="savelook" data-n="${i}">存进穿搭库</button><button class="mini ghost" data-act="lookplanday" data-n="${i}">排进这周</button></div>`:''}
      <div class="lpl">${lk.map(p=>`<div class="lprow"><b>${esc(p.label)}</b><span>${esc(p.c)} · ${esc((p.n||'').slice(0,12))}</span><em>${esc(partWhy(p,lk))}</em></div>`).join('')}</div>
    </div>`).join('');
}


/* 收纳盒内容：从页面底部折叠体挪出来，做成右上角一个小格，点开看全量 */
function wishBoxInner(){
  const done = wishDone();
  const bought = done.filter(w=>w.st==='已买');
  const rejected = done.filter(w=>w.st==='不买'||w.st==='放弃');
  const decs = DEC.slice().sort((x,y)=>(y.dt||'').localeCompare(x.dt||''));
  return `${bought.length?`<div class="wsub">买了的 ${bought.length}</div>${bought.map(w=>wlBoxRow(w,'buy')).join('')}`:''}
        ${rejected.length?`<div class="wsub">没买的 ${rejected.length}</div>${rejected.map(w=>wlBoxRow(w,'no')).join('')}`:''}
        ${decs.length?`<div class="wsub">决策记录 ${decs.length} 条</div>
        <div class="dlist">${decs.map((d,i)=>`
          <div class="drow2" data-act="decopen" data-i="${i}">
            <div class="dtx2"><b>${esc(d.nm||'未命名')}</b><span>${esc(d.dt||'')}${d.cost?' · 单次 ¥'+d.cost:''}${d.sets!=null?' · 能搭 '+d.sets+' 套':''}</span>${d.note?`<span class="dnote-in">${esc(d.note)}</span>`:''}</div>
            <span class="vb ${esc(d.tone||'mid')}">${esc(d.concl||'—')}</span>
          </div>`).join('')}</div>`:''}`;
}
function openWishBox(){
  const done = wishDone();
  const bought = done.filter(w=>w.st==='已买').length;
  const rejected = done.filter(w=>w.st==='不买'||w.st==='放弃').length;
  openSheet(`<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">收纳盒</span><span class="m">已买 ${bought} · 没买 ${rejected}</span></div>
    <div class="wboxin">${wishBoxInner()}</div>
    <div style="height:12px"></div>
    <div class="hint">想删掉重复的、或者把买了的和衣橱里的那件挂上，在行上向左划一下。</div>
    <div style="height:16px"></div></div>`);
  bindWishSlide();
}

/* ===== 70_me.js · 「我」页面 ===== */
/* ---------- 我 ---------- */
function quadOf(x){
  if(x.st==='已淘汰') return null;
  const hi = x.f==='A 常穿'||x.f==='B 偶尔';
  const lo = x.f==='C 很少'||x.f==='D 没穿';
  if(x.s==='后悔') return 'c';
  if(x.s==='喜欢') return hi?'a':'d';
  if(x.s==='不错'||x.s==='一般') return (hi||lo)?'b':null;
  return null;
}
function quadCount(){
  const q = {a:0,b:0,c:0,d:0};
  ITEMS.forEach(x=>{ const k = quadOf(x); if(k) q[k]++; });
  return q;
}
const QUAD_NAME = {a:'喜欢 · 常穿', b:'还行 · 在穿', c:'后悔 · 常穿', d:'喜欢 · 没穿'};
function sgArr(x){
  const v = x && x.sg;
  if(!v) return [];
  if(Array.isArray(v)) return v.filter(Boolean);
  return String(v).split('').filter(g=>'春夏秋冬'.includes(g));
}
function seSel(){ return S.fselSes||[]; }
/* 鞋不参与季节打标（用户 2026-12-25 定：鞋除风格外不打任何标），默认四季通用。
   个别显式标了季节的鞋（如雪地靴）仍然按标注走，不算通用。 */
function seFree(x){ return catOf(x)==='鞋' && !sgArr(x).length; }
function sgHit(x){ const w=seSel(); return !w.length || seFree(x) || sgArr(x).some(g=>w.includes(g)); }
function tagList(){
  const ss=S.fselS, ff=S.fselF;
  return ITEMS.filter(x=>!isRet(x) && (!ss||x.s===ss) && (!ff||x.f===ff) && sgHit(x))
    .sort((a,b)=>(b.w||0)-(a.w||0) || (b.p||0)-(a.p||0));
}
function fmtMoney(v){
  if(!v) return '0';
  if(v>=10000) return (v/10000).toFixed(1).replace('.0','')+'万';
  if(v>=1000) return (v/1000).toFixed(1).replace('.0','')+'k';
  return String(Math.round(v));
}
function spendBars(){
  const years = [...new Set(ITEMS.filter(x=>x.dt).map(x=>x.dt.slice(0,4)))].sort();
  const y = S.spendYear;
  let bars = [];
  if(y==='ALL'){
    bars = years.map(yy=>{
      const arr = ITEMS.filter(x=>x.dt && x.dt.slice(0,4)===yy);
      return {label:yy.slice(2), amount:arr.reduce((s,x)=>s+(x.p||0),0), count:arr.length, key:yy};
    });
  } else {
    bars = Array.from({length:12},(_,i)=>{
      const arr = ITEMS.filter(x=>x.dt && x.dt.slice(0,4)===y && Number(x.dt.slice(5,7))===i+1);
      return {label:String(i+1), amount:arr.reduce((s,x)=>s+(x.p||0),0), count:arr.length, key:i+1};
    });
  }
  return {years, bars};
}
function monthItems(){
  const y=S.spendYear, m=S.spendSel;
  if(y==='ALL' || !m) return [];
  return ITEMS.filter(x=>x.dt && x.dt.slice(0,4)===y && Number(x.dt.slice(5,7))===m)
    .sort((a,b)=>b.dt.localeCompare(a.dt));
}
/* ===== 71_tagmanage.js · 标签管理 ===== */
/* ---------- 标签管理 ---------- */
function syncTags(){
  CATS = ['全部'].concat(TAGS.cats);
  LSTY = ITEM_STY.slice();
  ISTY = TAGS.styles.slice();
}
function scenePool(){
  const p = TAGS.scenes.slice();
  INSP.forEach(x=>{ if(x.sc && p.indexOf(x.sc)<0) p.push(x.sc); });
  allChecks().forEach(c=>{ if(c.sc && p.indexOf(c.sc)<0) p.push(c.sc); });
  return p;
}
function tagGroup(g){ return g==='cats' ? TAGS.cats : (g==='styles' ? TAGS.styles : scenePool()); }
function refCount(g, name){
  if(g==='cats'){
    return ITEMS.filter(x=>x.k===name).length + WISH.filter(w=>w.cat===name).length;
  }
  if(g==='styles'){
    return ITEMS.filter(x=>(x.se||[]).includes(name)).length + INSP.filter(x=>x.sty===name||x.sty2===name).length;
  }
  return INSP.filter(x=>x.sc===name).length + LOCAL_CK.filter(c=>c.sc===name).length;
}
function tagOrphans(g){
  const known = new Set(tagGroup(g)); const used = new Set();
  if(g==='cats'){ ITEMS.forEach(x=>x.k&&used.add(x.k)); WISH.forEach(w=>w.cat&&used.add(w.cat)); }
  else if(g==='styles'){ ITEMS.forEach(x=>(x.se||[]).forEach(v=>used.add(v))); INSP.forEach(x=>{ if(x.sty) used.add(x.sty); if(x.sty2) used.add(x.sty2); }); }
  else { INSP.forEach(x=>x.sc&&used.add(x.sc)); LOCAL_CK.forEach(c=>c.sc&&used.add(c.sc)); }
  return [...used].filter(v=>!known.has(v));
}
function applyRename(g, oldName, newName){
  if(g==='cats'){
    if(SLOTCATS[oldName]===undefined){
      const core = TAGS.alias[oldName];
      const alias = Object.assign({}, TAGS.alias, {[newName]: core||oldName});
      TAGS.alias = alias;
    }
    ITEMS.forEach(x=>{ if(x.k===oldName){
      CATOVR[x.i] = Object.assign({}, CATOVR[x.i]||{}, {k:newName}); x.k = newName;
    }});
    lsSet(LS_CAT, CATOVR);
    WISH.forEach(w=>{ if(w.cat===oldName) w.cat=newName; });
    DEC.forEach(d=>{ if(d.cat===oldName) d.cat=newName; });
    TAGS.cats = TAGS.cats.map(v=>v===oldName?newName:v);
    if(S.wCat===oldName) S.wCat=newName;
    if(S.addCat===oldName) S.addCat=newName;
    if(S.pickerCat===oldName) S.pickerCat='全部';
  } else if(g==='styles'){
    ITEMS.forEach(x=>{ if((x.se||[]).includes(oldName)){
      x.se = x.se.map(v=>v===oldName?newName:v);
      SEO[x.i] = x.se.slice();
    }});
    saveSEO();
    INSP.forEach(x=>{ if(x.sty===oldName) x.sty=newName; if(x.sty2===oldName) x.sty2=newName; });
    saveInspStore();
    TAGS.styles = TAGS.styles.map(v=>v===oldName?newName:v);
    if(S.iSty===oldName) S.iSty=newName;
    if(S.inspSty===oldName) S.inspSty=newName;
    if(S.inspSty2===oldName) S.inspSty2=newName;
    if(Array.isArray(S.lSty)) S.lSty = S.lSty.map(v=>v===oldName?newName:v);
  } else {
    INSP.forEach(x=>{ if(x.sc===oldName) x.sc=newName; });
    saveInspStore();
    LOCAL_CK.forEach(c=>{ if(c.sc===oldName) c.sc=newName; });
    lsSet(LS_CK, LOCAL_CK);
    TAGS.scenes = scenePool().map(v=>v===oldName?newName:v).filter((v,k,arr)=>arr.indexOf(v)===k);
    if(S.inspSc===oldName) S.inspSc=newName;
  }
}
function renderTags(){
  const G = [['cats','品类','衣橱筛选 / 待购 / 灵感选品共用'],['styles','风格','灵感 / 今日搭配 / 单品共用一套'],['scenes','场景','灵感与打卡里的场合']];
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">标签管理</span><span class="m">改一次，全 App 跟着变</span></div>
    <div class="hint" style="margin:0 0 12px">改名会连带替换已有条目；删掉只是从词表里拿下，不会删条目。</div>
    ${G.map(([g,title,sub])=>{
      const list = tagGroup(g), orph = tagOrphans(g);
      return `<div class="tgsec">
        <div class="tghead"><b>${title}</b><em>${list.length} 个 · ${sub}</em></div>
        ${list.map(name=>{
          const ed = S.tgEdit && S.tgEdit.g===g && S.tgEdit.n===name;
          if(ed) return `<div class="trow editing">
            <input id="tgEditIn" value="${esc(name)}" placeholder="新名字">
            <button data-act="tgsave" data-g="${g}" data-n="${esc(name)}">存</button>
            <button data-act="tgcancel" class="d">取消</button>
          </div>`;
          return `<div class="trow">
          <span>${esc(name)}</span><em>${refCount(g,name)?refCount(g,name)+' 条在用':'没在用'}</em>
          <button data-act="tgren" data-g="${g}" data-n="${esc(name)}">改名</button>
          <button data-act="tgdel" data-g="${g}" data-n="${esc(name)}" class="d">删</button>
        </div>`;}).join('')}
        ${orph.length?`<div class="tgorph"><span>未收录（旧值）：</span>${orph.map(v=>`<button data-act="tgkeep" data-g="${g}" data-n="${esc(v)}">${esc(v)} ＋</button>`).join('')}</div>`:''}
        <div class="tgadd"><input id="tg_${g}" placeholder="新增一个${title}"><button data-act="tgadd" data-g="${g}">加</button></div>
      </div>`;}).join('')}
    <button class="btn" data-act="close" style="margin-top:6px">完成</button>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}


const DONUT_COLORS = {'外套':'#1A1A1A','上装':'#4A4A4A','裤装':'#1A1A1A','裙装':'#A0A0A0','配饰包':'#C4C4C4','配饰包鞋':'#C4C4C4'};
function catGroupOf(it){
  const c = catOf(it);
  if(c==='外套') return '外套';
  if(['T恤','衬衫','针织','吊带'].includes(c)) return '上装';
  if(c==='裤装') return '裤装';
  if(c==='裙子') return '裙装';
  return S.incShoes ? '配饰包鞋' : '配饰包';
}
function donutScope(){
  const all = ITEMS.filter(x=>!isRet(x) && (S.incShoes || catOf(x)!=='鞋'));
  const yr = S.stYear || 'ALL';
  return yr==='ALL' ? all : all.filter(x=>(x.dt||'').slice(0,4)===yr);
}
let _DSEG = [];
function arcPath(cx,cy,rO,rI,a0,a1){
  const pt=(r,a)=>[ (cx+r*Math.cos(a)).toFixed(2), (cy+r*Math.sin(a)).toFixed(2) ];
  const large = (a1-a0)>Math.PI ? 1 : 0;
  const [x0,y0]=pt(rO,a0), [x1,y1]=pt(rO,a1), [x2,y2]=pt(rI,a1), [x3,y3]=pt(rI,a0);
  return `M${x0} ${y0}A${rO} ${rO} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${rI} ${rI} 0 ${large} 0 ${x3} ${y3}Z`;
}
function donutHTML(){
  const list = donutScope();
  const G = ['外套','上装','裤装','裙装', S.incShoes ? '配饰包鞋' : '配饰包'];
  const agg = {};
  G.forEach(g=>{ agg[g]={n:0,p:0}; });
  list.forEach(it=>{ const g=catGroupOf(it); agg[g].n++; agg[g].p += (Number(it.p)||0); });
  const totP = G.reduce((s,g)=>s+agg[g].p,0) || 1;
  const cx=80, cy=80, rO=56, rI=38;
  let a = -Math.PI/2;
  _DSEG = [];
  const paths = G.filter(g=>agg[g].p>0).map(g=>{
    const frac = agg[g].p/totP;
    const a0=a, a1=a+frac*Math.PI*2;
    a = a1;
    _DSEG.push({g, a0:a0+Math.PI/2, a1:a1+Math.PI/2, n:agg[g].n, p:agg[g].p});
    const sel = S.donutSel===g;
    const mid = (a0+a1)/2;
    const dx = sel ? Math.cos(mid)*7 : 0, dy = sel ? Math.sin(mid)*7 : 0;
    const op = (S.donutSel && !sel) ? 0.38 : 1;
    const pct = Math.round(frac*100);
    const rr = (rO+rI)/2;
    const tx = (cx + rr*Math.cos(mid)).toFixed(2), ty = (cy + rr*Math.sin(mid)).toFixed(2);
    const lbl = frac >= 0.055 ? `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" class="dsegp" opacity="${op}">${pct}%</text>` : '';
    return `<g data-g="${g}" transform="translate(${dx.toFixed(2)},${dy.toFixed(2)})"><path d="${arcPath(cx,cy,rO,rI,a0,a1)}" fill="${DONUT_COLORS[g]}" opacity="${op}" stroke="#fff" stroke-width="1.2"/>${lbl}</g>`;
  }).join('');
  const legend = G.filter(g=>agg[g].n>0).map(g=>{
    const it=agg[g];
    const on = S.donutSel===g ? ' on' : '';
    return `<div class="dlg${on}" data-act="dseg" data-g="${g}"><i style="background:${DONUT_COLORS[g]}"></i><b>${g}</b><span>${it.n} 件</span><em>¥${Math.round(it.p).toLocaleString('zh-CN')}</em><u>${Math.round(it.p/totP*100)}%</u></div>`;
  }).join('');
  const lbl = (S.stYear||'ALL')==='ALL' ? '全部在库' : S.stYear + ' 年购入';
  const tip = S.donutSel ? `${S.donutSel} · 点一次看这些衣服` : '点或按住滑动，看每一块是什么';
  return `<div class="donut" id="donutWrap"><svg id="donutSvg" viewBox="0 0 160 160"><circle cx="80" cy="80" r="${(rO+rI)/2}" fill="none" stroke="#EAEAEA" stroke-width="${rO-rI}"/>${paths}<text x="80" y="76" text-anchor="middle" class="dt1">¥${Math.round(totP).toLocaleString('zh-CN')}</text><text x="80" y="94" text-anchor="middle" class="dt2">${list.length} 件</text></svg><div class="dlegend">${legend}<div class="dlgnote"><span>${lbl}</span><button class="dgtog${S.incShoes?' on':''}" data-act="incShoes">${S.incShoes?'含鞋':'不含鞋'}</button><span class="dgtip">${tip}</span></div></div></div>`;
}
function donutListHTML(){
  if(!S.donutSel) return '';
  const list = donutScope().filter(it=>catGroupOf(it)===S.donutSel)
    .sort((a,b)=>(Number(b.p)||0)-(Number(a.p)||0));
  const sum = list.reduce((t,x)=>t+(Number(x.p)||0),0);
  return `<div class="dlist"><div class="dlhead"><b>${S.donutSel}</b><span>${list.length} 件 · ¥${Math.round(sum).toLocaleString('zh-CN')} · 上下滑动</span></div>
    <div class="dlscroll">${list.map(x=>`<div class="orow" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="ot"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc((x.dt||'').slice(0,10))}${x.s?' · '+esc(x.s):''}</span></div><span class="op">${money(x.p)}</span></div>`).join('')}</div></div>`;
}
function paintDonut(){
  const box = document.getElementById('donutBox');
  if(!box) return;
  box.innerHTML = donutHTML() + donutListHTML();
  bindDonut();
}
function selectCat(g){
  if(!g) return;
  S.donutSel = g; paintDonut();
}
function bindDonut(){
  const svg = document.getElementById('donutSvg');
  if(!svg) return;
  let dragging = false;
  const pick = (ev)=>{
    const r = svg.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width * 160 - 80;
    const y = (ev.clientY - r.top) / r.height * 160 - 80;
    if(!x && !y) return null;
    let ang = Math.atan2(y, x) + Math.PI/2;
    if(ang < 0) ang += Math.PI*2;
    for(const sg of _DSEG){ if(ang >= sg.a0 && ang < sg.a1) return sg.g; }
    return null;
  };
  svg.addEventListener('pointerdown', e=>{
    dragging = true;
    try{ svg.setPointerCapture(e.pointerId); }catch(err){}
    selectCat(pick(e));
  });
  svg.addEventListener('pointermove', e=>{ if(dragging) selectCat(pick(e)); });
  svg.addEventListener('pointerup', ()=>{ dragging = false; });
  svg.addEventListener('pointercancel', ()=>{ dragging = false; });
}
function yearsList(){
  return [...new Set(ITEMS.filter(x=>x.dt).map(x=>x.dt.slice(0,4)))].sort().reverse();
}
function yearPickerHTML(){
  const stY = S.stYear || 'ALL';
  const yrs = yearsList();
  const cur = stY==='ALL' ? '全部年份' : stY + ' 年';
  return `<div class="yp" id="yp"><button class="ypbtn" data-act="ypToggle"><span>${cur}</span><i>▾</i></button>
    <div class="ypmenu">
      <div class="ypi${stY==='ALL'?' on':''}" data-act="styear" data-y="ALL"><span>全部年份</span></div>
      ${yrs.map(y=>`<div class="ypi${stY===y?' on':''}" data-act="styear" data-y="${y}"><span>${y} 年</span><em>${ITEMS.filter(x=>!isRet(x)&&(x.dt||'').slice(0,4)===y).length}</em></div>`).join('')}
    </div></div>`;
}
function closetStructHTML(){
  const stY = S.stYear || 'ALL';
  const live = ITEMS.filter(x=>!isRet(x) && (S.incShoes || catOf(x)!=='鞋') && (stY==='ALL' || (x.dt||'').slice(0,4)===stY));
  const ROWS = [
    ['外套', it=>catOf(it)==='外套'],
    ['上装', it=>['T恤','衬衫','针织','吊带'].includes(catOf(it))],
    ['裤装', it=>catOf(it)==='裤装'],
    ['裙装', it=>catOf(it)==='裙子'],
    [S.incShoes?'配饰包鞋':'配饰包', it=>S.incShoes?['配饰','包','鞋'].includes(catOf(it)):['配饰','包'].includes(catOf(it))]
  ];
  const COLS = [['冬','冬'],['春秋','春秋'],['夏','夏'],['未标','没标']];
  const hit = (it,c)=>{
    const g = sgArr(it);
    if(c==='未标') return !g.length;
    if(c==='春秋') return g.includes('春')||g.includes('秋');
    return g.includes(c);
  };
  const cellItems = (f,c)=> live.filter(it=>f(it) && hit(it,c));
  const m={}, tot={};
  ROWS.forEach(([rn,f])=>{
    m[rn]={}; const list = live.filter(f);
    tot[rn]=list.length;
    COLS.forEach(([c])=>{ m[rn][c]=cellItems(f,c).length; });
  });
  const maxCell = Math.max(1, ...ROWS.flatMap(([rn])=>COLS.map(([c])=>m[rn][c])));
  const cur = S.stCell || '';
  const cell = (rn,c,v,f) => {
    const key = rn+'|'+c;
    const on = cur===key;
    const style = v ? ` style="background:rgba(26,26,26,${(0.06+0.34*Math.min(1,v/maxCell)).toFixed(2)})"` : '';
    return `<td class="n${v?'':' zero'}${on?' sel':''}" data-act="stcell" data-c="${rn}" data-s="${c}"${style}>${v||'·'}</td>`;
  };
  const w = rn => m[rn]['冬']||0;
  const seasonSum = c => ROWS.reduce((t,[rn])=>t+(m[rn][c]||0),0);
  const winterN = seasonSum('冬'), springN = seasonSum('春秋'), summerN = seasonSum('夏');
  const tips=[];
  const wUp=w('上装'), wPn=w('裤装'), wSk=w('裙装'), wCoat=w('外套');
  tips.push(`能穿在冬天的 ${winterN} 件，春秋 ${springN} 件，夏天 ${summerN} 件${winterN && springN && winterN < springN*0.7 ? '——冬天最长，可穿的反倒最少' : ''}。`);
  if(wUp && (wPn+wSk) && wUp >= (wPn+wSk)*1.5)
    tips.push(`冬天上身 <b>${wUp}</b> 件、下身只有 <b>${wPn+wSk}</b> 件（裤 ${wPn} / 裙 ${wSk}），早上容易卡在配下半身。`);
  else if((wPn+wSk) && wUp && (wPn+wSk) >= wUp*1.5)
    tips.push(`冬天下身 <b>${wPn+wSk}</b> 件、上装只有 <b>${wUp}</b> 件，下面比上面多太多。`);
  if(wPn && wSk && (wPn >= wSk*3 || wSk >= wPn*3))
    tips.push(wPn >= wSk*3 ? `冬天裤装 <b>${wPn}</b> 件、裙装只有 <b>${wSk}</b> 件，想换风格没得换。`
                           : `冬天裙装 <b>${wSk}</b> 件、裤装只有 <b>${wPn}</b> 件，通勤天会不够用。`);
  const thin = ROWS.filter(([rn])=>rn!=='配饰包'&&rn!=='配饰包鞋').map(([rn])=>[rn, m[rn]['冬']||0])
    .filter(([rn,v])=>v>0 && v<=3).sort((a,b)=>a[1]-b[1]).slice(0,2);
  if(thin.length) tips.push(`冬天最薄的是 ${thin.map(([rn,v])=>`<b>${rn} ${v}</b> 件`).join('、')}，到月中就开始循环。`);
  const pk = S.incShoes ? '配饰包鞋' : '配饰包';
  if(tot[pk] && tot[pk] < 12)
    tips.push(`配饰和包只录了 <b>${tot[pk]}</b> 件，这一块数据不全，搭配里补不上收尾。`);
  const noSg = live.filter(x=>!sgArr(x).length && !seFree(x)).length;
  if(noSg) tips.push(`另有 <b>${noSg}</b> 件没标季节，不进上面任何一格，结构判断会偏。`);

  let pickHTML = '';
  if(cur){
    const [cr, cs] = cur.split('|');
    const rowDef = ROWS.find(([rn])=>rn===cr);
    if(rowDef){
      const list = cellItems(rowDef[1], cs);
      const label = (cs==='未标' ? '没标季节' : cs) + ' × ' + cr;
      pickHTML = `<div class="stcellhead"><b>${label}</b> · ${list.length} 件</div>`
        + (list.length
          ? `<div class="stlist">${list.map(it=>`<div class="si" data-act="item" data-r="${it.i}"><img src="${it.img}" alt=""><b>${esc(it.c)}</b></div>`).join('')}</div>`
          : `<div class="hint">这一格是空的。</div>`);
    }
  }

  const yChips = '';
  return `<div class="struct">${yChips}<div class="strucwrap"><table class="struc">
    <tr><th class="rl">品类</th>${COLS.map(([,t])=>`<th>${t}</th>`).join('')}<th>合计</th></tr>
    ${ROWS.map(([rn,f])=>`<tr><th class="rl">${rn}</th>${COLS.map(([c])=>cell(rn,c,m[rn][c],f)).join('')}<td class="tot"><b>${tot[rn]}</b></td></tr>`).join('')}
  </table></div>
  <div class="sthint">点任意一格，看这一格具体是哪些衣服。</div>
  ${pickHTML}
  ${tips.length?`<p class="sinsight">${tips.slice(0,3).join('<br>')}</p>`:''}
  </div>`;
}

/* ===== 72_sortfilter.js · 排序与筛选弹卡 ===== */
/* ---------- 排序弹卡 ---------- */
const SORT_OPTS=[['def','默认'],['wear','按穿着次数'],['cost','按单次成本'],['price','按购买价格'],['new','按购买时间']];
const VIEW_OPTS=[['cat','按分类展示','▦'],['color','按颜色展示','◍']];
function renderSort(){
  let m=document.getElementById('sortMask');
  if(!m){ m=document.createElement('div'); m.id='sortMask'; m.className='smask'; document.body.appendChild(m); }
  const v=S.sortView||'cat';
  m.innerHTML=`<div class="smod">
    <h4>展示与排序</h4>
    <div class="sg">展示方式</div>
    ${VIEW_OPTS.map(([k,t,i])=>`<div class="srow${v===k?' on':''}" data-act="sset" data-g="view" data-v="${k}"><span class="sic">${i}</span><span>${t}</span><span class="rd"></span></div>`).join('')}
    <div class="sg">排序方式</div>
    ${SORT_OPTS.map(([k,t])=>`<div class="srow${(S.sort||'def')===k?' on':''}" data-act="sset" data-g="sort" data-v="${k}"><span class="sic">≡</span><span>${t}</span><span class="rd"></span></div>`).join('')}
  </div>`;
  m.classList.add('on');
  m.onclick=e=>{ if(e.target===m) m.classList.remove('on'); };
}

/* ---------- 筛选弹卡 ---------- */
const SG_OPTS=[['全部','全部季节'],['冬','冬天'],['春秋','春秋'],['夏','夏天'],['未标','没标季节']];
const STY_OPTS=[['全部','全部风格'],['未标','没打风格']].concat(ITEM_STY.map(k=>[k,k]));
function renderFilter(){
  let m=document.getElementById('filterMask');
  if(!m){ m=document.createElement('div'); m.id='filterMask'; m.className='smask'; document.body.appendChild(m); }
  const cur=S.wsg||'全部';
  const curY=S.wsty||'全部';
  const cnt=k=>ITEMS.filter(x=>!isRet(x) && (S.cat==='全部'||S.cat===RETIRED||catOf(x)===S.cat) && sgMatch(x,k)).length;
  const cntY=k=>ITEMS.filter(x=>!isRet(x) && (S.cat==='全部'||S.cat===RETIRED||catOf(x)===S.cat) && styMatch(x,k)).length;
  m.innerHTML=`<div class="smod">
    <h4>筛选</h4>
    <div class="sg">季节</div>
    ${SG_OPTS.map(([k,t])=>`<div class="srow${cur===k?' on':''}" data-act="wsgset" data-k="${k}"><span>${t}</span><span style="margin-left:auto;font-size:10.5px;color:#A8A8A8">${cnt(k)}</span><span class="rd" style="margin-left:10px"></span></div>`).join('')}
    <div class="sg">风格</div>
    ${STY_OPTS.map(([k,t])=>`<div class="srow${curY===k?' on':''}" data-act="wstyset" data-k="${k}"><span>${t}</span><span style="margin-left:auto;font-size:10.5px;color:#A8A8A8">${cntY(k)}</span><span class="rd" style="margin-left:10px"></span></div>`).join('')}
  </div>`;
  m.classList.add('on');
  m.onclick=e=>{ if(e.target===m) m.classList.remove('on'); };
}

/* ===== 80_analysis.js · 分析：年份选择 / 消费 / 结构 / 喜好 / 标签矩阵 ===== */
/* ---------- 分析：年份选择 ---------- */
function ypHTML(kind){
  const cur = kind==='sp'?(S.spendYear||'ALL'):kind==='st'?(S.stYear||'ALL'):(S.mxYear||'ALL');
  const yrs = yearsList();
  return `<div class="yp" id="yp_${kind}"><button class="ypbtn" data-act="ypk" data-k="${kind}"><span>${cur==='ALL'?'全部':cur}</span><i>▾</i></button>
    <div class="ypmenu">
      <div class="ypi${cur==='ALL'?' on':''}" data-act="ypset" data-k="${kind}" data-y="ALL"><span>全部</span></div>
      ${yrs.map(y=>`<div class="ypi${cur===y?' on':''}" data-act="ypset" data-k="${kind}" data-y="${y}"><span>${y}</span><em>${ITEMS.filter(x=>!isRet(x)&&(x.dt||'').slice(0,4)===y).length}</em></div>`).join('')}
    </div></div>`;
}

/* ---------- 分析：消费 ---------- */
function spendOf(y){
  const arr = (y==='ALL'?ITEMS.slice():ITEMS.filter(x=>(x.dt||'').slice(0,4)===y)).filter(x=>x.dt);
  const n=arr.length, spend=arr.reduce((s,x)=>s+(Number(x.p)||0),0);
  const c=v=>arr.filter(x=>x.s===v).length;
  const like=c('喜欢'), good=c('不错'), gray=c('一般'), bad=c('后悔');
  const nok=like+good, nbad=gray+bad, ev=nok+nbad;
  const months=Array.from({length:12},(_,i)=> y==='ALL'?0:arr.filter(x=>Number((x.dt||'').slice(5,7))===i+1).reduce((s,x)=>s+(Number(x.p)||0),0));
  const G=[['上装',it=>['T恤','衬衫','针织','吊带'].includes(catOf(it))],['外套',it=>catOf(it)==='外套'],
    ['裙装',it=>catOf(it)==='裙子'],['裤装',it=>catOf(it)==='裤装'],
    ['配饰包',it=>['包','配饰'].includes(catOf(it))],['鞋',it=>catOf(it)==='鞋']];
  const flow=G.map(([g,f])=>{const a=arr.filter(f); return {g,p:Math.round(a.reduce((s,x)=>s+(Number(x.p)||0),0)),n:a.length};}).filter(f=>f.p>0).sort((a,b)=>b.p-a.p);
  return {n,spend,avg:n?Math.round(spend/n):0,like,good,gray,bad,nok,nbad,
    rate:ev?Math.round(nok/ev*100):0, regret:ev?Math.round(nbad/ev*100):0,
    persat:nok?Math.round(spend/nok):0, perlike:like?Math.round(spend/like):0, months, flow};
}

/* ---------- 分析：结构 ---------- */
/* 衣柜结构的季节选择：多选，空数组＝全部季节（含没标季节的件）。
   旧版是单选字符串 S.stSeason，这里统一读成数组，旧值也能接。 */
const SE_ORDER = ['春','夏','秋','冬'];
function stSeasons(){
  let v = S.stSeasons;
  if(typeof v === 'string') v = v ? v.split('+').filter(Boolean) : [];
  if(!Array.isArray(v)) v = S.stSeason ? [S.stSeason] : [];
  return SE_ORDER.filter(x=>v.includes(x));
}
/* 彩色色板（她定的方案 C「低饱和复古」）：铁锈/驼/橄榄/灰蓝/梅/暖灰。
   钱流向哪 与 衣柜结构分段 共用一套，顺序取色，跨块同位置同色。 */
const SCOL=['#8C4A32','#B08A63','#6F7444','#4E6E7C','#5F3A46','#A79E92'];
/* season 支持数组：多选时按「满足任一选中季节」计入（不是要求同时满足）。
   传空数组 = 全部季节，此时不按季节过滤，没标季节的件也会进来。 */
function structOf(y,season){
  const seArr = Array.isArray(season) ? season.filter(Boolean) : (season?[season]:[]);
  const seHit = x => !seArr.length || sgArr(x).some(g=>seArr.includes(g));
  const rowsDef=[['外套',it=>catOf(it)==='外套'],['上装',it=>['T恤','衬衫','针织','吊带'].includes(catOf(it))],
    ['下装',it=>['裤装','裙子'].includes(catOf(it))],['鞋',it=>catOf(it)==='鞋'],['配饰包',it=>['包','配饰'].includes(catOf(it))]];
  const live=ITEMS.filter(x=>!isRet(x) && (S.incShoes||catOf(x)!=='鞋') && (y==='ALL'||(x.dt||'').slice(0,4)===y) && seHit(x));
  const keyOf = rn => {
    if(rn==='外套') return x=>subOf(x);
    if(rn==='上装') return x=>catOf(x);
    if(rn==='下装') return x=>catOf(x)==='裙子' ? (subOf(x)==='连衣裙'?'连衣裙':'裙装') : '裤装';
    if(rn==='鞋') return x=>subOf(x);
    return x=>catOf(x);
  };
  const rows=rowsDef.map(([rn,f])=>{
    const list=live.filter(f);
    const key=keyOf(rn);
    const cnt={}; list.forEach(x=>{const k=key(x); cnt[k]=(cnt[k]||0)+1;});
    let segs=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
    if(segs.length>1){
      const single=segs.filter(([,v])=>v<=1).reduce((s,[,v])=>s+v,0);
      let keep=segs.filter(([,v])=>v>1);
      if(!keep.length){
        segs=[[rn,segs.reduce((s,[,v])=>s+v,0)]];
      }else if(single>0 && keep.length>=3){
        const oi=keep.findIndex(([k])=>k==='其他');
        if(oi>=0) keep=keep.map(([k,v],i2)=>i2===oi?[k,v+single]:[k,v]);
        else keep=keep.concat([['其他',single]]);
        segs=keep;
      }else{
        segs=keep.concat(segs.filter(([,v])=>v<=1));
      }
    }
    const idsFor = k => (k===rn) ? list.map(x=>x.i) : (k==='其他'
      ? list.filter(x=>{const kk=key(x); return kk==='其他' || (cnt[kk]||0)<=1;}).map(x=>x.i)
      : list.filter(x=>key(x)===k).map(x=>x.i));
    return {rn, n:list.length, segs:segs.map(([k,v])=>[k,v,idsFor(k)]), ids:list.map(x=>x.i)};
  });
  const g=rn=>(rows.find(r=>r.rn===rn)||{n:0}).n;
  return {rows, tot:live.length, up:g('上装'), down:g('下装'),
    pants:live.filter(x=>catOf(x)==='裤装').length, skirts:live.filter(x=>catOf(x)==='裙子').length};
}

/* ---------- 分析：喜好 ---------- */
function mxOf(y){
  const list=ITEMS.filter(x=>!isRet(x) && (S.incShoes||catOf(x)!=='鞋') && (y==='ALL'||(x.dt||'').slice(0,4)===y) && x.s && x.f);
  const m={};
  ['喜欢','不错','一般','后悔'].forEach(s=>['A','B','C','D'].forEach(f=>{
    const g=list.filter(x=>x.s===s && String(x.f||'').slice(0,1)===f);
    const cnt={}; g.forEach(x=>{const k=catOf(x); cnt[k]=(cnt[k]||0)+1;});
    const cc={}; g.forEach(x=>{ if(x.cl && x.cl!=='花色') cc[x.cl]=(cc[x.cl]||0)+1; });
    const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
    const topc=Object.entries(cc).sort((a,b)=>b[1]-a[1])[0];
    const amt=g.reduce((s,x)=>s+(Number(x.p)||0),0);
    m[s+f]={n:g.length, amt:Math.round(amt), avg:g.length?Math.round(amt/g.length):0, top:top?top[0]:'', col:topc?topc[0]:'', ids:g.map(x=>x.i)};
  }));
  return {m, list, miss:(y==='ALL'?ITEMS.filter(x=>!isRet(x)&&(S.incShoes||catOf(x)!=='鞋')).length:ITEMS.filter(x=>!isRet(x)&&(S.incShoes||catOf(x)!=='鞋')&&(x.dt||'').slice(0,4)===y).length)-list.length};
}
const MX_HAND={
  '喜欢A':['你的衣柜核心，均价只要 ¥321','这 38 件里裤子是最多的单一品类，一共 11 条——你最常穿的不是好看的上衣，是能反复穿的那几条裤子。颜色几乎只剩黑、白、米，一件花色都没有。均价 ¥321，只有「喜欢但很少穿」那一格的一半。'],
  '喜欢B':['最贵的一格，均价 ¥628','主角是针织和外套，加起来 22 件，都是有场合才穿的东西。喜欢，但日常轮不到。这一格压了 ¥21,358，是四个「喜欢」格里最贵的一个。'],
  '喜欢C':['喜欢，但缺场合','裙装和连衣裙占了 10 件。你偏爱的其实是「穿上要有地方去」的那种衣服，而日常没有那些地方。均价 ¥366——喜欢的东西反而更贵，也更闲置。'],
  '喜欢D':['没有','这一格是空的：你喜欢的衣服，没有一件是买回来完全没穿过的。'],
  '不错A':['只有 5 件，但一直在穿','白 3、蓝 2，全是 T 恤和基础裤。你给它们的评价只是「不错」，身体却很诚实。典型评价低于实际使用率。'],
  '不错B':['备用层，19 件','裤装 6 条、裙装 4 件。均价 ¥421，比「喜欢·偶尔」便宜一半——你不那么喜欢的，反而买得更克制。'],
  '不错C':['最大的一格，43 件','吊带、T 恤、衬衫，不讨厌但也不够好。花色在这一格里出现了 5 件，是所有格子里最多的。这一格是「能穿但不心动」的仓库，也是真正该先动手的地方。'],
  '不错D':['4 件，一次没穿','米 2、灰 2，裤装占一半。不讨厌，但从来没被拿起过。'],
  '一般C':['25 件，¥7,545','米色 7 件最多——米色对你是个陷阱色，看着温柔，上身不提气色。均价 ¥302，这一格基本上是纯支出。'],
  '一般D':['4 件，一次没穿','白 3 件。买入后完全没动过，是最该直接处理的一格。'],
  '后悔C':['10 件，均价 ¥151','衬衫 3、裙装 3、T 恤 2。均价只有 ¥151——便宜的错，比贵的错更容易发生。'],
  '后悔D':['5 件，¥580','配饰 2、针织 1、裤装 1。买回来一次没穿，直接沉底。']
};

/* ---------- 喜好分析（标签矩阵） ---------- */
function quadHTML(){
  return `
      <div class="fql">满意度</div>
      <div class="chips" style="padding:0 0 12px">${['','喜欢','不错','一般','后悔'].map(v=>
        `<button class="chip${S.fselS===v?' on':''}" data-act="fs" data-v="${v}"><span>${v||'全部'}</span></button>`).join('')}</div>
      <div class="fql">频次</div>
      <div class="chips" style="padding:0 0 12px">${[['','全部'],['A 常穿','A 常穿'],['B 偶尔','B 偶尔'],['C 很少','C 很少'],['D 没穿','D 没穿']].map(([v,t])=>
        `<button class="chip${S.fselF===v?' on':''}" data-act="ff" data-v="${v}"><span>${t}</span></button>`).join('')}</div>
      <div class="fql">季节<span class="fqh">可多选</span></div>
      <div class="chips" style="padding:0 0 12px">
        <button class="chip${!seSel().length?' on':''}" data-act="fse" data-v=""><span>全部</span></button>
        ${['春','夏','秋','冬'].map(v=>
        `<button class="chip${seSel().includes(v)?' on':''}" data-act="fse" data-v="${v}"><span>${v}</span></button>`).join('')}</div>
      ${(()=>{
        const mxy = S.mxYear || 'ALL';
        const scope = ITEMS.filter(x=>!isRet(x) && sgHit(x) && (mxy==='ALL'||(x.dt||'').slice(0,4)===mxy));
        const list  = ITEMS.filter(x=>!isRet(x) && (!S.fselS||x.s===S.fselS) && (!S.fselF||x.f===S.fselF) && sgHit(x) && (mxy==='ALL'||(x.dt||'').slice(0,4)===mxy)).sort((a,b)=>(b.w||0)-(a.w||0)||(b.p||0)-(a.p||0));
        const sum = list.reduce((t,x)=>t+(x.p||0),0);
        const worn = list.reduce((t,x)=>t+(Number(x.w)||0),0);
        const seLbl = seSel().length? seSel().join('+') : '';
        const ttl = (S.fselS||'全部') + (S.fselF?' · '+S.fselF:'') + (seLbl?' · '+seLbl:'');
        const SS = ['喜欢','不错','一般','后悔'];
        const FF = [['A 常穿','常穿'],['B 偶尔','偶尔'],['C 很少','很少'],['D 没穿','没穿']];
        const cell = (s,f)=>{ let n=0,p=0; scope.forEach(x=>{ if((x.s||'未标')===s && (x.f||'未标')===f){ n++; p+=x.p||0; } }); return {n,p}; };
        const rows = SS;
        const cols = FF;
        const missN = scope.filter(x=>!SS.includes(x.s||'未标')||!FF.some(([v])=>(x.f||'未标')===v)).length;
        const rowVals = r => cols.reduce((t,[c])=>{ const v=cell(r,c); return {n:t.n+v.n, p:t.p+v.p}; }, {n:0,p:0});
        let mx = 1; rows.forEach(r=>{ const v=rowVals(r); if(v.p>mx) mx=v.p; });
        const heat = p => !p ? 'background:#F5F3EC' : `background:rgba(26,26,26,${(0.08+0.5*Math.min(1,p/mx)).toFixed(2)})`;
        const xing = {喜欢:'#1A1A1A', 不错:'#4F4F4F', 一般:'#8A8A8A', 后悔:'#C0C0C0', 未标:'#E0E0E0'};
        const scopeSum = scope.reduce((t,x)=>t+(x.p||0),0);
        const noseason = seSel().length ? ITEMS.filter(x=>!isRet(x) && !sgArr(x).length && !seFree(x)).length : 0;
        return `
        <div class="qhead"><b>${ttl}</b><span>${list.length} 件 · ${money(sum)} · 穿过 ${worn} 次</span></div>
        <div class="mtxcap">结构（${seSel().length?seSel().join('+')+'季': '全部季节'} · ${scope.length} 件 · ${money(scopeSum)}）　A 常穿 / B 偶尔 / C 很少 / D 没穿</div>
        <div class="mtxwrap"><table class="mtx">
          <tr><th class="rl">满意 / 频次</th>${cols.map(([,t])=>`<th>${t}</th>`).join('')}<th class="tot">合计</th></tr>
          ${rows.map(r=>{ const rv=rowVals(r); return `<tr><th class="rl${S.fselS===r?' on':''}">${r}</th>
            ${cols.map(([c])=>{ const v=cell(r,c); const on = (S.fselS===r && S.fselF===c); return `<td style="${heat(v.p)}" class="c${on?' on':''}${S.fselS===r?' r':''}${S.fselF===c?' f':''}" data-act="mtx" data-s="${r}" data-f="${c}"><div class="mcell"><b>${v.n||'0'}</b><span>${v.n?money(Math.round(v.p)):'—'}</span></div></td>`; }).join('')}
            <td class="tot" data-act="mtx" data-s="${r}" data-f=""><div class="mcell"><b>${rv.n}</b><span>${money(Math.round(rv.p))}</span></div></td></tr>`; }).join('')}
        </table></div>
        <div class="mbars">
          ${rows.map(r=>{ const rv=rowVals(r); return `<div class="mbar" data-act="mtx" data-s="${r}" data-f=""><span class="lb">${r}</span><span class="tr"><i style="width:${Math.round(rv.p/(scopeSum||1)*100)}%;background:${xing[r]}"></i></span><span class="vl">${rv.n} 件 ${money(Math.round(rv.p))}</span></div>`; }).join('')}
        </div>
        ${(S.fselS||S.fselF||seSel().length)?`<div class="qlink"><b>${esc(S.fselS||'全部满意度')}${S.fselF?' · '+esc(S.fselF):''}${seSel().length?' · '+esc(seSel().join('+')):''}</b><span>${list.length} 件</span><button data-act="fclear">清除</button></div>`:''}
        <div class="hint" style="margin:8px 0 10px">格子可以直接点，点哪块下面就列哪块的衣服。色块越深＝这块压的钱越多，格子内是件数和合计金额；结构只看季节，已淘汰不计。明细列表按上面三个标签筛，按穿着次数排序。${missN?`另有 ${missN} 件没打满意度或频次，不进矩阵。`:''}${noseason?`另有 ${noseason} 件没标季节，选季节时不计。`:''}</div>
        ${list.length?`<div class="rlist slist">${list.map(x=>`<div class="t5" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc(x.f||'未标频次')} · ${esc(x.s||'未标满意度')} · ${money(x.p)}</span></div><span class="n">${x.w||0} 次</span>${x.s==='喜欢'?FAVICON:''}</div>`).join('')}</div>`
        :`<div class="hint">这个组合下没有衣服。</div>`}`;
      })()}
      `;
}

/* 打标与去留入口：从分析页顶部挪到「设置」区（用户 2026-12-25：放上面太乱） */
function annotPendHTML(){
  const base = ITEMS.filter(x=>!isRet(x));
  const done = base.filter(x=>!!(x.s && x.f && sty1Of(x))).length;
  const p = predelStat();
  const lbl = p.left ? '还有 '+p.left+' 件没定去留' : 'C/D 都定完去留了';
  return `
    <div class="pend"><div class="ph-row"><div><b>${done<base.length?'还有 '+(base.length-done)+' 件没打标':'全部打完了'}</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">满意度 · 频次 · 风格，一件两下</span></div>
    <button class="mini" data-act="annot">开始打标</button></div>
    ${p.n?`<div class="ph-row" style="margin-top:10px;padding-top:10px;border-top:1px dashed #E6E2DA"><div><b>${lbl}</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">2027 清 ${p.clear} · 观察 ${p.watch}　C 很少 + D 没穿共 ${p.n} 件</span></div>
    <button class="mini" data-act="${p.left?'predel':'predelall'}">${p.left?'开始判断':'回看'}</button></div>`:''}
    `;
}

/* ===== 81_report.js · 分析报告 ===== */
/* 排期风格开关（设置区）：勾哪几个，AI 排期只排这几个（2026-12-26 她要求） */
function planStyHTML(){
  const on = pstyOn(), all = pstyAll();
  const onList = all.filter(c=>on.indexOf(c.k)>=0);
  const offN = all.length - onList.length;
  const nm = onList.map(c=>c.k);
  const shown = nm.length>4 ? (nm.slice(0,4).join(' · ')+' ＋'+(nm.length-4)) : nm.join(' · ');
  const summ = nm.length ? ('只排这 '+nm.length+' 个：'+shown) : '还没勾，排期会空着';
  const head = '<div class="psrow" data-act="pstfold">'
    +'<div class="l"><b>排期风格</b><i>'+esc(summ)+'</i></div>'
    +'<div class="ar">'+(S.psOpen?'⌃':'›')+'</div></div>';
  if(!S.psOpen) return '<div class="pstybox fold">'+head+'</div>';
  const chips = onList.map(c=>{
    const st = planStyStat(c.k);
    return '<button class="psch on" data-act="pstytog" data-s="'+esc(c.k)+'">'
      +'<div class="pt"><b>'+esc(c.k)+'</b><em class="px">×</em></div><i>'+st.n+' 件 · '+(st.why||('能配 '+st.days+' 套'))+'</i></button>';
  }).join('');
  return '<div class="pstybox">'+head
    +'<div class="pschips">'+(chips||'<span class="psnone">还没勾任何标签</span>')+'</div>'
    +'<button class="psadd" data-act="pstsheet">＋ 加标签'+(offN?('　还有 '+offN+' 个没勾'):'')+'</button>'
    +'</div>';
}
/* 弹窗：全量可选标签（主风格 7 + 标签管理里打过 1 件以上的自定义标签） */
function planStySheetHTML(){
  const on = pstyOn(), all = pstyAll();
  const main = all.filter(c=>!c.ex), mine = all.filter(c=>c.ex);
  const row = c=>{
    const st = planStyStat(c.k), is = on.indexOf(c.k)>=0;
    return '<div class="psr" data-act="pstytogs" data-s="'+esc(c.k)+'">'
      +'<div class="l"><b>'+esc(c.k)+'</b><i>'+st.n+' 件 · '+(st.why||('能配 '+st.days+' 套'))+'</i></div>'
      +'<div class="psw'+(is?' on':'')+'"><span></span></div></div>';
  };
  return '<div class="sec-title" style="margin-top:2px"><span class="t">排期用哪些标签</span><span class="m">勾上才排</span></div>'
    +'<p class="hint">跟「标签管理」是同一套标签：你在那边新建的，只要打过 1 件衣服就会出现在「我的标签」里。</p>'
    +'<div class="psgrp"><b>主风格</b><span>'+main.length+' 个</span></div>'
    +main.map(row).join('')
    +(mine.length ? '<div class="psgrp"><b>我的标签</b><span>打过 1 件以上的</span></div>'+mine.map(row).join('') : '')
    +'<div style="height:10px"></div>'
    +'<button class="btn" data-act="pstsheetok">好，就这 '+on.length+' 个</button>'
    +'<button class="btn ghost" data-act="pstsheetnew" style="margin-top:8px">新建标签 → 去标签管理</button>';
}

/* ---------- 分析：报告 ---------- */
function rateOf(arr){ const ok=arr.filter(x=>['喜欢','不错'].includes(x.s)).length, e=arr.filter(x=>x.s).length; return e?Math.round(ok/e*100):null; }
function renderReport(){
  const live=ITEMS.filter(x=>!isRet(x));
  const allSp=ITEMS.filter(x=>x.dt).reduce((s,x)=>s+(Number(x.p)||0),0);
  const yrs=[...new Set(ITEMS.filter(x=>x.dt).map(x=>x.dt.slice(0,4)))].sort().reverse();
  const yrRows=yrs.map(y=>{ const a=ITEMS.filter(x=>x.dt&&x.dt.slice(0,4)===y); return [y,a.length,Math.round(a.reduce((s,x)=>s+(Number(x.p)||0),0)),rateOf(a)]; });
  const byCat={}; live.forEach(x=>{ const k=catOf(x); (byCat[k]=byCat[k]||[]).push(x); });
  const catRows=Object.entries(byCat).filter(([,a])=>a.length>=2).map(([k,a])=>[k,a.length,rateOf(a)]).filter(r=>r[2]!=null).sort((a,b)=>b[2]-a[2]);
  const bands=[[0,100,'100 以下'],[100,300,'100–300'],[300,500,'300–500'],[500,1000,'500–1000'],[1000,1e9,'1000 以上']];
  const bandRows=bands.map(([lo,hi,t])=>{ const a=live.filter(x=>(Number(x.p)||0)>=lo&&(Number(x.p)||0)<hi); return [t,a.length,rateOf(a)]; }).filter(r=>r[1]);
  const floral=live.filter(x=>x.cl==='花色'||/格纹|印花|碎花|波点|条纹拼/.test(x.n||''));
  const floralWorn=floral.filter(x=>(x.w||0)>=8).length;
  const nat=live.filter(x=>/棉|羊毛|羊绒|真丝|丝|亚麻|麻|毛/.test(String(x.m||'')));
  const worn=live.filter(x=>(x.w||0)>0);
  const tiers=[[0,30,'30 以内'],[30,80,'30–80'],[80,1e9,'80 以上']];
  const tierRows=tiers.map(([lo,hi,t])=>[t,worn.filter(x=>{const c=(Number(x.p)||0)/(x.w||1); return c>=(lo||0.01)&&c<hi;}).length]);
  const dead=ITEMS.filter(x=>x.st==='已淘汰');
  const txt=[];
  txt.push('【衣橱报告 · 生成于 '+todayStr()+'】');
  txt.push('在库 '+live.length+' 件，历史累计 ¥'+Math.round(allSp).toLocaleString()+'。');
  txt.push(''); txt.push('一、各年份');
  yrRows.forEach(([y,n,p,r])=>txt.push(' '+y+'：'+n+' 件 / ¥'+p.toLocaleString()+(r!=null?' / 满意率 '+r+'%':'')));
  txt.push(''); txt.push('二、品类成功率（满意=喜欢+不错）');
  catRows.forEach(([k,n,r])=>txt.push(' '+k+'：'+n+' 件 / '+r+'%'));
  txt.push(''); txt.push('三、价格带成功率');
  bandRows.forEach(([t,n,r])=>txt.push(' '+t+'：'+n+' 件 / '+(r==null?'—':r+'%')));
  txt.push(''); txt.push('四、颜色与花色');
  txt.push(' 花色/图案单品 '+floral.length+' 件，其中穿过 8 次以上的 '+floralWorn+' 件。');
  txt.push(''); txt.push('五、材质');
  txt.push(' 天然材质（棉毛丝麻）'+nat.length+' 件，占在库 '+(live.length?Math.round(nat.length/live.length*100):0)+'%。');
  txt.push(''); txt.push('六、回本（估算，口径待校准）');
  txt.push(' 有穿着次数记录的 '+worn.length+' 件里，单次成本：'+tierRows.map(([t,n])=>t+' '+n+' 件').join('、')+'。');
  if(worn.length<60) txt.push(' 只有 '+worn.length+' 件有穿着次数，样本太少，这一节现在还说明不了什么，等打卡攒起来再看。');
  txt.push(' 注：每件一年该怎么算、跨季怎么摊、服役几年，都还没定；这一节只呈现单次成本，不做判断。');
  txt.push(''); txt.push('七、淘汰');
  txt.push(' 已淘汰 '+dead.length+' 件，当年花掉 ¥'+Math.round(dead.reduce((s,x)=>s+(Number(x.p)||0),0)).toLocaleString()+'。');

  const html=`<div class="sec-title" style="margin-top:2px"><span class="t">衣橱报告</span><span class="m">${todayStr()}</span></div>
    <div class="hint" style="margin:0 0 10px">${live.length} 件在库 · 累计 ¥${Math.round(allSp).toLocaleString()} · 已淘汰 ${dead.length} 件</div>
    <div class="rptsec">一、各年份 <span style="font-size:10px;color:#A0A0A0;font-family:var(--sans);font-weight:400">件数 / 花费 / 满意率</span></div>
    ${yrRows.map(([y,n,p,r])=>`<div class="frow"><span class="fn">${y}</span><div class="ft"><i style="width:${Math.max(3,Math.round(p/Math.max(1,...yrRows.map(z=>z[2]))*100))}%"></i></div><span class="fv">¥${p.toLocaleString()}</span><span class="fc">${n} 件</span></div>`).join('')}
    <div class="rptsec">二、品类成功率</div>
    ${catRows.map(([k,n,r])=>`<div class="frow"><span class="fn">${k}</span><div class="ft"><i style="width:${r}%;background:#1A1A1A"></i></div><span class="fv">${r}%</span><span class="fc">${n} 件</span></div>`).join('')}
    <div class="rptsec">三、价格带成功率</div>
    ${bandRows.map(([t,n,r])=>`<div class="frow"><span class="fn" style="width:64px">${t}</span><div class="ft"><i style="width:${r||0}%;background:#1A1A1A"></i></div><span class="fv">${r==null?'—':r+'%'}</span><span class="fc">${n} 件</span></div>`).join('')}
    <div class="rptsec">四、颜色与花色</div>
    <p style="font-size:11px;line-height:1.8;color:#6A6A6A">花色／图案单品 ${floral.length} 件，其中穿过 8 次以上的 ${floralWorn} 件。常穿组里花色本来就少，这是你衣柜最稳定的一条规律。</p>
    <div class="rptsec">五、材质</div>
    <p style="font-size:11px;line-height:1.8;color:#6A6A6A">填了材质的里面，天然材质（棉毛丝麻）${nat.length} 件。没填材质的不算在比例里。</p>
    <div class="rptsec">六、回本 <span style="font-size:10px;color:#8A8A8A;font-family:var(--sans);font-weight:400">估算 · 口径未定</span></div>
    <p style="font-size:11px;line-height:1.8;color:#6A6A6A">有穿着次数记录的 ${worn.length} 件里，单次成本 ${tierRows.map(([t,n])=>t+' '+n+' 件').join('、')}。${worn.length<60?'只有 '+worn.length+' 件有穿着次数，样本太少，这一节现在还说明不了什么。':''}「一年至少穿 4 次」这个门槛、跨季单品怎么摊、服役年限，都还只是我拍的假设，所以这里只报单次成本，不下结论。</p>
    <div class="rptsec">七、淘汰</div>
    <p style="font-size:11px;line-height:1.8;color:#6A6A6A">已淘汰 ${dead.length} 件，当年花掉 ¥${Math.round(dead.reduce((s,x)=>s+(Number(x.p)||0),0)).toLocaleString()}。</p>
    <div class="sh-actions"><button class="btn ghost" data-act="close">关闭</button><button class="btn" data-act="rptcopy">复制文本</button></div>
    <textarea id="rptBox" style="display:none">${esc(txt.join('\n'))}</textarea>
    <div style="height:8px"></div>`;
  openSheet(html);
}

function renderMe(){
  const el = document.getElementById('v-me');
  const {years, bars} = spendBars();
  const max = Math.max(1, ...bars.map(b=>b.amount));
  const sum = bars.reduce((s,b)=>s+b.amount,0);
  const cnt = bars.reduce((s,b)=>s+b.count,0);
  const inYear = S.spendYear==='ALL'
    ? ITEMS.filter(x=>x.dt)
    : ITEMS.filter(x=>x.dt && x.dt.slice(0,4)===S.spendYear);
  const noDate = ITEMS.length - ITEMS.filter(x=>x.dt).length;
  const list = monthItems();
  const q = quadCount();
  const ann = ITEMS.filter(x=>x.s||x.f).length;
  const catCount={}; ITEMS.forEach(x=>{ if(x.k) catCount[x.k]=(catCount[x.k]||0)+1; });
  const maxCat = Math.max(...Object.values(catCount));
  const cats = Object.entries(catCount).sort((a,b)=>b[1]-a[1]);
  const dead = ITEMS.filter(x=>x.st==='已淘汰');
  const cut = (()=>{ const d=new Date(Date.now()-90*864e5); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); })();
  const recent = {};
  allChecks().filter(c=>c.d>=cut).forEach(c=>(c.ids||[]).forEach(r=>{ recent[r]=(recent[r]||0)+1; }));
  const byCat = {};
  Object.entries(recent).sort((a,b)=>b[1]-a[1]).forEach(([r,n])=>{ const it=itemById(r); if(!it) return; (byCat[it.k]=byCat[it.k]||[]).push({it,n}); });
  const wearCats = Object.keys(byCat).sort((a,b)=>
    byCat[b].reduce((s,x)=>s+x.n,0)-byCat[a].reduce((s,x)=>s+x.n,0) || byCat[b].length-byCat[a].length);
  const wearCat = (S.wearCat && byCat[S.wearCat]) ? S.wearCat : (wearCats[0]||'');
  const recentList = (byCat[wearCat]||[]).slice(0,10);
  const PS = pendState();
  const pend = PS.ids.length + PS.ck + PS.newN + PS.del;
  const open = S.open || {};
  const fold = (k,title,meta,body)=>`
    <div class="fold${open[k]?' open':''}" data-act="fold" data-k="${k}"><span class="ft">${title}</span><span class="fm">${meta}</span><i class="fv">›</i></div>
    ${open[k]?`<div class="foldbody">${body}</div>`:''}`;

  const sy = S.spendYear || 'ALL';
  const SP = spendOf(sy);
  const mlist = (S.spendSel && sy!=='ALL') ? monthItems() : [];
  const sty = S.stYear || 'ALL';
  const season = stSeasons();
  const seasonLbl = season.length ? SE_ORDER.filter(x=>season.includes(x)).join('+') : '全部';
  const ST = structOf(sty, season);
  const my = S.mxYear || 'ALL';
  const MX = mxOf(my);
  let stList=[], stTitle='';
  if(S.stPick){
    const [prn,psn]=S.stPick.split('|');
    const row=ST.rows.find(r=>r.rn===prn);
    if(row){
      if(!psn){ stTitle=prn+' · 全部 '+row.n+' 件'; stList=row.ids.map(id=>itemById(id)).filter(Boolean); }
      else { const sg=row.segs.find(g=>g[0]===psn); if(sg){ stTitle=prn+' · '+psn+' · '+sg[1]+' 件'; stList=sg[2].map(id=>itemById(id)).filter(Boolean); } }
    }
  }
  const cel = S.mxCell || '喜欢A';
  const monthMax = Math.max(1, ...SP.months);
  const topM = SP.months.indexOf(Math.max(...SP.months));
  const flowMax = Math.max(1, ...SP.flow.map(f=>f.p));
  const SS4 = ['喜欢','不错','一般','后悔'];
  const FF4 = [['A','常穿'],['B','偶尔'],['C','很少'],['D','没穿']];
  let mxCells = '';
  SS4.forEach(sv=>{
    mxCells += `<tr><th class="rl">${sv}</th>`;
    let rn=0, rp=0;
    FF4.forEach(([fv])=>{
      const c = MX.m[sv+fv]; rn+=c.n; rp+=c.amt;
      mxCells += `<td class="c${cel===sv+fv?' on':''}" data-act="mxcell" data-k="${sv+fv}"><div class="mcell"><b>${c.n||'0'}</b><span>${c.n?fmtMoney(c.amt):'—'}</span></div></td>`;
    });
    mxCells += `<td class="tot"><div class="mcell"><b>${rn}</b><span>${fmtMoney(rp)}</span></div></td></tr>`;
  });
  let mxFoot='<tr><th class="rl">合计</th>';
  let grand=0, grandP=0;
  FF4.forEach(([fv])=>{
    const t = SS4.reduce((acc,sv)=>({n:acc.n+MX.m[sv+fv].n, p:acc.p+MX.m[sv+fv].amt}),{n:0,p:0});
    grand+=t.n; grandP+=t.p;
    mxFoot += `<td class="tot"><div class="mcell"><b>${t.n}</b><span>${fmtMoney(t.p)}</span></div></td>`;
  });
  mxFoot += `<td class="tot"><div class="mcell"><b>${grand}</b><span>${fmtMoney(grandP)}</span></div></td></tr>`;
  const mc = MX.m[cel];
  let mTitle, mBody;
  if(!mc || !mc.n){ mTitle='这一格没有衣服'; mBody='这个组合目前是空的。'; }
  else if(my==='ALL' && MX_HAND[cel]){ mTitle=MX_HAND[cel][0]; mBody=MX_HAND[cel][1]; }
  else {
    mTitle = mc.n+' 件，均价 ¥'+mc.avg;
    mBody = '这一格里最多的是'+(mc.top||'—')+(mc.col?'，主色是'+mc.col:'')+'。合计 ¥'+mc.amt.toLocaleString('zh-CN')+'。';
  }
  const celItems = mc ? mc.ids.slice(0,12).map(id=>itemById(id)).filter(Boolean) : [];

  el.innerHTML = `
    <div style="font-size:10px;color:#C8C8C8;text-align:right;margin:-2px 2px 2px">${APP_VER}</div>
    <div class="sec-title" style="margin-top:2px"><span class="t">消费分析</span><span class="m">${ypHTML('sp')}</span></div>
    <div class="spendtop">
      <div><span class="big">¥${Math.round(SP.spend).toLocaleString('zh-CN')}</span>
        <span class="sm">${SP.n} 件${SP.n?' · 均价 ¥'+SP.avg.toLocaleString('zh-CN'):''}</span></div>
      <span class="yrs">${sy==='ALL'?'全部年份':sy+' 年买入'}</span>
    </div>
    <div class="sbar"><i class="ok" style="width:${SP.rate}%"></i><i class="no" style="width:${SP.regret}%"></i></div>
    <div class="slg"><span>满意 ${SP.rate}%（喜欢+不错 ${SP.nok} 件）</span><span>后悔 ${SP.regret}%（含「一般」${SP.nbad} 件）</span></div>
    <div class="four">
      <div><b>${SP.like}</b><span>喜欢</span></div>
      <div><b>${SP.good}</b><span>不错</span></div>
      <div><b>${SP.gray}</b><span>一般</span></div>
      <div><b>${SP.bad}</b><span>后悔</span></div>
    </div>
    <div class="costline"><span>每件满意成本 ¥${SP.persat.toLocaleString('zh-CN')}</span><span>每件喜欢成本 ¥${SP.perlike.toLocaleString('zh-CN')}</span></div>
    <div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:14px">
      <div class="shead"><b>月度花费</b><span>${sy==='ALL'?'全部年份不按月拆':(monthMax>1?((topM+1)+' 月 ¥'+Math.round(SP.months[topM]).toLocaleString('zh-CN')+'，最高'):'')}</span></div>
      ${sy==='ALL'
        ? `<div class="hint" style="margin:0;padding:14px 0">切到具体年份，才按月看。</div>`
        : `<div class="chart" style="height:118px">${SP.months.map((v,i)=>`
            <div class="col" data-act="sbar" data-m="${i+1}"><span class="vlab">${v?fmtMoney(v):''}</span><i class="bar" style="height:${v?Math.max(6,Math.round(v/monthMax*110)):0}px;${S.spendSel===i+1?'background:#5A5A5A':''}"></i></div>`).join('')}</div>
          <div class="xaxis">${SP.months.map((v,i)=>`<span class="${S.spendSel===i+1?'on':''}">${i+1}</span>`).join('')}</div>`
          + (S.spendSel ? `<div class="mheads" style="margin-top:14px"><b>${sy} 年 ${S.spendSel} 月</b><span>${mlist.length} 件 · ¥${Math.round(mlist.reduce((t,x)=>t+(Number(x.p)||0),0)).toLocaleString('zh-CN')}</span></div>
          ${mlist.length?`<div class="slist" id="monthList">${mlist.map(x=>`<div class="t5" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc((x.dt||'').slice(5,10))} · ${money(x.p)}</span></div><span class="n">${x.w?x.w+' 次':'—'}</span></div>`).join('')}</div>`:'<div class="hint">这个月没有记录。</div>'}` : '<div class="hint" style="margin:8px 0 0">点任意一根柱子，看那个月买了什么。</div>')}
    </div>
    <div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:10px">
      <div class="shead"><b>钱流向哪</b><span>${sy==='ALL'?'全部年份':'只算当年买入'}</span></div>
      ${SP.flow.length?SP.flow.map((f,fi)=>`<div class="frow"><span class="fn">${f.g}</span><div class="ft"><i style="width:${Math.round(f.p/flowMax*100)}%;background:${SCOL[fi%6]}"></i></div><span class="fv">¥${f.p.toLocaleString('zh-CN')}</span><span class="fc">${f.n} 件</span></div>`).join(''):'<div class="hint" style="margin:0">这个年份没有记录。</div>'}
    </div>

    <div class="sec-title"><span class="t">衣柜结构</span><span class="m">${ypHTML('st')}</span></div>
    <div class="sstabs">${[['','全部']].concat(SE_ORDER.map(x=>[x,x])).map(([k,t])=>`<button class="sstab${(k?season.includes(k):!season.length)?' on':''}" data-act="stseason" data-s="${k}">${t}</button>`).join('')}</div>
    <div class="ssghint">季节可多选 · 同时选春秋＝两季里任一季能穿都算</div>
    <div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px">
      <div class="sstotal"><b>${seasonLbl}</b><span>${ST.tot} 件可穿</span></div>
      ${ST.rows.map(r=>{
        const mxv = Math.max(1, ...ST.rows.map(z=>z.n));
        if(!r.n) return `<div class="ssr z"><span class="n">${r.rn}</span><div class="bar"></div><span class="v">0</span></div>`;
        return `<div class="ssr"><span class="n" data-act="stpick" data-r="${r.rn}" data-s="">${r.rn}</span><div class="bar">${r.segs.map((sg,k)=>`<i data-act="stpick" data-r="${r.rn}" data-s="${esc(sg[0])}" style="width:${(sg[1]/mxv*100).toFixed(2)}%;background:${SCOL[k%6]}"></i>`).join('')}</div><span class="v" data-act="stpick" data-r="${r.rn}" data-s="">${r.n}</span></div>`
          + (r.segs.length>1?`<div class="sleg">${r.segs.map((sg,k)=>`<span><i style="background:${SCOL[k%6]}"></i>${sg[0]} ${sg[1]}</span>`).join('')}</div>`:'');
      }).join('')}
      ${stList.length?`<div class="mheads" style="margin-top:14px"><b>${stTitle}</b><span>${stList.length} 件 · ¥${Math.round(stList.reduce((t,x)=>t+(Number(x.p)||0),0)).toLocaleString('zh-CN')}</span></div>
      <div class="slist" id="stList">${stList.map(x=>`<div class="t5" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc(x.f||'未标')} · ${money(x.p)}</span></div><span class="n">${x.w?x.w+' 次':'—'}</span></div>`).join('')}</div>
      <div class="hint" style="margin:6px 2px 0">滚动看全部，点一件进详情</div>`:''}
      <p class="ssins">${ST.tot===0 ? `${seasonLbl==='全部'?'':'这个季节'}没有可穿的单品。`
        : ST.tot<25 ? `${seasonLbl==='全部'?'全部季节':seasonLbl+'季'}这年只进了 ${ST.tot} 件：${ST.rows.filter(r=>r.n).map(r=>r.rn+' '+r.n).join('、')}。样本不多，看比例意义有限。`
        : (season.length===1&&season[0]==='冬'&&ST.pants) ? `上装 ${ST.up} 件，裤装只有 ${ST.pants} 条——冬天想穿裤子你只有 ${ST.pants} 个选择，其余靠 ${ST.skirts} 条裙子配打底裤。`
        : `上装 ${ST.up} 件对下装 ${ST.down} 件，比例正常。`}</p>
    </div>
    <div class="hint" style="margin:8px 2px 0">${sty==='ALL'?'全部年份看整个衣柜':'选年份看的是这一年买进、现在还在库的东西'}${S.incShoes?' · 含鞋':' · 不含鞋'}</div>

    <div class="sec-title"><span class="t">喜好分析</span><span class="m">${ypHTML('mx')}</span></div>
    ${quadHTML()}
    <div class="hint" style="margin:10px 2px 0">${(S.mxYear&&S.mxYear!=='ALL')?S.mxYear+' 年买入':'全部年份'} · 已淘汰不计</div>

    <div class="sec-title"><span class="t">预算</span><span class="m">今年花了多少</span></div>
    ${budHTML()}

    <div class="sec-title"><span class="t">年度报告</span><span class="m">快照 · 可命名留存</span></div>
    <div class="rptcard">
      <p>上面几块是看板：你自己切年份、自己点格子。年度报告是一次生成一份完整文档——卷一看这一年发生了什么，卷二看明年怎么花。关键数字留档，以后调出来能跟实际对照。</p>
      <div class="rptlist">
        <span>卷一 · 总账 / 钱流向 / 满意比 / 库存健康度</span>
        <span>卷二 · 总量 / 十二格 / 先花哪几格 / 红线</span>
      </div>
      <button class="rptbtn" data-act="yr">打开年度报告</button>
    </div>

    <div class="sec-title"><span class="t">设置</span><span class="m">全局生效</span></div>
    ${annotPendHTML()}
    ${planStyHTML()}
    <div class="setrow" data-act="tagsopen" style="margin-top:10px"><div><b>标签管理</b><span>品类 · 风格 · 场景，改一次全 App 跟着变</span></div><i>›</i></div>

    ${fold('dead','已淘汰', dead.length+' 件', (()=>{
      if(!dead.length) return '<div class="hint">没有淘汰的衣服。</div>';
      const byK={}, byF={};
      dead.forEach(x=>{ byK[x.k]=(byK[x.k]||0)+1; const f=(x.fa||'未填').trim()||'未填'; byF[f]=(byF[f]||0)+1; });
      const ks=Object.entries(byK).sort((a,b)=>b[1]-a[1]);
      const fs=Object.entries(byF).sort((a,b)=>b[1]-a[1]);
      const sum=dead.reduce((t,x)=>t+(x.p||0),0);
      const now=Date.now();
      const ms=dead.filter(x=>x.dt).map(x=>(now-new Date(x.dt).getTime())/(864e5*30.4));
      const am=ms.length?Math.round(ms.reduce((a,b)=>a+b,0)/ms.length):null;
      const worn=dead.reduce((t,x)=>t+(x.w||0),0);
      const topK=ks[0], topF=fs[0];
      const say = `淘汰集中在 ${topK[0]}（${Math.round(topK[1]/dead.length*100)}%），主要是${fs.slice(0,2).map(([k,v])=>k+' '+v+' 件').join('、')}。下次买 ${topK[0]}，先想清楚场景和面料。`;
      return `
      <div class="dan">
        <div class="ds"><b>${dead.length}</b><span>淘汰件数</span></div>
        <div class="ds"><b>${money(Math.round(sum))}</b><span>花掉的钱</span></div>
        <div class="ds"><b>${money(Math.round(sum/dead.length))}</b><span>均价</span></div>
      </div>
      <div class="dbar">${ks.slice(0,4).map(([k,v])=>`<div class="dl"><span>${esc(k)}</span><i style="width:${Math.round(v/ks[0][1]*100)}%"></i><b>${v}</b></div>`).join('')}</div>
      <div class="dline">原因 · ${fs.map(([k,v])=>`${esc(k)} ${v}`).join(' · ')}</div>
      <div class="dline">${worn?`淘汰前一共只穿了 ${worn} 次`:'几乎都是买了没穿过' }${am!=null?` · 买入到现在平均 ${am} 个月`:''}</div>
      <p class="dsum">${esc(say)}</p>
      <div class="rhead">明细</div>
      ${dead.map(x=>`<div class="t5" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.fa||'—')} · ${money(x.p)}</span></div></div>`).join('')}`;
    })())}
    ${fold('sync','待同步', pend+' 条', `
      <div class="pend"><div class="ph-row"><div><b>${pend?`未写回表格 ${pend} 条`:'衣橱侧没有待同步'}</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">点导出生成一段文本发给我；灵感、待购、决策也会一起带上</span></div>
      <div style="display:flex;gap:8px"><button class="mini ghost" data-act="dump">导出全部</button>${pend?'<button class="mini ghost" data-act="pclear">清空本机</button>':''}</div></div></div>`)}
    ${fold('backup','备份 / 恢复', (NEW_ITEMS.length+LOCAL_CK.length+Object.keys(ANNOT).length)+' 条本机记录', `
      <div class="pend"><div class="ph-row"><div><b>本机备份</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">换手机或清缓存前先存一份</span></div>
      <button class="mini" data-act="bkdump">导出备份</button></div></div>
      <div class="pend" style="margin-top:8px"><div class="ph-row"><div><b>从备份恢复</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">粘贴之前存的那段文本</span></div>
      <button class="mini" data-act="bkrestore">恢复</button></div></div>`)}
    ${fold('ver','检查更新', esc(APP_VER), `
      <div class="pend"><div class="ph-row"><div><b>当前 ${esc(APP_VER)}</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">页面会自己检查新版；万一还停在旧版，点右边强制取最新</span></div>
      <button class="mini" data-act="fresh">检查更新</button></div></div>`)}
    <div class="note">数据来自飞书多维表格「衣橱账本」，共 ${ITEMS.length} 条。页面是本地副本：浏览和标注即时生效，要落到表里得把记录同步回去。</div>
    <div style="height:8px"></div>`;
  const ypm=document.getElementById('yp_sp');
}

/* ===== 82_budget.js · 分析页「预算」块 v2（全年四行视图） =====
   口径（用户 2026-12-25 定）：
   - 硬线 15,000 锁死，不可改；预算总额固定。
   - 版面只给全年一个视图，四个品类各一行；不分季节块展开，
     要看单季用筛选另外切（本期先不做季节切，等数据侧季节标签齐）。
   - 每行：额度 + 已花 + 刻度条（25/50/75 三道刻度 + 右端额度线）。
   - 「已花」= 当前自然年买入的全部件实付价合计（含已淘汰）。
   - 超额：条子变红、报「超 X」、给一条「选一格挪过来」。
   - 不跨年对比：不再出现去年的数。 */

const BUD_TOTAL = 15000;
/* 2026-12-26 升 v4：v3 里存的是 8,511 口径的旧覆盖值（含她手动加过的额度），
   本轮预算口径重算后默认值变了，升 key 让旧覆盖失效回落到新默认。
   用户 2026-12-26 确认：抛开历史 8,511，按现行算法重算并上线 */
const LS_BUD = 'wardrobe_bud_amt_v4';

/* 2027 定稿四类：一律等于下方 BUD_SEASON 三季之和，禁止单独改，
   改就改 BUD_SEASON（口径见 83_year.js 的 YR_GRID_AMT，9,264 版） */
const BUD_PLAN = [
  { k:'外套',  amt:4359, want:5, ks:['外套','开衫','羽绒服','风衣','夹克','大衣','皮衣','西装'] },
  { k:'上装',  amt:1645, want:5, ks:['针织','打底衫','针织背心','卫衣','毛衣','打底','罩衫','T恤','短袖','衬衫','吊带'] },
  { k:'下装',  amt:2610, want:8, ks:['裤装','休闲裤','西裤','短裤','牛仔裤','工装裤','皮裤','裙装'] },
  { k:'连衣裙', amt:650,  want:2, ks:['连衣裙','吊带裙'] }
];

const BUD_YEAR = 2027;              /* 定稿的年度预算年份（默认打开这一年） */
/* 当前在看哪一年：S.budYear 为空时用定稿年 */
function budYr(){ return String(S.budYear || BUD_YEAR); }
function budIsPlanYear(y){ return String(y) === String(BUD_YEAR); }
/* 可选年份：数据里出现过的年份 + 定稿年 + 今年，新的在前 */
function budYears(){
  const st = {};
  const cy0 = new Date().getFullYear();
  ITEMS.forEach(x=>{
    const y=(x.dt||'').slice(0,4);
    if(/^\d{4}$/.test(y) && Number(y) >= cy0-1) st[y]=1;   /* 太旧的年份不占位 */
  });
  st[String(BUD_YEAR)] = 1;
  st[String(new Date().getFullYear())] = 1;
  const cy = new Date().getFullYear();
  for(let y=cy; y<=cy+1; y++) st[String(y)] = 1;   /* 留出下一年，元旦就能用 */
  return Object.keys(st).sort((a,b)=>Number(b)-Number(a));
}

/* 12 格按季拆（9,264 版，与 83_year.js 的 YR_GRID_AMT 逐格一致）
   算法（2026-12-26 定，口径台账已落）：每格 = 该季该品类「喜欢」单价中位数 × 件数；
   某格样本 <3 件时退用全年同品类「喜欢」中位数（夏外套本季仅 1 件，故取全年外套 859）。
   历史 8,511 是逐格人工拼的值，任何一套筛选口径都复现不出，已作废、不再追。
   合计 20 件 / 9,264 元，硬线 15,000，余 5,736。 */
const BUD_SEASON = {
  '夏':  {'外套':1718, '上装':479, '下装':1260, '连衣裙':650},
  '春秋':{'外套':938,  '上装':345, '下装':323,  '连衣裙':0},
  '冬':  {'外套':1703, '上装':821, '下装':1027, '连衣裙':0}
};
const BUD_SG_KEYS = ['夏','春秋','冬'];
function budSg(){ return Array.isArray(S.budSg) ? S.budSg : []; }
function budCapOf(k){
  const all = budAmts()[k];
  const sg = budSg();
  if(!sg.length) return all;
  const base = (BUD_PLAN.find(p=>p.k===k)||{}).amt || 0;
  const part = sg.reduce((t,s)=>t+(((BUD_SEASON[s]||{})[k])||0),0);
  if(!base) return part;
  return Math.round(part * all / base);
}
function budInSg(x){
  const sg = budSg();
  if(!sg.length) return true;
  return sg.some(k=>sgMatch(x,k));
}
function budCatOf(x){
  const k = x.kc || x.k || '';
  for(const r of BUD_PLAN){ if(r.ks.indexOf(k) >= 0) return r.k; }
  return '';
}
function budSpentCat(k){
  return ITEMS.filter(x=>budCatOf(x)===k && (x.dt||'').slice(0,4)===budYr() && budInSg(x))
              .reduce((t,x)=>t+(Number(x.p)||0),0);
}
function budSpentAll(){
  return ITEMS.filter(x=>(x.dt||'').slice(0,4)===budYr())
              .reduce((t,x)=>t+(Number(x.p)||0),0);
}
function budBoughtAll(){
  return ITEMS.filter(x=>(x.dt||'').slice(0,4)===budYr() && !x.del).length;
}
function budBoughtCat(k){
  return ITEMS.filter(x=>budCatOf(x)===k && (x.dt||'').slice(0,4)===budYr() && budInSg(x)).length;
}

/* 用户改过的额度（本地覆盖，默认用 BUD_PLAN 定稿值） */
function budAmts(y){
  y = String(y || budYr());
  const all = lsGet(LS_BUD, null) || {};
  const cut = all[y] || null;
  const isPlan = budIsPlanYear(y);
  const r = {};
  BUD_PLAN.forEach(p=>{
    if(cut && typeof cut[p.k]==='number') r[p.k] = cut[p.k];
    else r[p.k] = isPlan ? p.amt : 0;      /* 只有定稿年有默认额度，别的年从 0 起 */
  });
  return r;
}
function budSetAmt(k, v, y){
  y = String(y || budYr());
  const all = lsGet(LS_BUD, null) || {};
  const cur = Object.assign({}, budAmts(y));
  cur[k] = Math.max(0, Math.round(Number(v) || 0));
  all[y] = cur;
  try{ lsSet(LS_BUD, all); }catch(e){}
  return cur;
}
function budAssigned(){ const a = budAmts(); return Object.keys(a).reduce((t,k)=>t+a[k],0); }

function budHTML(){
  const y = budYr();
  const isPlan = budIsPlanYear(y);
  const assigned = budAssigned();
  const spent = budSpentAll();
  /* 池子：定稿年看「已分额度」，别的年份看硬线（当年没做预算） */
  const base = isPlan ? assigned : BUD_TOTAL;
  const left = base - spent;
  const over = left < 0;
  const pct = base > 0 ? Math.min(100, spent / base * 100) : 0;
  const stdPct = Math.min(100, assigned / BUD_TOTAL * 100);
  const rowSum = BUD_PLAN.reduce((t,p)=>t+budSpentCat(p.k),0);
  const otherSpent = Math.max(0, spent - rowSum);

  const sg = budSg();
  const rows = BUD_PLAN.map(p=>{
    const cap = budCapOf(p.k);
    const sp = budSpentCat(p.k);
    const overRow = cap > 0 && sp > cap;
    const ratio = cap > 0 ? sp / cap : 0;
    const w = cap > 0 ? Math.min(100, Math.round(ratio * 100)) : 0;
    const got = budBoughtCat(p.k);
    const qtxt = (isPlan && !sg.length) ? `${p.want} 件 · 已买 ${got}` : `已买 ${got}`;
    const shW = spent > 0 ? Math.min(100, Math.round(sp / spent * 100)) : 0;
    const bar = cap > 0
      ? `<div class="bud2-trk">
           <i class="${overRow?'ov':''}" style="width:${w}%"></i>
           <span class="tk" style="left:25%"></span><span class="tk" style="left:50%"></span><span class="tk" style="left:75%"></span>
           <em class="${overRow?'hot':''}"></em>
         </div>`
      : `<div class="bud2-trk">${shW>0?`<i class="sh" style="width:${shW}%"></i>`:''}<em></em></div>`;
    let right = '';
    if(cap > 0) right = overRow ? `<span class="ovr">超 ${money(sp - cap)}</span>` : `剩 ${money(cap - sp)}`;
    else if(!isPlan && spent > 0) right = `占 ${Math.round(sp / spent * 100)}%`;
    const tip = overRow
      ? `<div class="bud2-tip">这格超了 <b>${money(sp - cap)}</b><span data-act="budmove" data-k="${esc(p.k)}">选一格挪过来 ›</span></div>`
      : '';
    const open = S.budDrill === p.k;
    return `<div class="bud2-item${open?' open':''}">
    <div class="bud2-row" data-act="buddrill" data-k="${esc(p.k)}">
      <div class="bud2-top">
        <span class="bud2-nm">${esc(p.k)}</span>
        <span class="bud2-q">${qtxt}</span>
        <span class="bud2-amt${cap<=0?' zero':''}" data-act="budedit" data-k="${esc(p.k)}">${cap>0?money(cap):(isPlan?'未分配':'—')}</span>
      </div>
      ${bar}
      <div class="bud2-foot"><span>已花 <b>${money(sp)}</b></span><span>${right}</span></div>
      ${tip}
    </div>
    ${open?budDrillHTML(p, cap, sp):''}
    </div>`;
  }).join('');

  const sgSum = BUD_PLAN.reduce((t,p)=>t+budCapOf(p.k),0);
  const sgSpent = BUD_PLAN.reduce((t,p)=>t+budSpentCat(p.k),0);

  return `
  <div class="bud">
    <div class="bud-hero-top">
      <div>
        <div class="bud-lb">${over?(isPlan?'已经超出额度':'已经超出硬线'):'剩余可花'}</div>
        <div class="bud-big${over?' ov':''}"><span>¥</span>${Math.abs(Math.round(left)).toLocaleString('zh-CN')}</div>
      </div>
      <div class="bud-side"><span class="bud-yr" data-act="budyear">${y} 年 ›</span><br>${isPlan?`已分 ${money(assigned)}`:`硬线 ${money(BUD_TOTAL)}`}</div>
    </div>
    <div class="bud-barline">
      <i class="fill" style="width:${pct}%;${over?'background:#B4644E':''}"></i>
      ${isPlan?`<u class="std" style="left:${stdPct}%"></u>`:''}
      <u class="hl" style="left:100%"></u>
    </div>
    ${isPlan
      ? `<div class="bud-scale"><span>已花 <b>${money(spent)}</b></span><span>已分 <b>${money(assigned)}</b></span><span>硬线 ${money(BUD_TOTAL)}</span></div>
         <div class="bud-spent"><span>${y} 年已买 <b>${budBoughtAll()} 件</b></span><span>未分 ${money(BUD_TOTAL - assigned)}</span></div>`
      : `<div class="bud-scale"><span>已花 <b>${money(spent)}</b></span><span></span><span>硬线 ${money(BUD_TOTAL)}</span></div>
         <div class="bud-spent"><span>${y} 年已买 <b>${budBoughtAll()} 件</b></span><span>${over?`超硬线 ${money(-left)}`:'没超硬线'}</span></div>`}
  </div>
  <div class="bud-sg">
    <span class="lb">季节</span>
    <button class="${!sg.length?'on':''}" data-act="budsg" data-k="全部">全部</button>
    ${BUD_SG_KEYS.map(k=>`<button class="${sg.indexOf(k)>=0?'on':''}" data-act="budsg" data-k="${k}">${k}</button>`).join('')}
    <span class="sum">${!sg.length?'全年 ':sg.join('+')+' '}${isPlan?money(sgSum):money(sgSpent)}</span>
  </div>
  <div class="bud-fold" data-act="budtoggle">
    <span class="t">预算详情</span>
    <span class="m">${BUD_PLAN.length} 类 · ${isPlan?(!sg.length?'已分 ':'本季 ')+money(sgSum):'已花 '+money(sgSpent)}</span>
    <span class="ar${S.budOpen?' up':''}">›</span>
  </div>
  ${S.budOpen?`<div class="bud2-rows${S.budDrill?' drill':''}" style="margin-top:0;border-radius:0 0 14px 14px;border-top:0">${rows}</div>`:''}
  <p class="bud2-note">${isPlan
    ? (spent===0?`${y} 年还没开始买，四格额度都在。<br>`:'')+`四行是衣物四类，鞋包配饰不计入这四格。点品类右边的额度能改；总额 ${money(BUD_TOTAL)} 不动，改一格只是重分。`
    : `${y} 年当年没做预算，四格只报实际花费，加起来 ${money(rowSum)}；另有 ${money(otherSpent)} 是鞋包配饰，不在四行里。`}</p>`;
}

/* ---------- 改额度 ---------- */
function openBudEdit(k){
  const amts = budAmts();
  const cap = amts[k] || 0;
  const others = Object.keys(amts).filter(x=>x!==k).reduce((t,x)=>t+amts[x],0);
  const free = Math.max(0, BUD_TOTAL - others - cap);
  S.budK = k; S.budV = cap; S.budFree = free;
  budPaintSheet('edit');
}
function budPaintSheet(mode){
  const k = S.budK, v = S.budV;
  const amts = budAmts();
  if(mode==='move'){
    const src = Object.keys(amts).filter(x=>x!==k);
    const over = Math.max(0, budSpentCat(k) - (amts[k]||0));
    S.budNeed = over;
    const list = src.map(x=>{
      const sp = budSpentCat(x), cap = amts[x];
      const rest = cap - sp;
      const can = rest > 0;
      return `<div class="buds-pick${can?'':' dis'}${S.budSrc===x?' on':''}" ${can?`data-act="budpick" data-k="${esc(x)}"`:''}>
        <div class="l"><b>${esc(x)}</b><i>额度 ${money(cap)} · 已花 ${money(sp)} · ${can?`还剩 ${money(rest)}`:'已花满'}</i></div>
        <div class="r">${can?(S.budSrc===x?`挪后剩 ${money(rest-over)}`:`还剩 ${money(rest)}`):'不可挪'}</div>
      </div>`;
    }).join('');
    sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
      <div class="sec-title" style="margin-top:2px"><span class="t">从哪格挪 ${money(over)}</span><span class="m">总额不变</span></div>
      <div style="margin-top:10px">${list}</div>
      <p class="bud2-note" style="margin-top:10px">只有还剩钱的格子能挪，满了的灰掉。挪哪儿、挪多少都由你点。</p>
      <div style="display:flex;gap:9px;margin-top:14px">
        <button class="btn ghost" data-act="close" style="flex:0 0 92px">取消</button>
        <button class="btn" data-act="budmovesave" style="flex:1;${S.budSrc?'':'opacity:.45;pointer-events:none'}">${S.budSrc?`从${S.budSrc}挪 ${money(over)}`:'先选一格'}</button>
      </div>
      <div style="height:8px"></div></div>`;
    mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
    return;
  }
  const max = v + S.budFree;
  const over = Math.max(0, budSpentCat(k) - v);
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">改${esc(k)}${budSg().length?'全年':''}额度</span><span class="m">总额 ${money(BUD_TOTAL)} 不变</span></div>
    <div class="buds-step" style="margin-top:12px">
      <button data-act="budminus">−</button><span class="v">${money(v)}</span><button data-act="budplus">＋</button>
    </div>
    <div class="buds-chips">
      <button data-act="budstep" data-v="-100">−100</button>
      <button data-act="budstep" data-v="100">+100</button>
      <button data-act="budstep" data-v="-500">−500</button>
      ${(budSpentCat(k)>0&&budSpentCat(k)<v)?`<button data-act="budfull">补足到花满 ${money(budSpentCat(k))}</button>`:''}
    </div>
    <p class="bud2-note">${budSg().length?`当前在看 ${budSg().join('+')}，这里改的是这个格子的<b>全年</b>额度，各季按比例分。`:''}${over>0?`这格已经超了 ${money(over)}。`:`这格还剩 ${money(v - budSpentCat(k))}。`}未分配 ${money(S.budFree)}，加到上限是 ${money(max)}。</p>
    <div style="display:flex;gap:9px;margin-top:14px">
      <button class="btn ghost" data-act="close" style="flex:0 0 92px">取消</button>
      <button class="btn" data-act="budsave" style="flex:1">保存</button>
    </div>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

/* ---------- 选年份 ---------- */
function openBudYearPick(){
  const ys = budYears();
  const cur = budYr();
  const rows = ys.map(y=>{
    const a = Object.keys(budAmts(y)).reduce((t,k)=>t+budAmts(y)[k],0);
    return `<div class="buds-pick${y===cur?' on':''}" data-act="budyearpick" data-y="${y}">
      <div class="l"><b>${y} 年</b><i>${a>0?`已分 ${money(a)}`:'未设预算'}</i></div>
      <div class="r">${y===cur?'在看':''}</div>
    </div>`;
  }).join('');
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">预算年份</span><span class="m">每年一套额度</span></div>
    <div style="margin-top:10px">${rows}</div>
    <p class="bud2-note" style="margin-top:10px">每年各算各的：额度分开存，已花只看当年买的。硬线 ${money(BUD_TOTAL)} 每年重来。</p>
    <button class="btn ghost" data-act="close" style="width:100%;margin-top:12px">关闭</button>
    <div style="height:8px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

/* ---------- 品类下钻：当年新录入的这件 ---------- */
function budDrillItems(k){
  return ITEMS.filter(x=>budCatOf(x)===k && (x.dt||'').slice(0,4)===budYr() && budInSg(x))
              .sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
}
function budDrillHTML(p, cap, sp){
  const list = budDrillItems(p.k);
  const tot = list.reduce((t,x)=>t+(Number(x.p)||0),0);
  const sg = budSg();
  const sgT = sg.map(v=>v==='夏'?'夏天':(v==='冬'?'冬天':v));
  const when = `今年${sgT.join('+')}`;
  let body;
  if(!list.length){
    body = `<div class="bud2-dempty"><div class="e1">这季还没买过${esc(p.k)}</div>
      <div class="e2">${cap>0?`预算 ${money(cap)} 一分没动`:'这年这件没设预算'}</div></div>`;
  } else {
    body = `<div class="bud2-dl">${list.map(x=>`
      <div class="bud2-drow" data-act="item" data-r="${esc(x.i)}">
        ${x.img?`<img src="${x.img}" alt="">`:`<div class="ph2"></div>`}
        <div class="m2"><b>${esc(x.n)}</b><i>${esc(x.c)} · ${sgLabel(x)||'未标季'} · ${esc((x.dt||'').slice(5))}</i></div>
        <div class="p2"><b>${money(x.p)}</b><i>看衣柜 ›</i></div>
      </div>`).join('')}</div>`;
  }
  return `<div class="bud2-drill">
    <div class="bud2-dh">
      <span class="t">${when}买的${esc(p.k)}</span>
      <span class="s">${list.length} 件 · ${money(tot)}</span>
      <span class="x" data-act="buddrill" data-k="${esc(p.k)}">收起</span>
    </div>
    ${body}
  </div>`;
}

/* ===== 83_year.js · 年度报告（按 2026-12-25 设计稿落地） =====
   口径：
   - 一切派生数字在渲染时现算，不落库、不缓存（改状态后重开即变）。
   - 件数/件次/金额可复算；不出现单位成本、ROI 这类分母是假设的比率。
   - 报告是快照：「生成」时把关键数字冻结成一条记录（本机 localStorage，
     导出后可回写 Base），明细永远现算。
*/
const YR_SG = ['春秋','夏','冬'];
const YR_LAYERS = ['外套','上装','下装','连衣裙'];
const YR_LAYER_KS = {
  '外套':['外套','开衫','羽绒服','风衣','夹克','大衣','皮衣','西装'],
  '上装':['针织','打底衫','针织背心','卫衣','毛衣','打底','罩衫','T恤','短袖','衬衫','吊带'],
  '下装':['裤装','休闲裤','西裤','短裤','牛仔裤','工装裤','皮裤','裙装'],
  '连衣裙':['连衣裙','吊带裙']
};
/* 12 格计划件数（定稿 8,511 版的件数矩阵；金额由喜欢价现算） */
const YR_PLAN = {
  '夏':  {'外套':2,'上装':2,'下装':4,'连衣裙':2},
  '春秋':{'外套':1,'上装':1,'下装':1,'连衣裙':0},
  '冬':  {'外套':2,'上装':2,'下装':3,'连衣裙':0}
};
const LS_YR = 'wardrobe_year_snap_v1';

/* ---------- 基础口径 ---------- */
function yrLive(){ return ITEMS.filter(x=>x.st!=='已淘汰'); }
function yrLayer(x){
  const k = x.kc || x.k || '';
  for(let i=0;i<YR_LAYERS.length;i++){ if(YR_LAYER_KS[YR_LAYERS[i]].indexOf(k)>=0) return YR_LAYERS[i]; }
  return '';
}
function yrSeasons(x){
  const sg = x.sg || [], out = [];
  if(sg.indexOf('夏')>=0) out.push('夏');
  if(sg.indexOf('冬')>=0) out.push('冬');
  if(sg.indexOf('春')>=0 || sg.indexOf('秋')>=0) out.push('春秋');
  return out;
}
function yrInSeason(x,S){ return yrSeasons(x).indexOf(S)>=0; }
function yrStyle(x){ const se = x.se || []; return se[0] || x.se1 || '未标'; }
function yrFreq(x){ const f = String(x.f||''); return 'ABCD'.indexOf(f.charAt(0))>=0 ? f.charAt(0) : ''; }
function yrYear(x){ return (x.dt||'').slice(0,4); }
function yrP(x){ return Number(x.p)||0; }
function yrW(x){ return Number(x.w)||0; }
function yrMedian(a){
  const v = a.slice().sort((x,y)=>x-y);
  if(!v.length) return null;
  const m = Math.floor(v.length/2);
  return Math.round(v.length%2 ? v[m] : (v[m-1]+v[m])/2);
}
function yrPct(a,b){ if(!b) return 0; const v=Math.round(a/b*1000)/10; return v; }

/* ---------- 各节数据 ---------- */
function yrYears(){
  const st = {};
  ITEMS.forEach(x=>{ const y = yrYear(x); if(/^\d{4}$/.test(y)) st[y] = 1; });
  return Object.keys(st).sort().reverse();
}
function yrBook(){   /* 总账：各年份 件数 / 花费 / 件次（含已淘汰——买过就是买过） */
  return yrYears().map(y=>{
    const a = ITEMS.filter(x=>yrYear(x)===y);
    return {y:y, n:a.length, amt:a.reduce((t,x)=>t+yrP(x),0), w:a.reduce((t,x)=>t+yrW(x),0)};
  });
}
function yrFlow(year){   /* 钱流向：四类 + 季节摊分（含已淘汰，口径同上） */
  return YR_LAYERS.map(L=>{
    const a = ITEMS.filter(x=>yrLayer(x)===L && (!year || yrYear(x)===year));
    const byS = {'春秋':0,'夏':0,'冬':0,'不分季':0};
    a.forEach(x=>{
      const ss = yrSeasons(x), p = yrP(x);
      if(!ss.length) byS['不分季'] += p;
      else ss.forEach(s=>{ byS[s] += p/ss.length; });
    });
    return {k:L, n:a.length, amt:a.reduce((t,x)=>t+yrP(x),0), byS:byS};
  });
}
function yrLikePrice(live,L,S){
  const inS = live.filter(x=>yrLayer(x)===L && x.s==='喜欢' && yrInSeason(x,S)).map(yrP);
  if(inS.length>=2) return yrMedian(inS);
  const all = live.filter(x=>yrLayer(x)===L && x.s==='喜欢').map(yrP);
  return yrMedian(all);
}
/* 12 格金额：数据窗口 2026-12-25 实测口径，锁定不再随中位数漂移
   夏 1104·470·1260·572 / 春秋 859·339·323 / 冬 1644·914·1026 = 8,511 */
const YR_GRID_AMT = {
  '春秋|外套':938, '春秋|上装':345, '春秋|下装':323, '春秋|连衣裙':0,
  '夏|外套':1718, '夏|上装':479,  '夏|下装':1260, '夏|连衣裙':650,
  '冬|外套':1703, '冬|上装':821,  '冬|下装':1027, '冬|连衣裙':0
};
function yrGrid(live){
  const g = {}; let total = 0, cnt = 0;
  const colTot = {}, cntTot = {};
  YR_LAYERS.forEach(L=>{ colTot[L]=0; cntTot[L]=0; });
  YR_SG.forEach(S=>{
    g[S] = {};
    YR_LAYERS.forEach(L=>{
      const n = (YR_PLAN[S]||{})[L]||0;
      const price = n ? yrLikePrice(live,L,S) : null;
      const fix = YR_GRID_AMT[S+'|'+L];
      const amt = (fix===undefined) ? ((n&&price) ? n*price : 0) : fix;
      g[S][L] = {n:n, price:price, amt:amt};
      total += amt; cnt += n; colTot[L] += amt; cntTot[L] += n;
    });
  });
  return {g:g, total:total, cnt:cnt, colTot:colTot, cntTot:cntTot};
}
/* 一格：某季某品类的在库件、喜欢、件次、风格结构 */
function yrCell(S,L){
  /* 口径：吊带算内搭基础层，不进「上装」格件数（金额仍计在上装），见实测清单 6/7 */
  const live = yrLive().filter(x=>yrLayer(x)===L && yrInSeason(x,S) && !(L==='上装' && x.k==='吊带'));
  const like = live.filter(x=>x.s==='喜欢');
  const worn = live.reduce((t,x)=>t+yrW(x),0);
  const seasonAll = yrLive().filter(x=>yrInSeason(x,S));
  const seasonWorn = seasonAll.reduce((t,x)=>t+yrW(x),0);
  const styles = {};
  live.forEach(x=>{
    const k = yrStyle(x);
    const o = styles[k] = styles[k] || {n:0, like:0, w:0, id:[]};
    o.n++; if(x.s==='喜欢') o.like++; o.w += yrW(x); o.id.push(x.i);
  });
  const rows = Object.keys(styles).map(k=>({k:k, n:styles[k].n, like:styles[k].like, w:styles[k].w, ids:styles[k].id})).sort((a,b)=>b.n-a.n);
  return {S:S,L:L, n:live.length, like:like.length, w:worn, share:yrPct(worn,seasonWorn), seasonWorn:seasonWorn, rows:rows,
          rate:yrPct(like.length, live.length)};
}
/* 同风格上下游件数（用于缺口归因） */
function yrStyleCount(S,L){
  const o = {};
  yrLive().filter(x=>yrLayer(x)===L && yrInSeason(x,S) && !(L==='上装' && x.k==='吊带')).forEach(x=>{
    const k = yrStyle(x); o[k] = (o[k]||0)+1;
  });
  return o;
}
/* 缺口诊断：横向（同风格对层）纵向（同季外层）
   口径：缺口按「件数差」排，不按比例的奇偶；上装找缺下装，下装找孤岛或反超。 */
function yrGap(S,L){
  const up = yrStyleCount(S,'上装');
  const down = yrStyleCount(S,'下装');
  const outer = yrStyleCount(S,'外套');
  const out = {tag:'', tagCls:'b', evidence:'', cross:[], vert:[], conclusion:''};
  const keysDesc = o=>Object.keys(o).sort((a,b)=>o[b]-o[a]);
  if(L==='上装'){
    out.cross = keysDesc(up).map(k=>({k:k, a:up[k], b:down[k]||0}));
    const cand = out.cross.filter(r=>r.a>=6 && r.a-r.b>=2).sort((x,y)=>(y.a-y.b)-(x.a-x.b));
    if(cand.length){
      const c = cand[0];
      out.tag = '缺同风格下装'; out.tagCls = 'b';
      out.evidence = c.k+' '+c.a+' 件上衣，同风格下装只有 '+c.b+' 条。';
      out.conclusion = '卡住的是'+cand.slice(0,2).map(r=>r.k+' '+r.a+' 件').join('、')+'上衣——它们的下装分别只有 '+cand.slice(0,2).map(r=>r.b+' 条').join(' 和 ')+'。';
    } else out.conclusion = '这一格的上装和同风格下装基本对得上。';
    out.vert = keysDesc(outer).map(k=>({k:k, v:outer[k]}));
  } else if(L==='下装'){
    out.cross = keysDesc(down).map(k=>({k:k, a:down[k], b:up[k]||0}));
    const solo = out.cross.filter(r=>r.a>=4 && !r.b).sort((x,y)=>y.a-x.a);
    const over = out.cross.filter(r=>r.a>=3 && r.b-r.a>=3).sort((x,y)=>(y.b-y.a)-(x.b-x.a));
    if(solo.length){
      const c = solo[0];
      out.tag = '缺同风格上衣'; out.tagCls = 'b';
      out.evidence = c.k+' '+c.a+' 条下装，同风格上衣 0 件。';
      out.conclusion = c.k+' 这条线在你衣柜里是孤岛——没有同风格上衣能配它。';
    } else if(over.length){
      const c = over[0];
      out.tag = '数量够，配不上'; out.tagCls = 'g';
      out.evidence = '同风格上衣 '+c.b+' 件，下装只有 '+c.a+' 条。';
      out.conclusion = '不缺裤子，缺的是「配得上那 '+c.b+' 件上衣」的那一条。';
    } else {
      out.tag = '基本对得上'; out.tagCls = 'g';
      out.evidence = '这一格上下装的风格件数大致匹配。';
      out.conclusion = '没有明显断点。';
    }
    out.vert = keysDesc(outer).map(k=>({k:k, v:outer[k]}));
  }
  /* 夏：外层缺口压过一切 */
  if((L==='上装'||L==='下装') && S==='夏'){
    const outerN = Object.keys(outer).reduce((t,k)=>t+outer[k],0);
    if(outerN<=3){
      out.tag = '缺外层'; out.tagCls = 'b';
      out.evidence = '夏外搭全库只有 '+outerN+' 件，而夏上衣 '+(Object.keys(up).reduce((t,k)=>t+up[k],0))+' 件。';
      out.conclusion = '夏上衣本季 '+yrCell('夏','上装').w+' 件次打卡——不是不喜欢，是没有外面那一层能穿出门。';
    }
  }
  return out;
}
/* 库存健康度：整体 + 三季 */
function yrHealth(){
  const live = yrLive();
  const pick = a=>{
    const c = {A:0,B:0,C:0,D:0,U:0};
    a.forEach(x=>{ const f = yrFreq(x); if(f) c[f]++; else c.U++; });
    return c;
  };
  const all = pick(live);
  const seasons = YR_SG.map(S=>{
    const a = live.filter(x=>yrInSeason(x,S));
    const c = pick(a);
    const dead = c.C + c.D;
    return {S:S, n:a.length, c:c, dead:dead, deadPct:yrPct(dead, a.length), alivePct:yrPct(c.A+c.B, a.length)};
  });
  return {all:all, n:live.length, seasons:seasons, deadAll: all.C+all.D, deadPct: yrPct(all.C+all.D, live.length)};
}
/* 某季风格占比（点开用） */
function yrSeasonStyles(S){
  const a = yrLive().filter(x=>yrInSeason(x,S));
  const m = {};
  a.forEach(x=>{
    const k = yrStyle(x);
    const o = m[k] = m[k] || {k:k, n:0, dead:0};
    o.n++; const f = yrFreq(x); if(f==='C'||f==='D') o.dead++;
  });
  return Object.keys(m).map(k=>m[k]).sort((x,y)=>y.n-x.n);
}
/* 优先级：按「卡住的喜欢件数」排，不按金额；外套层只有夏缺外层这一条 */
function yrPriority(){
  const rows = [];
  ['春秋','冬'].forEach(S=>{
    ['上装','下装'].forEach(L=>{
      const c = yrCell(S,L), g = yrGap(S,L);
      if(!g.tag || g.tag==='基本对得上') return;
      const first = (g.cross||[])[0];
      const row = first ? c.rows.filter(r=>r.k===first.k)[0] : null;
      const stuck = row ? row.like : 0;
      if(stuck>0) rows.push({S:S, L:L, stuck:stuck, gap:g, cell:c});
    });
  });
  const cUp = yrCell('夏','上装'), cDn = yrCell('夏','下装');
  if(cUp.like + cDn.like > 0){
    rows.push({S:'夏', L:'外套', stuck:cUp.like+cDn.like,
      gap:{tag:'缺外层', evidence:'夏上衣 '+cUp.n+' 件、下装 '+cDn.n+' 件，外搭全库只有 3 件。'},
      cell:cUp});
  }
  return rows.sort((a,b)=>b.stuck-a.stuck);
}
/* 关键数字（快照用） */
function yrKeys(){
  const live = yrLive();
  const book = yrBook();
  const cur = book[0] || {y:String(new Date().getFullYear()), n:0, amt:0, w:0};
  const flow = yrFlow(cur.y);
  const h = yrHealth();
  const gr = yrGrid(live);
  const cat = {};
  flow.forEach(f=>cat[f.k] = Math.round(f.amt));
  return {
    year: cur.y,
    total: Math.round(cur.amt),
    count: cur.n,
    worn: cur.w,
    cat: cat,
    dead: h.seasons.map(s=>s.deadPct),
    gridTotal: Math.round(gr.total),
    gridCnt: gr.cnt,
    gridCol: YR_LAYERS.map(L=>Math.round(gr.colTot[L]))
  };
}

/* ---------- 快照存储（本机） ---------- */
function yrSnaps(){ return lsGet(LS_YR, []) || []; }
function yrSaveSnaps(a){ return lsSet(LS_YR, a); }
function yrSnapNew(name){
  const snaps = yrSnaps();
  const keys = yrKeys();
  const rec = {id:'y'+Date.now(), name:String(name||'').trim()||(keys.year+' 年度报告'), at: new Date().toISOString().slice(0,16).replace('T',' '), keys:keys};
  snaps.unshift(rec);
  yrSaveSnaps(snaps);
  return rec;
}
function yrSnapDel(id){
  yrSaveSnaps(yrSnaps().filter(s=>s.id!==id));
}

/* ---------- 渲染 ---------- */
function yrChip(S){ return S; }
function yrBar(segs, h){
  /* segs: [{w, c}] 按比例 */
  const tot = segs.reduce((t,s)=>t+(s.w||0),0) || 1;
  return `<div class="yr-bar" style="height:${h||9}px">`+
    segs.map(s=>`<i style="flex:${(s.w/tot*100).toFixed(2)};background:${s.c}"></i>`).join('')+`</div>`;
}
const YR_COL = {
  '知性优雅':'#8E7F9E','文艺复古':'#A8846A','休闲通勤':'#7E8F95','功能型':'#8A9A6E',
  '明媚少女':'#D9A05B','时尚酷感':'#5F6B7A','千金':'#C4A484','利落正式':'#9A9384','未标':'#CFC6B7'
};
function yrStyleColor(k){ return YR_COL[k] || '#CFC6B7'; }
const YR_SEA_COL = {'春秋':'#8A9A6E','夏':'#D9A05B','冬':'#6C819B','不分季':'#CFC6B7'};

function renderYearReport(){
  const live = yrLive();
  const book = yrBook();
  const cur = book[0] || {y:String(new Date().getFullYear()), n:0, amt:0, w:0};
  const prev = book[1] || null, prev2 = book[2] || null;
  const flow = yrFlow(cur.y);
  const flowAll = yrFlow(null);
  const h = yrHealth();
  const gr = yrGrid(live);
  const keys = yrKeys();
  const snaps = yrSnaps();

  /* ① 封面 + 总账 */
  const maxAmt = Math.max(1, ...book.map(b=>b.amt));
  const bookRows = book.slice(0,3).map(b=>`
    <div class="yr-fr"><span class="n">${b.y}</span>
      <div class="t"><i style="width:${Math.max(4,Math.round(b.amt/maxAmt*100))}%"></i></div>
      <span class="v">¥${b.amt.toLocaleString('zh-CN',{maximumFractionDigits:0})}</span>
      <span class="c">${b.n} 件</span><span class="c">${b.w} 件次</span></div>`).join('');

  /* ② 钱流向 */
  const flowMax = Math.max(1, ...flow.map(f=>f.amt));
  const flowRows = flow.filter(f=>f.n).map(f=>{
    const segs = ['夏','春秋','冬','不分季'].map(k=>({w:f.byS[k], c:YR_SEA_COL[k]})).filter(s=>s.w>0);
    return `<div class="yr-flow">
      <div class="fl"><span class="k">${f.k}</span><span class="n">${f.n} 件</span></div>
      <div class="fb">${yrBar(segs,10)}</div>
      <div class="fv">¥${Math.round(f.amt).toLocaleString('zh-CN')}</div>
      <div class="fp">${yrPct(f.amt, cur.amt)}%</div>
    </div>`;
  }).join('');

  /* ③ 满意比 6 卡 */
  const cells = [];
  ['春秋','冬','夏'].forEach(S=>{ ['上装','下装'].forEach(L=>{ const c = yrCell(S,L); if(c.n) cells.push(c); }); });
  const cardsHTML = cells.map(c=>{
    const gap = yrGap(c.S,c.L);
    const top = c.rows.slice().sort((a,b)=>b.like-a.like)[0] || c.rows[0];
    const segs = c.rows.filter(r=>r.like).map(r=>({w:r.like, c:yrStyleColor(r.k)}));
    const snum = `${c.n} 件 · 喜欢 ${c.like} · 穿着 ${c.w} 件次${c.share?(' · 占本季 '+c.share+'%'):''}`;
    const tpl = `${c.S}的${c.L}你标了喜欢的 <b>${c.like} 件</b>，但穿着 <b>${c.w} 件次</b>${c.share?`，占全季度件次的 ${c.share}%`:''}。${top?`其中<b>${top.k}</b>你喜欢 ${top.like} 件，只穿过 ${top.w} 件次。`:''}`;
    return `<div class="yr-card" data-act="yrcell" data-s="${c.S}" data-l="${c.L}">
      <div class="ch"><span class="nm">${c.S} · ${c.L}</span><span class="pct">${c.rate}%<s> / </s>${100-c.rate}%</span></div>
      <div class="cbar"><div class="ok" style="width:${c.rate}%">${segs.length?yrBar(segs,9):''}</div><div class="no" style="width:${100-c.rate}%"></div></div>
      <div class="cnum">${snum}</div>
      <p class="ctxt">${tpl}</p>
      ${gap.tag?`<div class="cwhy"><span class="wt ${gap.tagCls}">${gap.tag}</span>${esc(gap.evidence)}</div>`:''}
      <div class="cmore">点开看风格明细 ›</div>
    </div>`;
  }).join('');

  /* ④ 库存健康度 */
  const hAll = h.all;
  const ovBar = `<div class="yr-ov">
    <div class="sg" style="flex:${hAll.A};background:#2A2521">A ${hAll.A}</div>
    <div class="sg" style="flex:${hAll.B};background:#8C8575">B ${hAll.B}</div>
    <div class="sg" style="flex:${hAll.C};background:#CFC7B6;color:#5A5346">C ${hAll.C}</div>
    <div class="sg d" style="flex:${hAll.D};background:#B4644E">D ${hAll.D}</div>
  </div>`;
  const hRows = h.seasons.map(s=>`
    <div class="yr-sr" data-act="yrseason" data-s="${s.S}">
      <div class="srt"><span class="nm">${s.S}</span><span class="cnt">${s.n} 件</span>
        <span class="dead ${s.deadPct>=55?'bad':s.deadPct>=40?'mid':'good'}">${s.deadPct}% 死库存 ›</span></div>
      ${yrBar([{w:s.c.A,c:'#2A2521'},{w:s.c.B,c:'#8C8575'},{w:s.c.C,c:'#CFC7B6'},{w:s.c.D,c:'#B4644E'}],13)}
      <div class="srn">A ${s.c.A} · B ${s.c.B} · C ${s.c.C} · D ${s.c.D}</div>
    </div>`).join('');
  const worst = h.seasons.slice().sort((a,b)=>b.deadPct-a.deadPct)[0];
  const best = h.seasons.slice().sort((a,b)=>a.deadPct-b.deadPct)[0];
  const st = yrSeasonStyles(worst.S);
  const stTop = st.slice(0,2).map(x=>x.k).join('和');
  const hSum = `只有<b>${best.S}</b>的结构相对健康：${best.n} 件里 ${best.alivePct}% 是常穿或偶尔穿。<b>${h.seasons.filter(s=>s.S!=='冬').map(s=>s.S+' '+s.n+' 件里 '+s.deadPct+'% 是死库存').join('，')}</b>——买得最多的那一季，穿得最少。死库存集中在<b>${stTop}</b>。`;

  /* ⑤ 卷二 12 格 */
  const gRows = YR_SG.map(S=>{
    const cells = YR_LAYERS.map(L=>{
      const c = gr.g[S][L];
      return `<div class="gcell${c.amt?' ck':''}" ${c.amt?`data-act="yrgrid" data-s="${S}" data-l="${L}"`:''}>
        <div class="a">${c.amt?Math.round(c.amt).toLocaleString('zh-CN'):'—'}</div>
        <div class="p">${c.n} 件</div></div>`;
    }).join('');
    return `<div class="grow"><div class="gs">${S}</div>${cells}</div>`;
  }).join('');
  const gSum = `<div class="grow sum"><div class="gs">合计</div>${YR_LAYERS.map(L=>`<div class="gcell"><div class="a">${Math.round(gr.colTot[L]).toLocaleString('zh-CN')}</div><div class="p">${gr.cntTot[L]} 件</div></div>`).join('')}</div>`;

  /* ⑥ 优先级 */
  const pri = yrPriority().slice(0,3);
  const priHTML = pri.map((p,i)=>{
    const gap = p.gap || yrGap(p.S,p.L);
    const rec = YR_RECO[p.S+'|'+p.L] || null;
    const price = gr.g[p.S][p.L].price;
    return `<div class="yr-pri"><div class="pn">${i+1}</div>
      <div class="pb"><b>${p.S} · ${p.L}${rec&&rec.n?(' '+rec.n):''}</b><i>${esc(gap.evidence||'')}</i></div>
      <span class="pa">¥${price?Math.round(price).toLocaleString('zh-CN'):'—'}</span></div>`;
  }).join('');

  /* ⑦ 历史 */
  const histHTML = snaps.length ? snaps.map(s=>`
    <div class="yr-hi" data-act="yrload" data-id="${s.id}">
      <div class="hh"><span class="hn">${esc(s.name)}</span>${s.id===snaps[0].id?'<span class="ht">最新</span>':''}</div>
      <div class="hm">${esc(s.at)}</div>
      <div class="hv">¥${Math.round(s.keys.total).toLocaleString('zh-CN')} · ${s.keys.count} 件 · 死库存 ${s.keys.dead[0]}%/${s.keys.dead[1]}%/${s.keys.dead[2]}%</div>
    </div>`).join('') : '<div class="yr-empty">还没有生成过报告。点右上角 ＋ 生成第一份。</div>';

  const html = `
  <div class="yr-wrap" data-act="yrnop">
    <div class="yr-cover">
      <div class="cv-k">WARDROBE REPORT</div>
      <div class="cv-t">${cur.y} 年度报告</div>
      <div class="cv-m">生成于 ${new Date().toISOString().slice(0,10)} · 快照，不随衣柜更新</div>
      <div class="cv-kpi">
        <div><b>${cur.n}</b><span>今年买入</span></div>
        <div><b>¥${Math.round(cur.amt).toLocaleString('zh-CN')}</b><span>共 ${cur.w} 件次</span></div>
        <div><b>${live.length}</b><span>在库</span></div>
        <div><b>${h.deadPct}%</b><span>死库存</span></div>
      </div>
      <div class="yr-volrow"><span class="vol">卷一</span><span class="ln"></span><span class="no">1 / 2</span></div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">01</span><span class="t">总账</span></div>
      ${bookRows}
      <div class="yr-note">${prev?`花得最多的是 ${cur.y} 年，比 ${prev.y} 年多 ¥${Math.round(cur.amt-prev.amt).toLocaleString('zh-CN')}。`:'—'}</div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">02</span><span class="t">钱流向哪</span></div>
      <div class="yr-leg">${['夏','春秋','冬','不分季'].map(k=>`<span><i style="background:${YR_SEA_COL[k]}"></i>${k}</span>`).join('')}</div>
      ${flowRows}
      <div class="yr-note">${(()=>{
        const top = flow.slice().sort((a,b)=>b.amt-a.amt)[0];
        const und = flow.reduce((t,f)=>t+f.byS['不分季'],0);
        return `最多的是${top.k} ¥${Math.round(top.amt).toLocaleString('zh-CN')}（${yrPct(top.amt,cur.amt)}%）。${und?`另有 ¥${Math.round(und).toLocaleString('zh-CN')} 没标季节。`:''}`;
      })()}</div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">03</span><span class="t">你喜欢的，真的在穿吗</span></div>
      <div class="yr-note">每张卡是一个季节 × 品类。长条左段是标了「喜欢」的，按风格分色；右段灰是没标喜欢。点开看完整明细。</div>
      ${cardsHTML}
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">04</span><span class="t">库存健康度</span></div>
      <div class="yr-card" style="padding:12px">${ovBar}
        <div class="yr-note" style="margin:8px 0 0">在库 ${h.n} 件 · A 常穿 / B 偶尔 / C 很少 / D 没穿</div>
      </div>
      <div class="yr-card yr-hb">${hRows}</div>
      <div class="yr-sum">${hSum}<br><span class="fine">跨季单品在各季重复计入，三季相加 ${h.seasons.reduce((t,s)=>t+s.n,0)} 件 ＞ 在库 ${h.n} 件。</span></div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">05</span><span class="t">卷一小结</span></div>
      <div class="yr-sum">这一年${
        (()=>{ const ov = Math.round(cur.amt - (window.BUD_TOTAL||15000)); return ov>0?`超支 <b>¥${ov.toLocaleString('zh-CN')}</b>，`:'没有超支，'; })()
      }但重点不是超支——是这 ${Math.round(cur.amt).toLocaleString('zh-CN')} 里，有相当一部分花在了<b>「单品成立、组合不成立」</b>的衣服上：单看每件都不错，穿出门却找不到配。<br><br>一句话记这一年：<b>买得最多的那一季，是穿得最少的那一季</b>。</div>
    </div>

    <div class="yr-vdiv"></div>
    <div class="yr-volhead"><span class="vol">卷二</span><span class="ln"></span><span class="no">明年怎么花</span></div>
    <div class="yr-vnote">未发生 · 可以改 · 这是计划不是事实</div>

    <div class="yr-sec"><div class="sh"><span class="n">01</span><span class="t">总量</span></div>
      <div class="yr-tot">
        <div><span class="k">硬线</span><b>15,000</b></div>
        <div><span class="k">已分</span><b>${Math.round(gr.total).toLocaleString('zh-CN')}</b></div>
        <div><span class="k">留机动</span><b class="red">${Math.round(15000-gr.total).toLocaleString('zh-CN')}</b></div>
      </div>
      <div class="yr-totbar"><i style="width:${Math.round(gr.total/15000*100)}%"></i><em style="width:${100-Math.round(gr.total/15000*100)}%"></em></div>
      <div class="yr-note">已分 ${Math.round(gr.total/15000*100)}% · 去年同样的 15,000，花掉了 ¥${Math.round(cur.amt).toLocaleString('zh-CN')}</div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">02</span><span class="t">十二格</span></div>
      <div class="yr-grid">
        <div class="grow head"><div class="gs"></div>${YR_LAYERS.map(L=>`<div class="gcell"><div class="p">${L}</div></div>`).join('')}</div>
        ${gRows}${gSum}
      </div>
      <div class="yr-note">每格金额 = 件数 × 该季该品类的「喜欢价」中位数。点任意一格看这格该买什么。</div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">03</span><span class="t">先花哪几格</span></div>
      ${priHTML||'<div class="yr-note">没有卡住的格。</div>'}
      <div class="yr-note">排序按「卡住的喜欢件数」，不按金额。</div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">04</span><span class="t">红线</span></div>
      <div class="yr-red">
        <div><s>✕</s>黑白灰打底衫<i>已有存量，再买就是重复</i></div>
        <div><s>✕</s>白 / 亚麻 / 蕾丝上衣<i>这一类已经买到饱和</i></div>
        <div><s>✕</s>墨绿、藏青<i>上身显旧，压气色</i></div>
        <div><s>✕</s>夏季通勤款连衣裙<i>要能约会拍照的，不要班味</i></div>
      </div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">05</span><span class="t">卷二承诺</span></div>
      <div class="yr-sum">这份是<b>计划</b>，不是事实。${Math.round(gr.total).toLocaleString('zh-CN')} 是打算怎么花，不是已经花掉。<br>明年同一天重新生成一份，拿它跟实际对照——<b>差在哪，就是明年的诊断。</b></div>
    </div>

    <div class="yr-sec"><div class="sh"><span class="n">▤</span><span class="t">历史报告</span></div>
      <div class="yr-btnrow"><div class="yr-btn" data-act="yrnew">＋ 生成新报告</div><div class="yr-btn ghost" data-act="yrdump">导出快照</div></div>
      ${histHTML}
      <div class="yr-note">快照存在本机，导出后可回写飞书 Base「年度报告快照」表。点开任意一份看到的是<b>生成那天</b>的数字。</div>
    </div>

    <div class="yr-appx">附录 · 价格带 / 颜色花色 / 材质结构 / 淘汰记录<span>在分析页下方</span></div>
    <div style="height:24px"></div>
  </div>`;
  openSheet(html);
}

/* 卡片明细 sheet */
function yrOpenCell(S,L){
  const c = yrCell(S,L);
  const gap = yrGap(S,L);
  const sum = c.w;
  const rowsHTML = c.rows.map(r=>`
    <div class="yr-sty"><span class="dot" style="background:${yrStyleColor(r.k)}"></span>
      <span class="nm">${r.k}</span>
      <div class="sb"><i style="width:${Math.round(r.n/(c.rows[0].n||1)*100)}%;background:${yrStyleColor(r.k)}"></i></div>
      <span class="sc"><span><b>${r.n}</b> 件</span><em>喜 ${r.like} · 穿 ${r.w}</em></span></div>`).join('');
  const top = c.rows.slice().sort((a,b)=>b.like-a.like)[0];
  const html = `
  <div class="yr-detail">
    <div class="dh"><div><div class="dt">${S} · ${L}</div><div class="du">${c.n} 件 · 满意 ${c.rate}%（喜欢 ${c.like} 件）</div></div>
      <div class="dc" data-act="yrback">✕</div></div>
    <div class="yr-k4">
      <div><span>件数</span><b>${c.n}</b></div>
      <div><span>喜欢</span><b>${c.like}<small>件</small></b></div>
      <div><span>穿着件次</span><b>${c.w}</b></div>
      <div><span>占本季</span><b>${c.share}<small>%</small></b></div>
    </div>
    <div class="yr-slb">风格结构<em>件数 / 喜欢 / 穿过</em></div>
    ${rowsHTML}
    <div class="yr-kpi-note">${S}的${L}你标了喜欢的 <b>${c.like} 件</b>，但穿着 <b>${c.w} 件次</b>${c.share?`，占全季度件次的 ${c.share}%`:''}。${top?`其中<b>${top.k}</b>你喜欢 ${top.like} 件，只穿过 ${top.w} 件次。`:''}</div>
    <div class="yr-gap">
      <div class="gt">缺口诊断 · 这一格缺什么</div>
      <div class="gr"><span class="gk">横向</span><span class="gv">同风格${L==='上装'?'下装':'上装'}：${(gap.cross||[]).slice(0,3).map(r=>r.k+' '+r.a+' ↔ '+r.b).join(' ｜ ')}</span></div>
      <div class="gr"><span class="gk">纵向</span><span class="gv">同季外层：${(gap.vert||[]).slice(0,3).map(r=>r.k+' '+r.v).join(' · ')||'—'}</span></div>
      <div class="gr"><span class="gk">结论</span><span class="gv">${esc(gap.conclusion||gap.evidence||'—')}</span></div>
    </div>
    <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">返回报告</div></div>
    <div style="height:20px"></div>
  </div>`;
  openSheet(html);
}

/* 季节 sheet */
function yrOpenSeason(S){
  const rows = yrSeasonStyles(S);
  const tot = rows.reduce((t,r)=>t+r.n,0);
  const worstH = yrHealth().seasons.find(s=>s.S===S) || {deadPct:0,n:0};
  const html = `
  <div class="yr-detail">
    <div class="dh"><div><div class="dt">${S} · ${tot} 件</div><div class="du">死库存 ${worstH.n-worstH.n+ (rows.reduce((t,r)=>t+r.dead,0))} 件（${worstH.deadPct}%）· 常穿或偶尔穿 ${tot - rows.reduce((t,r)=>t+r.dead,0)} 件</div></div>
      <div class="dc" data-act="yrback">✕</div></div>
    <div class="yr-slb">这季的风格占比<em>件数 / 死库存</em></div>
    ${rows.map(r=>`<div class="yr-sty"><span class="dot" style="background:${yrStyleColor(r.k)}"></span>
      <span class="nm">${r.k}</span>
      <div class="sb"><i style="width:${Math.round(r.n/(rows[0].n||1)*100)}%;background:${yrStyleColor(r.k)}"></i></div>
      <span class="sc"><span><b>${r.n}</b> 件</span><em>死 ${r.dead}</em></span></div>`).join('')}
    <div class="yr-gap">
      <div class="gt">这一季的问题</div>
      <div class="gr"><span class="gk">集中</span><span class="gv">${rows.slice(0,2).map(r=>r.k+' '+r.n+' 件（死 '+r.dead+'）').join('、')}，占这一季 ${yrPct(rows.slice(0,2).reduce((t,r)=>t+r.n,0), tot)}%。</span></div>
      <div class="gr"><span class="gk">对比</span><span class="gv">${(()=>{const b = rows.slice().sort((a,b)=>(a.dead/a.n)-(b.dead/b.n))[0]; return b?`${b.k} ${b.n} 件只死 ${b.dead} 件——它的搭配对象是有的。`:'';})()}</span></div>
    </div>
    <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">返回报告</div></div>
    <div style="height:20px"></div>
  </div>`;
  openSheet(html);
}

/* 12 格 sheet：推荐卡（文案来自 YR_RECO，数据窗口填；没填就显示待补） */
let YR_RECO = window.YR_RECO || {};
function yrOpenGrid(S,L){
  const live = yrLive();
  const gr = yrGrid(live);
  const c = gr.g[S][L];
  const rec = YR_RECO[S+'|'+L] || null;
  const gap = yrGap(S,L);
  const items = rec && rec.items ? rec.items : [];
  const body = items.length ? items.map((it,i)=>`
    <div class="yr-rec"><div class="rn">${i+1}</div><div class="rb">
      <div class="rt">${esc(it.title||'')}</div>
      ${it.color?`<div class="rz"><span class="sw" style="background:${it.hex||'#ccc'}"></span><span>${esc(it.color)}${it.mat?' · '+esc(it.mat):''}</span></div>`:''}
      <div class="rr">${esc(it.why||'')}</div></div></div>`).join('')
    : `<div class="yr-empty">这一格的推荐还没写。<br><span style="font-size:10px">件数、预算、喜欢价已算好，等数据窗口填品类 / 颜色 / 理由。</span></div>`;
  const html = `
  <div class="yr-detail">
    <div class="dh"><div><div class="dt">${S} · ${L}</div><div class="du">${c.n} 件 · 预算 ¥${Math.round(c.amt).toLocaleString('zh-CN')}${c.price?` · 每件 ¥${Math.round(c.price).toLocaleString('zh-CN')}`:''}</div></div>
      <div class="dc" data-act="yrback">✕</div></div>
    <div class="yr-slb">买什么<em>颜色 · 依据</em></div>
    ${body}
    <div class="yr-gap">
      <div class="gt">为什么是这 ${c.n} 件</div>
      <div class="gr"><span class="gk">缺口</span><span class="gv">${esc(gap.evidence||gap.conclusion||'—')}</span></div>
      ${rec&&rec.avoid?`<div class="gr"><span class="gk">不买</span><span class="gv">${esc(rec.avoid)}</span></div>`:''}
    </div>
    ${rec&&rec.wish?`<div class="yr-link">🔗 对得上 <b>年度待购清单 · ${esc(rec.wish)}</b></div>`:''}
    <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">返回报告</div></div>
    <div style="height:20px"></div>
  </div>`;
  openSheet(html);
}

/* 生成新报告：命名 */
function yrOpenNew(){
  const keys = yrKeys();
  const base = keys.year + ' 年度报告';
  const same = yrSnaps().filter(s=>s.name.indexOf(base)===0).length;
  const def = same ? base+'（'+(same+1)+'）' : base;
  const html = `
  <div class="yr-detail">
    <div class="dh"><div><div class="dt">生成新报告</div><div class="du">用当前 ${yrLive().length} 件数据重算一遍</div></div>
      <div class="dc" data-act="yrback">✕</div></div>
    <div class="yr-lb">报告名称</div>
    <input class="yr-inp" id="yrName" value="${esc(def)}">
    <div class="yr-gap" style="margin-top:14px">
      <div class="gr"><span class="gk">保留</span><span class="gv">旧的报告不会被覆盖，都留在历史里。</span></div>
      <div class="gr"><span class="gk">冻结</span><span class="gv">总花费、件数、件次、四类金额、三季死库存率、12 格合计——就这几个数。明细永远现算。</span></div>
    </div>
    <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">取消</div><div class="yr-btn" data-act="yrsave">生成</div></div>
    <div style="height:20px"></div>
  </div>`;
  openSheet(html);
}

/* 导出一份快照为文本（用于回写 Base） */
function yrDump(snap){
  const a = snap ? [snap] : yrSnaps();
  const txt = JSON.stringify({type:'year_snapshot', at:new Date().toISOString(), rows:a}, null, 1);
  openSheet(`<div class="yr-detail"><div class="dh"><div><div class="dt">导出快照</div><div class="du">${a.length} 条 · 复制后发我，我写进 Base</div></div><div class="dc" data-act="yrback">✕</div></div>
    <textarea class="yr-ta" readonly>${esc(txt)}</textarea>
    <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">关闭</div></div><div style="height:20px"></div></div>`);
}

/* ===== 90_export.js · 保存与导出 ===== */
/* ---------- 保存与导出 ---------- */
function saveCheck(){
  if(!S.picked.length && !S.feel){ alert('先选几件，或者写一句'); return; }
  const ph = S.recPh || '';
  const rec = {d:S.recDate||todayStr(), sc:S.scene, fe:S.feel, ids:S.picked.slice(), ph:'',
               wt:(S.recWhy||[]).slice(), wn:(S.recWhyNote||'').trim()};
  LOCAL_CK.unshift(rec);
  /* localStorage 只有约 5MB —— 文字先落盘，照片另存 IndexedDB，只留一个引用 */
  if(!lsSet(LS_CK, LOCAL_CK)){
    LOCAL_CK.shift();
    toast('本地存储满了，这条没存上。先去导出备份，再清一批旧打卡照片');
    return;
  }
  if(ph){
    const key = 'ck_' + rec.d + '_' + Date.now();
    const done = ()=>{ try{ renderCal(); }catch(e){} };
    idbPut(key, ph).then(()=>{
      rec.ph = 'idb:' + key;
      if(!lsSet(LS_CK, LOCAL_CK)){ rec.ph = ''; lsSet(LS_CK, LOCAL_CK); toast('照片存下了但引用没写进本地'); }
      done();
    }).catch(()=>{
      /* IndexedDB 不可用（某些内置浏览器私有模式），退回老路：塞得进 localStorage 就塞 */
      rec.ph = ph;
      if(!lsSet(LS_CK, LOCAL_CK)){
        rec.ph = ''; lsSet(LS_CK, LOCAL_CK);
        toast('照片没能存下来，只记了穿搭和感受');
      }
      done();
    });
  }
  S.ym = {y:Number((S.recDate||todayStr()).slice(0,4)), m:Number((S.recDate||todayStr()).slice(5,7))};
  S.sel = S.recDate||todayStr();
  S.picked = []; S.feel = ''; S.recPh = ''; S.recWhy = []; S.recWhyNote = '';
  closeSheet(); renderCal();
  const dd = document.getElementById('dayDetail');
  if(dd) window.scrollTo({top: dd.offsetTop - 74, behavior:'smooth'});
}
/* 唯一导出入口：调 backupText(true)（轻量、不含图片本体，但含灵感/待购/决策）
   历史上这里另有一套 14 键的格式，缺 insp/wish/dec，导致这几块永远发不出去。已合并。
   注意：backupText 里的 insp 只装「用户自建 + 覆盖层」，32 条种子在代码里、不进 localStorage。
   所以这里额外给 inspFull / wishFull / decFull 三个成品数组，回写脚本直接读它们。 */
async function copyTextBox(id, button){
  const box = document.getElementById(id);
  button.textContent = '复制';
  if(!box || !box.value){ alert('没有可复制的内容'); return; }
  const text = box.value;
  let copied = false;
  button.disabled = true;
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  }catch(e){ /* 浏览器可能禁止访问剪贴板，尝试选中文本复制 */ }
  finally{ button.disabled = false; }
  if(!box.isConnected || box.value !== text) return;
  if(!copied){
    box.focus();
    box.select();
    try{ copied = document.execCommand('copy'); }catch(e){ copied = false; }
  }
  if(!copied){ alert('自动复制失败，请手动复制已选中的文本'); return; }
  if(id === 'dumpBox') alert('已复制，粘贴到豆包发给我就行');
  else button.textContent = '已复制';
}

function dumpPending(){
  const strip = v => JSON.parse(JSON.stringify(v, (k,val)=>(typeof val==='string' && val.slice(0,5)==='data:') ? '' : val));
  const base = JSON.parse(backupText(true));
  /* 删掉的打卡要跟着导出走，否则回写时表里那条永远删不掉（也会在下一次同步里复活） */
  base.ckDel = CKDEL.slice();
  const insp = strip((INSP||[]).map(x=>({sid:x._sid||'', seed:x._seed?1:0,
    dt:x.dt||'', udt:x.udt||'', sc:x.sc||'', t:x.t||'', ids:(x.ids||[]).slice(),
    ph:x.ph||'', phs:(x.phs||[]).slice(), sg:(x.sg||[]).slice(), sty:x.sty||'', sty2:x.sty2||''})));
  base.inspFull = insp;
  base.wishFull = strip(WISH||[]);
  base.decFull  = strip(DEC||[]);
  const txt = JSON.stringify(base, null, 1);
  const kb = (txt.length/1024).toFixed(1);
  const nI = insp.length, nW = (WISH||[]).length, nD = (DEC||[]).length;
  const lk = insp.filter(x=>x.ids.length).length;
  const noPic = insp.filter(x=>x.ph && String(x.ph).slice(0,5)==='data:').length;
  openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">导出全部</span><span class="m">${kb} KB · 不含图</span></div>
    <div class="hint" style="margin-bottom:8px">含衣橱、打卡、灵感 ${nI} 条（${lk} 条挂了单品）、待购 ${nW} 条、决策 ${nD} 条。图片只带链接${noPic?`；本机新加的 ${noPic} 张图不带本体`:''}。</div>
    <textarea id="dumpBox" style="min-height:240px;font-size:10.5px;line-height:1.5">${esc(txt)}</textarea>
    <div id="dumpTip" style="font-size:11px;color:#8A8A8A;margin:2px 2px 0;min-height:16px">点复制，粘到对话里发我就行</div>
    <div class="sh-actions"><button class="btn ghost" data-act="close">关闭</button><button class="btn" data-act="copydump">复制</button></div>
    <div style="height:6px"></div>`);
}
/* 复制要有明确反馈：按钮变「已复制 ✓」+ 下面一行状态，不靠 alert（很多手机上 alert 直接被吞） */
function copyDump(){
  const box = document.getElementById('dumpBox');
  const txt = box ? box.value : '';
  const done = ok=>{
    const b = document.querySelector('[data-act=copydump]');
    const t = document.getElementById('dumpTip');
    if(b){
      b.textContent = ok ? '已复制 ✓' : '复制失败';
      b.style.background = ok ? '#5B7A5F' : '#8A5A46';
      b.style.color = '#fff';
      setTimeout(()=>{ b.textContent='复制'; b.style.background=''; b.style.color=''; }, 2400);
    }
    if(t){ t.textContent = ok ? '已复制 '+ (txt.length/1024).toFixed(0) +' KB。粘到对话里发我。'
                              : '没复制成功：长按上面的文字，全选后手动复制。'; t.style.color = ok?'#5B7A5F':'#8A5A46'; }
  };
  const fallback = ()=>{
    let ok = false;
    try{ if(box){ box.removeAttribute('readonly'); box.focus(); box.select(); box.setSelectionRange(0, txt.length); } ok = document.execCommand('copy'); }catch(e){ ok = false; }
    done(ok);
  };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(()=>done(true)).catch(fallback);
  } else fallback();
}


/* ===== 91_backup.js · 备份与恢复 ===== */
/* ---------- 备份 ---------- */
function backupText(light, ckArr){
  const strip = v => light ? JSON.parse(JSON.stringify(v, (k,val)=> (typeof val==='string' && (val.slice(0,5)==='data:' || val.slice(0,4)==='idb:')) ? '' : val)) : v;
  return JSON.stringify({v:5, at:todayStr(), light:!!light,
    annot:ANNOT, checks:(ckArr || LOCAL_CK), items:NEW_ITEMS, meta:META, rev:REV, looks:LOOKS, plan:PLAN,
    cat:CATOVR, sg:SGOVR, seo:SEO, tags:TAGS, sdef:SUBDEF, sord:SUBORD, second:SECOND,
    del:DEL, ootd:STARS, clr:CLEARED,
    insp:strip(lsGet(LS_INSP, [])), inspOv:lsGet(LS_INSP_OV, {}),
    wish:strip(WISH), dec:strip(DEC), wdel:WDEL, plansty:pstyOn()});
}
function bkDump(mode){
  const light = mode==='light';
  /* 打卡照片已搬进 IndexedDB，导出「完整」时必须先把图取回来，
     否则备份里只剩 'idb:xxx' 引用，换设备恢复就是一堆空图。 */
  const prep = light ? Promise.resolve(LOCAL_CK) : Promise.all((LOCAL_CK || []).map(c=>{
    if(!isIdbPh(c.ph)) return Promise.resolve(c);
    return idbGet(phKeyOf(c.ph)).then(d=>Object.assign({}, c, { ph: d || '' })).catch(()=>Object.assign({}, c, { ph: '' }));
  }));
  prep.then(ck=>{
    const txt = backupText(light, ck);
    const kb = (txt.length/1024).toFixed(1);
    openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">备份文本</span><span class="m">${light?'轻量':'完整'} · ${kb} KB</span></div>
    <div class="hint" style="margin-bottom:8px">${light?'只带文字，不带图片本体。灵感里的图恢复后会空着。':'带图片本体，文件较大，复制时多等一会儿。'} 含点评、灵感本、待购、买不买决策、排期、穿搭方案、打卡。<b>衣橱单品只带你改过的（annot）和你自己新增的（items），221 件存量单品的原始字段在飞书表里，备份不重复存。</b> 你清空过的件记在 <b>clr</b> 里——没有 clr 的旧备份，清空动作是丢的。</div>
    <textarea id="bkBox" style="min-height:220px;font-size:10px;line-height:1.4">${esc(txt)}</textarea>
    <div class="sh-actions"><button class="btn ghost" data-act="close">关闭</button><button class="btn" data-act="bkcopy">复制</button></div>
    <div class="sh-actions" style="margin-top:8px"><button class="btn ghost" data-act="bkdump" data-v="${light?'full':'light'}">换成${light?'完整（含图）':'轻量（不含图）'}备份</button></div>
    <div style="height:6px"></div>`);
  }).catch(()=>{
    toast('取打卡照片失败，先导出轻量备份');
    bkDump('light');
  });
}
function bkRestore(){
  openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">从备份恢复</span><span class="m">会覆盖本机数据</span></div>
    <textarea id="bkIn" placeholder="把备份文本粘进来" style="min-height:200px;font-size:11px"></textarea>
    <div class="sh-actions"><button class="btn ghost" data-act="close">取消</button><button class="btn" data-act="bkdo">恢复</button></div>
    <div style="height:6px"></div>`);
}
function bkDo(){
  const box = document.getElementById('bkIn');
  let o = null;
  try{ o = JSON.parse((box&&box.value||'').trim()); }catch(e){}
  if(!o || typeof o!=='object'){ alert('这段文本不对，检查一下有没有复制完整'); return; }
  try{
    if(o.annot) lsSet(LS_AN, o.annot);
    if(o.checks){
      /* 备份里的照片是 data URI，先清掉"已搬过 IDB"的标记，
         下次启动 07_ck_slim 会把它们重新搬进 IndexedDB */
      try{ localStorage.removeItem('wardrobe_ck_idb_v1'); }catch(e){}
      lsSet(LS_CK, o.checks);
    }
    if(o.items) lsSet(LS_NEW, o.items);
    if(o.meta) lsSet(LS_META, o.meta);
    if(o.rev) lsSet(LS_REV, o.rev);
    if(o.looks) lsSet(LS_LOOKS, o.looks);
    if(o.plan) lsSet(LS_PLAN, o.plan);
    if(Array.isArray(o.plansty)){ PSTY_SEL=o.plansty.slice(); lsSet(LS_PSTY,PSTY_SEL); }
    if(o.cat) lsSet(LS_CAT, o.cat);
    if(o.sg) lsSet(LS_SG, o.sg);
    if(o.seo) lsSet(LS_SE, o.seo);
    if(o.tags) lsSet(LS_TAGS, o.tags);
    if(o.sdef) lsSet(LS_SUBDEF, o.sdef);
    if(o.sord) lsSet(LS_SUBORD, o.sord);
    if(o.second) lsSet(LS_SECOND, o.second);
    if(o.del) lsSet(LS_DEL, o.del);
    if(o.ootd) lsSet(LS_OOTD, o.ootd);
    if(o.clr) lsSet(LS_CLEARED, o.clr);
    if(o.insp) lsSet(LS_INSP, o.insp);
    if(o.inspOv) lsSet(LS_INSP_OV, o.inspOv);
    if(o.wish) lsSet(LS_WISH, o.wish);
    if(o.dec) lsSet(LS_DEC, o.dec);
    location.reload();
  }catch(e){ alert('恢复失败，可能是本地空间不够'); }
}

/* ===== 92_router.js · 路由与全局事件分发（data-act 总入口） ===== */
/* ---------- 路由 ---------- */
function refreshTab(){
  if(S.tab==='cal') renderCal();
  else if(S.tab==='me') renderMe();
  else if(S.tab==='wardrobe') renderWGrid();
}
function setTab(k){
  S.tab = k;
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on', b.dataset.k===k));
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on', v.id==='v-'+k));
  const t = {wardrobe:['衣橱',ITEMS.filter(x=>!isRet(x)).length+' 件在库'], cal:['打卡','提前排好，早上不用想'], look:['搭配','从库里凑一套'], me:['分析','账本与诊断']}[k];
  document.getElementById('tbTitle').textContent = t[0];
  document.getElementById('tbSub').textContent = t[1];
  document.getElementById('tbRight').textContent = '';
  const fab=document.getElementById('fab'); if(fab) fab.classList.toggle('on', k==='wardrobe');
  if(k==='wardrobe') renderWardrobe();
  if(k==='cal') renderCal();
  if(k==='look'){ if(S.looks===undefined) S.looks=null; renderLook(); }
  if(k==='me') renderMe();
  window.scrollTo({top:0});
}

function a2key(el){ return el.dataset.k; }
document.addEventListener('click', e=>{
  const lifted = document.querySelector('.ps.lift');
  const onRm = !!e.target.closest('.rm');       /* 点叉叉：任何时候都放行 */
  if(lifted && lifted.dataset.fresh==='1' && !onRm){ delete lifted.dataset.fresh; return; }
  if(lifted && !onRm) lifted.classList.remove('lift');
  const el = e.target.closest('[data-act]'); if(!el) return;
  const a = el.dataset.act;
  if(a==='tab') setTab(el.dataset.k);
  else if(a==='yr'){ renderYearReport(); }
  else if(a==='yrcell'){ yrOpenCell(el.dataset.s, el.dataset.l); }
  else if(a==='yrseason'){ yrOpenSeason(el.dataset.s); }
  else if(a==='yrgrid'){ yrOpenGrid(el.dataset.s, el.dataset.l); }
  else if(a==='yrback' || a==='yrnop'){ renderYearReport(); }
  else if(a==='yrnew'){ yrOpenNew(); }
  else if(a==='yrsave'){
    const inp = document.getElementById('yrName');
    yrSnapNew(inp ? inp.value : '');
    renderYearReport();
  }
  else if(a==='ydump' || a==='yrdump'){ yrDump(null); }
  else if(a==='yrload'){
    const sn = yrSnaps().find(x=>x.id===el.dataset.id);
    if(sn){
      const k = sn.keys;
      const row = (t,v)=>`<div class="yr-fr" style="padding:7px 0;border-bottom:1px solid #F4F1EA"><span class="n" style="width:auto;flex:1;font-size:10px">${t}</span><span class="v" style="width:auto">${v}</span></div>`;
      openSheet(`<div class="yr-detail"><div class="dh"><div><div class="dt">${esc(sn.name)}</div><div class="du">生成于 ${esc(sn.at)} · 快照只读</div></div><div class="dc" data-act="yrback">✕</div></div>
        ${row('总花费', '¥'+Math.round(k.total).toLocaleString('zh-CN'))}
        ${row('件数 / 件次', k.count+' 件 / '+k.worn+' 件次')}
        ${row('四类金额', Object.keys(k.cat).map(c=>c+' '+k.cat[c].toLocaleString('zh-CN')).join(' · '))}
        ${row('三季死库存率', '春秋 '+k.dead[0]+'% · 夏 '+k.dead[1]+'% · 冬 '+k.dead[2]+'%')}
        ${row('12 格合计', '¥'+Math.round(k.gridTotal).toLocaleString('zh-CN')+' · '+k.gridCnt+' 件')}
        <div class="yr-gap" style="margin-top:12px"><div class="gt">这一份冻结的就是这些数</div>
          <div class="gr"><span class="gk">说明</span><span class="gv">明细（哪件、什么风格）不冻结，每次打开都按当前衣柜现算。所以旧报告的数字和现在的明细可能对不上——这是设计如此。</span></div></div>
        <div class="yr-btnrow"><div class="yr-btn ghost" data-act="yrback">返回报告</div></div><div style="height:20px"></div></div>`);
    }
  }
  else if(a==='budfold'){ S.budFold=!S.budFold; lsSet('wd_budfold',S.budFold?1:0); renderMe(); }
  else if(a==='buddrill'){ S.budDrill = (S.budDrill===el.dataset.k ? null : el.dataset.k); renderMe(); }
  else if(a==='budyear'){ openBudYearPick(); }
  else if(a==='budyearpick'){ S.budYear = el.dataset.y; closeSheet(); renderMe(); }
  else if(a==='budsg'){
    const k = el.dataset.k;
    if(k==='全部') S.budSg = [];
    else { const cur = budSg().slice(); const i = cur.indexOf(k); if(i>=0) cur.splice(i,1); else cur.push(k); S.budSg = cur; }
    renderMe();
  }
  else if(a==='budtoggle'){ S.budOpen=!S.budOpen; lsSet('wd_budopen',S.budOpen?1:0); renderMe(); }
  else if(a==='budedit'){ openBudEdit(el.dataset.k); }
  else if(a==='budmove'){ S.budK = el.dataset.k; S.budSrc = ''; budPaintSheet('move'); }
  else if(a==='budpick'){ S.budSrc = (S.budSrc===el.dataset.k ? '' : el.dataset.k); budPaintSheet('move'); }
  else if(a==='budminus'){ S.budV = Math.max(0, S.budV - 100); budPaintSheet('edit'); }
  else if(a==='budplus'){ S.budV = Math.min(BUD_TOTAL, S.budV + 100); budPaintSheet('edit'); }
  else if(a==='budstep'){ S.budV = Math.max(0, Math.min(BUD_TOTAL, S.budV + Number(el.dataset.v||0))); budPaintSheet('edit'); }
  else if(a==='budfull'){ S.budV = Math.max(0, budSpentCat(S.budK)); budPaintSheet('edit'); }
  else if(a==='budsave'){ budSetAmt(S.budK, S.budV); closeSheet(); renderMe(); }
  else if(a==='budmovesave'){
    const k = S.budK, src = S.budSrc;
    const over = Math.max(0, budSpentCat(k) - (budAmts()[k]||0));
    if(src && over > 0){
      const a = budAmts();
      const take = Math.min(over, Math.max(0, a[src] - budSpentCat(src)));
      budSetAmt(k, (a[k]||0) + take);
      budSetAmt(src, Math.max(0, (a[src]||0) - take));
    }
    closeSheet(); renderMe();
  }
  else if(a==='planopen'){ openPlan(el.dataset.d); }
  else if(a==='planuse'){ planUse(el.dataset.s); }
  else if(a==='planswap0'){ planSwapSel(el.dataset.i); }
  else if(a==='planremove'){ planRemove(el.dataset.i); }
  else if(a==='planswap1'){ planSwapCell(el.dataset.i, el.dataset.s||''); }
  else if(a==='planclear'){ planClearCell(el.dataset.i, el.dataset.s||''); }
  else if(a==='plancelladd'){ planAdd(el.dataset.s||''); }
  else if(a==='planswap'){ planSwap(el.dataset.s); }
  else if(a==='planpick'){ openPicker('plan'); }
  else if(a==='planlib'){ openPlanLib(); }
  else if(a==='planlibuse'){
    const l = planLib()[Number(el.dataset.i)]; if(!l) return;
    stashLook();
    S.planSel = (l.ids||[]).slice();
    S.planMine = (l.ids||[]).slice();
    if(l.sty) S.planPickStyle = l.sty;
    renderPlan();
  }
  else if(a==='planauto'){ planAuto(el.dataset.new==='1'); }
  else if(a==='planrefill'){ planRefill(); }
  else if(a==='plansave'){ savePlanDay(); }
  else if(a==='plansavelook'){ saveLookNow(false); }
  else if(a==='planredo'){ planRedo(el.dataset.s); }
  else if(a==='planmine'){
    const m = myLooks()[0];
    if(!m){ openPlanLib(); return; }
    stashLook();
    S.planSel = m.ids.slice();
    S.planPickStyle = '';
    renderPlan();
    toast('换回「'+m.t+'」');
  }
  else if(a==='planwear'){
    const d = el.dataset.d;
    openRecord(d);
    S.picked = (((planOf(d)||{}).ids)||[]).slice();
    renderRecord();
  }
  else if(a==='planadd'){ S.planEdit = false; openPlan(todayStr()); }
  else if(a==='plandelshow'){
    const td0 = todayStr(); const p0 = planOf(td0); if(!p0) return;
    const idx0 = Number(el.dataset.i);
    const it0 = itemById((p0.ids||[])[idx0]); if(!it0) return;
    if(!confirm('把 '+it0.c+' 从今天这套里去掉？')) return;
    p0.ids.splice(idx0,1);
    if(!p0.ids.length){ delete PLAN[td0]; S.planEdit = false; } else PLAN[td0] = p0;
    savePlanAll(); renderCal();
  }
  else if(a==='planeditdone'){ S.planEdit = false; renderCal(); }
  else if(a==='planitem'){
    if(planLPFired){ planLPFired = false; return; }
    if(S.planEdit) return;
    openItem(el.dataset.r);
  }
  else if(a==='planitempick'){ openPlanItemPick(el.dataset.r); }
  else if(a==='planitem2day'){
    const d = el.dataset.d, r = el.dataset.r;
    const cur = PLAN[d] || {ids:[]};
    const ids = (cur.ids||[]).slice();
    if(ids.indexOf(r)<0) ids.push(r);
    PLAN[d] = Object.assign({}, cur, {ids:ids});
    savePlanAll();
    closeSheet();
    S.sel = d; setTab('cal');
  }
  else if(a==='planswapone'){ planSwapOne(); }
  else if(a==='plandropone'){ const m0 = S.planMenu; if(m0) planDropOne(m0.idx); }
  else if(a==='planitemview'){
    const m1 = S.planMenu; closeSheet();
    if(m1) setTimeout(()=>openItem(m1.rid), 90);
  }
  else if(a==='revltag'){
    const it0 = itemById(el.dataset.r); if(it0){
      const rv0 = revOf(it0);
      if(!rv0.likes) rv0.likes=[];
      const t = el.dataset.t, p = rv0.likes.indexOf(t);
      if(p>=0) rv0.likes.splice(p,1); else rv0.likes.push(t);
      el.classList.toggle('on', rv0.likes.includes(t));
      saveRev();
    }
  }
  else if(a==='revtag'){
    const it0 = itemById(el.dataset.r); if(it0){
      const rv0 = revOf(it0);
      const t = el.dataset.t, p = rv0.tags.indexOf(t);
      if(p>=0) rv0.tags.splice(p,1); else rv0.tags.push(t);
      el.classList.toggle('on', rv0.tags.includes(t));
      saveRev();
    }
  }
  else if(a==='item') openItem(el.dataset.r);
  else if(a==='dseg') selectCat(el.dataset.g);
  else if(a==='styear'){ S.stYear = el.dataset.y; S.donutSel = null; renderMe(); }
  else if(a==='sortopen') renderSort();
  else if(a==='filteropen') renderFilter();
  else if(a==='wsgset'){ S.wsg=el.dataset.k; const fm=document.getElementById('filterMask'); if(fm) fm.classList.remove('on'); renderWardrobe(); }
  else if(a==='wstyset'){ S.wsty=el.dataset.k; const fm=document.getElementById('filterMask'); if(fm) fm.classList.remove('on'); renderWardrobe(); }
  else if(a==='sset'){
    if(el.dataset.g==='view') S.sortView = el.dataset.v; else S.sort = el.dataset.v;
    const mm=document.getElementById('sortMask'); if(mm) mm.classList.remove('on');
    if(S.tab==='wardrobe') renderWGrid();
  }
  else if(a==='stseason'){ const s=el.dataset.s||''; let cur=stSeasons().slice();
    cur = !s ? [] : (cur.includes(s) ? cur.filter(v=>v!==s) : cur.concat(s));
    S.stSeasons = SE_ORDER.filter(x=>cur.includes(x)); S.stPick=null; renderMe(); }
  else if(a==='ypk'){ const box=document.getElementById('yp_'+el.dataset.k); if(box) box.classList.toggle('on'); }
  else if(a==='ypset'){
    const k=el.dataset.k, y=el.dataset.y;
    if(k==='sp'){ S.spendYear=y; S.spendSel=null; }
    else if(k==='st'){ S.stYear=y; S.donutSel=null; S.stPick=null; }
    else { S.mxYear=y; S.mxCell=null; }
    renderMe();
  }
  else if(a==='mxcell'){ S.mxCell=el.dataset.k; renderMe();
    const t=document.querySelector('#v-me .mxins');
    if(t) setTimeout(()=>t.scrollIntoView({behavior:'smooth',block:'center'}),60);
  }
  else if(a==='rpt') renderReport();
  else if(a==='rptcopy'){
    const box=document.getElementById('rptBox');
    if(box){ navigator.clipboard && navigator.clipboard.writeText(box.value); toast('已复制，粘到备忘录就行'); }
  }
  else if(a==='incShoes'){ S.incShoes = !S.incShoes; S.donutSel = null; renderMe(); }
  else if(a==='ypToggle'){ const yp=document.getElementById('yp'); if(yp) yp.classList.toggle('on'); }
  else if(a==='askdel'){ S.askDel = el.dataset.r; openItem(el.dataset.r); }
  else if(a==='canceldel'){ const r=el.dataset.r||S.askDel; S.askDel=null; if(r) openItem(r); }
  else if(a==='delitem'){
    const r = el.dataset.r; const it = itemById(r); if(!it) return;
    if(DEL.indexOf(r)<0) DEL.push(r); lsSet(LS_DEL, DEL);
    it.del = 1; S.askDel = null;
    openItem(r); refreshTab();
  }
  else if(a==='undel'){
    const r = el.dataset.r; const it = itemById(r); if(!it) return;
    const ix = DEL.indexOf(r); if(ix>=0) DEL.splice(ix,1); lsSet(LS_DEL, DEL);
    delete it.del; openItem(r); refreshTab();
  }
  else if(a==='close'){ closeSheet(); refreshTab(); }
  else if(a==='setsg'){
    const r=el.dataset.r, v=el.dataset.v; const it=itemById(r); if(!it) return;
    const cur=sgArr(it).slice(); const i=cur.indexOf(v);
    if(i>=0) cur.splice(i,1); else cur.push(v);
    const ORDER=['春','夏','秋','冬'];
    cur.sort((x,y)=>ORDER.indexOf(x)-ORDER.indexOf(y));
    it.sg=cur; SGOVR[revKey(it)]=cur; lsSet(LS_SG,SGOVR);
    openItem(r);
  }
  else if(a==='setk'){
    const r=el.dataset.r, v=el.dataset.v; const it=itemById(r);
    const names=subNames(v); const o=CATOVR[r]||{};
    const keep = (o.sub && names.indexOf(o.sub)>=0) ? o.sub : '';
    const nv = Object.assign({},o,{k:v}); if(keep) nv.sub=keep; else delete nv.sub;
    CATOVR[r]=nv; lsSet(LS_CAT, CATOVR); openItem(r);
  }
  else if(a==='setsub'){
    const r=el.dataset.r, v=el.dataset.v; const it=itemById(r);
    CATOVR[r]=Object.assign({},CATOVR[r]||{}, {k:catOf(it), sub:v});
    lsSet(LS_CAT, CATOVR); openItem(r);
  }
  else if(a==='delsecd'){
    const r=el.dataset.r, i=+el.dataset.i;
    const local=SECOND[r]||[]; const base=((itemById(r)||{}).s2||[]).length;
    if(i>=base){ local.splice(i-base,1); SECOND[r]=local; lsSet(LS_SECOND,SECOND); }
    openItem(r);
  }
  else if(a==='addsub'){
    const r=el.dataset.r; const inp=document.getElementById('subNew');
    const v=(inp&&inp.value||'').trim(); if(!v) return;
    const k=catOf(itemById(r));
    SUBDEF[k]=(SUBDEF[k]||[]).concat((SUBDEF[k]||[]).indexOf(v)>=0?[]:[v]); lsSet(LS_SUBDEF,SUBDEF);
    CATOVR[r]=Object.assign({},CATOVR[r]||{}, {k:k, sub:v}); lsSet(LS_CAT,CATOVR);
    openItem(r);
  }
  else if(a==='cat'){ S.cat = el.dataset.c; S.sub = '全部'; S.limit = 30; renderWardrobe(); }
  else if(a==='sort'){ S.sort = el.dataset.s; renderWardrobe(); }
  else if(a==='sub'){ if(SUPPRESS_SUB_CLICK) return; S.sub = el.dataset.s; renderWardrobe(); }
  else if(a==='prev'||a==='next'){
    let {y,m} = S.ym; m += (a==='next'?1:-1);
    if(m>12){ m=1; y++; } if(m<1){ m=12; y--; }
    S.ym = {y,m}; S.sel = `${y}-${pad(m)}-01`; renderCal();
  }
  else if(a==='day'){ S.sel = el.dataset.d; renderCal(); }
  else if(a==='rec'){ openRecord(el.dataset.d); }
  else if(a==='picker') openPicker();
  else if(a==='morepk'){ S.pickerLimit = (S.pickerLimit||48) + 48; refreshPickerGrid(); }
  else if(a==='pcat'){ S.pickerCat = el.dataset.c; renderPicker(); }
  else if(a==='psort'){ S.pickerSort = el.dataset.s; renderPicker(); }
  else if(a==='punpick'){ S.pickerSel = S.pickerSel.filter(x=>x!==el.dataset.r); renderPicker(); }
  else if(a==='ptoggle'){
    const r = el.dataset.r;
    if(S.pickerBack==='anchor'){ S.pickerSel = S.pickerSel[0]===r?[]:[r]; renderPicker(); return; }
    if(S.pickerBack==='swap'||S.pickerBack==='wlink'||S.pickerBack==='libswap'){
      /* 换一件是单选：点新的一件就顶替原来的，再点一次取消 */
      S.pickerSel = S.pickerSel[0]===r ? [] : [r];
      sheet.querySelectorAll('.pg').forEach(g=>g.classList.toggle('sel', S.pickerSel.indexOf(g.dataset.r)>=0));
    } else {
      const i = S.pickerSel.indexOf(r);
      if(i>=0) S.pickerSel.splice(i,1); else S.pickerSel.push(r);
      el.classList.toggle('sel');
    }
    const cnt = sheet.querySelector('.sec-title .m'); if(cnt) cnt.textContent = S.pickerSel.length? ('已选 '+S.pickerSel.length+' 件') : '还没选';
    const dn = sheet.querySelector('[data-act="pdone"]'); if(dn) dn.textContent = '完成'+(S.pickerSel.length?(' · '+S.pickerSel.length):'');
  }
  else if(a==='cancelpick'){ if(S.pickerBack==='wlink'){ S.wLinkIdx = null; openWishBox(); } else if(S.pickerBack==='insp') renderInspSheet(); else if(S.pickerBack==='inspd'){ openInspDetail(S.pickerInspI); } else if(S.pickerBack==='anchor'){ closeSheet(); renderToday(); } else if(S.pickerBack==='libswap'||S.pickerBack==='libadd'){ renderLibEdit(); } else if(S.pickerBack==='plan'||S.pickerBack==='swap'){ renderPlan(); } else renderRecord(); }
  else if(a==='pdone'){
    if(S.pickerBack==='insp'){ S.inspIds = S.pickerSel.slice(); renderInspSheet(); }
    else if(S.pickerBack==='inspd'){
      const i = S.pickerInspI, x = INSP[i];
      if(x){ x.ids = S.pickerSel.slice(); x.udt = todayStr(); saveInspStore(); }
      openInspDetail(i);
    }
    else if(S.pickerBack==='anchor'){ if(S.pickerSel[0]) S.anchor = S.pickerSel[0]; S.looks = null; closeSheet(); renderToday(); }
    else if(S.pickerBack==='plan'){ const tgt = S.planAddStyle;
      if(tgt && S.planCand[tgt]) S.planCand[tgt] = S.pickerSel.map(itemById).filter(Boolean);
      S.planSel = S.pickerSel.slice(); S.planMine = S.pickerSel.slice(); S.planAddStyle = ''; renderPlan(); }
    else if(S.pickerBack==='swap'){
      const d0 = todayStr(); const p0 = planOf(d0); const rid0 = S.pickerSel[0];
      if(!rid0){ toast('还没选要换成的那件'); return; }
      let ok0 = false;
      if(p0 && p0.ids[S.swapIdx]!==undefined){ p0.ids[S.swapIdx] = rid0; PLAN[d0] = p0; savePlanAll(); ok0 = true; }
      S.planMenu = null; closeSheet(); renderCal();
      const n0 = itemById(rid0);
      toast(ok0 ? ('已换成 ' + (n0 ? n0.c + ' ' + (n0.n||'') : '新的一件')) : '没换成，再试一次');
    }
    else if(S.pickerBack==='wlink'){
      const i = S.wLinkIdx, w = WISH[i], rid = S.pickerSel[0];
      if(!w){ closeSheet(); return; }
      if(!rid){ toast('先选一件再确认'); return; }
      w.link = rid;
      saveWish();
      S.wLinkIdx = null;
      openWishBox();
      toast('已挂到 ' + ((itemById(rid)||{}).c || '这件'));
    }
    else if(S.pickerBack==='libswap'){
      const rid1 = S.pickerSel[0]; if(!rid1){ toast('先选要换成的那件'); return; }
      if(!S.libEditIds){ closeSheet(); return; }
      const j = S.swapIdx;
      if(j==null || S.libEditIds[j]===undefined){ toast('没换成，再试一次'); return; }
      const dup0 = S.libEditIds.some((x,k)=>k!==j && x===rid1);
      if(dup0){ toast('这套里已经有这件了'); return; }
      S.libEditIds[j] = rid1;
      renderLibEdit();
    }
    else if(S.pickerBack==='libadd'){
      if(S.libEditIds) S.libEditIds = S.pickerSel.slice();
      renderLibEdit();
    }
    else if(S.pickerBack==='libnew'){
      const ids = S.pickerSel.slice();
      if(ids.length < 2){ toast('至少挑两件才算一套'); return; }
      const key = ids.slice().sort().join(',');
      if(LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===key)){ toast('这套库里已经有了'); return; }
      const its = ids.map(itemById).filter(Boolean);
      const sty = styleOfItem(its[0]) || '';
      LOOKS.push({t: todayStr().slice(5) + ' ' + (sty || (its[0] ? its[0].c : '这套')), ids: ids, sty: sty, src: '手搭', at: Date.now()});
      saveLooks(); S.libTab = 'raw'; closeSheet(); renderLib();
      toast('已存进「随手存的」· 觉得好再点收进收藏');
    }
    else { S.picked = S.pickerSel.slice(); renderRecord(); } }
  else if(a==='unpick'){ S.picked = S.picked.filter(x=>x!==el.dataset.r); renderRecord(); }
  else if(a==='voice'){ voiceStart(el.dataset.t||'feel', el); }
  else if(a==='revvoice'){ revVoice(el, el.dataset.r); }
  else if(a==='wnotevoice'){ wNoteVoice(el); }
  else if(a==='revadd'){
    const box = document.getElementById('revTxt');
    const txt = box ? box.value : '';
    if(!String(txt).trim()){ alert('先写一句，再说记下'); return; }
    revSubmit(el.dataset.r, txt);
  }
  else if(a==='lvoice'){ sceneVoice(el); }
  else if(a==='wvoice'){ whyVoice(el); }
  else if(a==='whyclear'){ S.anchorWhy=''; S.anchorTags=[]; renderToday(); }
  else if(a==='dvoice'){ decideVoice(el); }
  else if(a==='dphclear'){ S.dPh=''; renderDecide(); }
  else if(a==='additem'){ openAdd(); }
  else if(a==='addcat'){ S.addCat = el.dataset.c; renderAdd(); }
  else if(a==='addphclear'){ S.addPh=''; renderAdd(); }
  else if(a==='addsave'){ saveNew(); }
  else if(a==='scene'){ S.scene = el.dataset.s; document.querySelectorAll('.sheet .chip').forEach(c=>c.classList.toggle('on', c.dataset.s===S.scene)); }
  else if(a==='save') saveCheck();
  else if(a==='rwtg'){ const t=el.dataset.t; S.recWhy = S.recWhy||[];
    const k=S.recWhy.indexOf(t); if(k>=0) S.recWhy.splice(k,1); else S.recWhy.push(t); renderRecord(); }
  else if(a==='lsty'){ const k=el.dataset.s, arr=(S.lSty||[]).slice(), p=arr.indexOf(k); if(p>=0) arr.splice(p,1); else arr.push(k); S.lSty=arr; S.looks=null; renderToday(); }
  else if(a==='lsg'){ S.lSg = el.dataset.s; S.looks=null; renderToday(); }
  else if(a==='lflag'){ const k=el.dataset.k; S.lFlags[k]=!S.lFlags[k]; S.looks=null; renderToday(); }
  else if(a==='gen'){
    if(S.lookMode==='item' && !S.anchor){ openPicker('anchor'); return; }
    const used = new Set(); const out = [];
    for(let i=0;i<6 && out.length<3;i++){
      const l = (S.lookMode==='item' && S.anchor) ? buildAround(itemById(S.anchor), used) : buildLook(used);
      if(l.length>=3){ out.push(l); l.forEach(x=>used.add(x.i)); }
    }
    S.looks = out; S.lFoldOpen = false; renderToday();
    /* 生成完把结果带到眼前，不用自己往下找 */
    const lk = document.getElementById('looks');
    if(lk) setTimeout(()=>{ lk.scrollIntoView({behavior:'smooth', block:'start'}); }, 60);
  }
  else if(a==='lmode'){ S.lookMode = el.dataset.s; S.looks = null; renderToday(); }
  else if(a==='reco'){ const k = el.dataset.s; if(k===RECO) return; RECO = (k==='daily'?'daily':'chu'); lsSet(LS_RECO, RECO); S.looks = null; renderToday(); toast(RECO==='chu'?'出彩模式：先挑压箱底的':'日常模式：先挑常穿的'); }
  else if(a==='anchor'){ openPicker('anchor'); }
  else if(a==='savelink'){
    const rid = el.dataset.r, inp = document.getElementById('linkInput');
    const v = (inp && inp.value || '').trim();
    if(!v) return;
    const url = /^https?:\/\//i.test(v) ? v : 'https://'+v;
    metaOf(rid).links.push(url); saveMeta(); openItem(rid);
  }
  else if(a==='dellink'){ const m=metaOf(el.dataset.r); m.links.splice(Number(el.dataset.i),1); saveMeta(); openItem(el.dataset.r); }
  else if(a==='delshot'){ const m=metaOf(el.dataset.r); m.shots.splice(Number(el.dataset.i),1); saveMeta(); openItem(el.dataset.r); }
  else if(a==='shotview'){
    const m = metaOf(el.dataset.r); const img = m.shots[Number(el.dataset.i)];
    openSheet(`<img src="${img}" style="width:100%;border-radius:13px;display:block;background:#fff">
      <div class="sh-actions" style="margin-top:14px"><button class="btn ghost" data-act="backitem" data-r="${el.dataset.r}">返回</button>
      <button class="btn ghost" data-act="delshot" data-r="${el.dataset.r}" data-i="${el.dataset.i}" style="color:#8A5A46">删除</button></div><div style="height:6px"></div>`);
  }
  else if(a==='backitem'){ openItem(el.dataset.r); }
  else if(a==='editf'){ openItem(el.dataset.r,'f'); scrollOpt(); }
  else if(a==='edits'){ openItem(el.dataset.r,'s'); scrollOpt(); }
  else if(a==='setf'||a==='sets'){
    const rid = el.dataset.r, v = el.dataset.v, it = itemById(rid);
    ANNOT[rid] = ANNOT[rid] || {};
    if(a==='setf'){ it.f = v; ANNOT[rid].f = v; } else { it.s = v; ANNOT[rid].s = v; }
    saveAnnot();
    openItem(rid);
  }
  else if(a==='around'){ closeSheet(); S.lookMode='item'; S.anchor=el.dataset.r; S.looks=null; setTab('look'); renderToday(); }
  else if(a==='wear'){ closeSheet(); openRecord(todayStr()); S.picked=[el.dataset.r]; renderRecord(); }
  else if(a==='folds'){ const k=el.dataset.k; S.itemFold[k]=!S.itemFold[k]; openItem(S.curItem); }
  else if(a==='wearask'){ S.wearAsk=el.dataset.r; openItem(el.dataset.r); }
  else if(a==='wearcancel'){ S.wearAsk=null; openItem(el.dataset.r); }
  else if(a==='wearok'){ doWearNow(el.dataset.r); }
  else if(a==='picview'){ const o=picOfSrc(el.dataset.s, +el.dataset.i); if(o.ph) openSheet('<div class="sh-hero" style="border-radius:0"><img src="'+o.ph+'" alt=""></div><div class="ishmeta"><span>'+esc(o.d||'')+'</span><span>'+esc((el.dataset.s==='insp')?'灵感':'实穿')+'</span></div><div style="height:10px"></div><button class="btn ghost" data-act="backitem" data-r="'+S.curItem+'">返回</button>'); }
  else if(a==='backitem'){ openItem(el.dataset.r); }
  else if(a==='picall'){ const it=itemById(el.dataset.r); const rel=relatedPics(it); openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">全部照片</span><span class="m">'+rel.length+' 张</span></div><div class="relgrid all">'+rel.map(r=>'<div class="relcard" data-act="picview" data-s="'+r.src+'" data-i="'+r.idx+'"><img src="'+r.ph+'" alt=""><span>'+r.kind+(r.cap?' · '+esc(r.cap):'')+'</span></div>').join('')+'</div><div style="height:10px"></div><button class="btn ghost" data-act="backitem" data-r="'+el.dataset.r+'">返回</button>'); }
  else if(a==='savelook'){ const i=+el.dataset.n, lk=(S.looks||[])[i]; if(!lk) return; const ids=lk.map(p=>p.i); const key=ids.slice().sort().join(','); if(LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===key)){ el.textContent='穿搭库里已有'; return; } const an=itemById(S.anchor)||{}; LOOKS.push({t:todayStr().slice(5)+' 为 '+((an.c)||'这件')+' 搭的', ids:ids, sty:styleOfItem(an), src:'手搭'}); saveLooks(); el.textContent='已存入 ✓'; }
  else if(a==='wsg'){ S.wsg = el.dataset.k; renderWardrobe(); }
  else if(a==='stcell'){
    const k = el.dataset.c+'|'+el.dataset.s;
    S.stCell = (S.stCell===k ? '' : k);
    renderMe();
  }
  else if(a==='lookplanday'){ openLookPlan(+el.dataset.n); }
  else if(a==='lookplan2day'){
    const n=+el.dataset.n, d=el.dataset.d, lk=(S.looks||[])[n]; if(!lk) return;
    const ids = lk.map(p=>p.i);
    const an = itemById(S.anchor) || {};
    PLAN[d] = {ids:ids.slice(), sty:styleOfItem(an), note:'', t:Date.now()};
    savePlanAll();
    const key = ids.slice().sort().join(',');
    if(!LOOKS.some(l=>(l.ids||[]).slice().sort().join(',')===key)){
      LOOKS.push({t:d.slice(5)+' 为 '+((an.c)||'这件')+' 搭的', ids:ids.slice(), sty:styleOfItem(an), src:'手搭'});
      saveLooks();
    }
    closeSheet();
    toast('已排进 '+d.slice(5)+'，日历里能看到这套');
    setTab('look');
  }
  else if(a==='libplan'){ openLibPlan(+el.dataset.i); }
  else if(a==='libplan2'){ libPlanSet(+el.dataset.i, el.dataset.d); }
  else if(a==='libplan2date'){ const dv = (document.getElementById('libPlanDate')||{}).value || ''; if(!dv){ toast('先选一天'); return; } libPlanSet(+el.dataset.i, dv); }
  else if(a==='libedit'){ const li=+el.dataset.i; if(!LOOKS[li]) return; S.libEdit=li; S.libEditIds=(LOOKS[li].ids||[]).slice(); openLibDetail(li); }
  else if(a==='libeditcancel'){ const li=+el.dataset.i; S.libEdit=null; S.libEditIds=null; openLibDetail(li); }
  else if(a==='libswap'){ const j=+el.dataset.i; const ids=S.libEditIds||[]; const it=itemById(ids[j]); S.swapIdx=j; openPicker('libswap'); if(it){ S.pickerCat=it.k; } S.pickerSel=[]; renderPicker(); }
  else if(a==='libdrop'){ const j=+el.dataset.i; if(S.libEditIds){ S.libEditIds.splice(j,1); renderLibEdit(); } }
  else if(a==='libadd'){ S.pickerCat='全部'; openPicker('libadd'); }
  else if(a==='libeditsave'){ libEditSave(); }
  else if(a==='libdel'){ const li=+el.dataset.i; LOOKS.splice(li,1); saveLooks(); S.libDetail=null; S.whyOpen=null; renderLib(); }
  else if(a==='libtab'){ S.libTab = el.dataset.s; renderLib(); }
  else if(a==='diytab'){ S.diyTab = el.dataset.s||'slider'; DIY_PIN.scroll = null; DIY_PIN.scrollReset = true; renderDiy(); }
  else if(a==='diyfil'){ S.diyStyF = el.dataset.s||''; renderDiyBody(); }
  else if(a==='diyfavf'){ S.diyFav = !S.diyFav; renderDiyBody(); }
  else if(a==='diypin'){ const k=el.dataset.s; S.diy.pin[k]=!S.diy.pin[k]; renderDiyBody(); }
  else if(a==='dysel'){ S.diy.idx[el.dataset.s]=+el.dataset.i; renderDiyBody(); }
  else if(a==='diysg'){ S.diy.sg = S.diy.sg? '' : (el.dataset.s||'冬'); S.diy.idx={}; renderDiyBody(); }
  else if(a==='diysty'){ S.diy.sty = S.diy.sty? '' : (el.dataset.s||'知性优雅'); S.diy.idx={}; renderDiyBody(); }
  else if(a==='dymiss'){ S.lsub='decide'; renderLook(); }
  else if(a==='diypick'){ diyPickPanel(el.dataset.t); }
  else if(a==='diypickclose'){ DIY_PIN.scroll = null; DIY_PIN.scrollReset = true; closeSheet(); renderDiyBody(); }
  else if(a==='diypickset'){ diyPickSet(el.dataset.t, el.dataset.v||''); }
  else if(a==='diyaddf'){ if(el.dataset.t==='sg') S.diyAddSg = el.dataset.v||''; else S.diyAddCat = el.dataset.v||''; diyAddPanel(); }
  else if(a==='diyfrom'){ const l=LOOKS[+el.dataset.i]; if(!l) return; closeSheet(); diyBoardFrom(l.ids, {sg:l.sgv||'', sty:l.sty||''}); S.diyTab='board'; renderDiy(); }
  else if(a==='diybg'){ boardInit().bg = el.dataset.c; renderDiyBody(); }
  else if(a==='dydel'){ const bd=boardInit(); bd.items.splice(+el.dataset.i,1); diyReflow(bd); renderDiyBody(); }
  else if(a==='diyadd'){ diyAddPanel(); }
  else if(a==='diyaddok'){ diyAddOne(el.dataset.i); }
  else if(a==='diyst'){ const bd=boardInit(); const s=bd.sel|0; if(bd.items[s]) bd.items[s].st=+el.dataset.n; renderDiyBody(); }
  else if(a==='diytagopen'){ diyTagPanel(); }
  else if(a==='diytagclose'){ closeSheet(); }
  else if(a==='diytag'){ const bd=boardInit(); const t=el.dataset.t, v=el.dataset.v; bd[t]=bd[t]===v?'':v; renderDiyBody(); diyTagPanel(); }
  else if(a==='diyshot'){ diyShot(); }
  else if(a==='diyroll'){ diyRoll(); }
  else if(a==='diysave'){ diySaveLook(); }
  else if(a==='libnew'){ openPicker('libnew'); }
  else if(a==='libfav'){ const li=+el.dataset.i, l=LOOKS[li]; if(!l) return; l.fav = l.fav?0:1; saveLooks();
    if(l.fav) S.whyOpen = li;                      /* 收进收藏那一刻顺手问「好在哪」，跳过就不写 */
    if(S.libDetail!=null && +S.libDetail===li) openLibDetail(li); else renderLib(); }
  else if(a==='libopen'){ if(S.lpBlock && Date.now()-S.lpBlock < 700){ S.lpBlock=0; return; } openLibDetail(+el.dataset.i); }
  else if(a==='whyopen'){ const li=+el.dataset.i; S.whyOpen = (S.whyOpen===li ? null : li);
    if(S.libDetail!=null && +S.libDetail===li) openLibDetail(li); else renderLib(); }
  else if(a==='whytg'){ const li=+el.dataset.i, l=LOOKS[li], t=el.dataset.t; if(!l) return;
    l.why = l.why || {tg:[], nt:''}; l.why.tg = l.why.tg || [];
    const k = l.why.tg.indexOf(t); if(k>=0) l.why.tg.splice(k,1); else l.why.tg.push(t);
    saveLooks(); if(S.libDetail!=null && +S.libDetail===li) openLibDetail(li); else renderLib(); }
  else if(a==='whysave'){ const li=+el.dataset.i, l=LOOKS[li]; if(!l) return;
    l.why = l.why || {tg:[], nt:''};
    const ta = document.getElementById('whyNote'); l.why.nt = ta ? ta.value.trim() : (l.why.nt||'');
    saveLooks(); S.whyOpen = null; toast('记下了');
    if(S.libDetail!=null && +S.libDetail===li) openLibDetail(li); else renderLib(); }
  else if(a==='annot') openAnnot();
  else if(a==='datefix') openDateFix();
  else if(a==='datesave') saveDates();
  else if(a==='as'||a==='af'){
    annFeSave();
    const it = S.annList[S.annIdx];
    if(a==='as') it.s = el.dataset.v; else it.f = el.dataset.v;
    ANNOT[it.i] = ANNOT[it.i] || {};
    if(it.s) ANNOT[it.i].s = it.s;
    if(it.f) ANNOT[it.i].f = it.f;
    saveAnnot();
    /* 不再「选满两项就自动跳」：风格、感受都还没打，跳走等于逼她分两轮回来 */
    renderAnnot();
  }
  else if(a==='asq'){
    /* 风格只打气质（文艺/法式/复古/温柔/清冷/中性/街头），最多 2 个：点已选的取消，点第三个替换第二个 */
    const feBox = sheet.querySelector('#annFe');
    if(feBox) annFeSave();
    const inList = !!feBox;                       /* 打标卡才有感受框；详情页靠 data-r */
    const rid = inList ? ((S.annList[S.annIdx]||{}).i) : el.dataset.r;
    const it = styNorm(inList ? S.annList[S.annIdx] : itemById(rid));
    if(!it) return;
    const v = el.dataset.v;
    ANNOT[it.i] = ANNOT[it.i] || {};
    if(it.se1===v){ it.se1 = it.se2 || ''; it.se2 = ''; }
    else if(it.se2===v){ it.se2 = ''; }
    else if(!it.se1){ it.se1 = v; }
    else { it.se2 = v; }
    ANNOT[it.i].se1 = it.se1 || '';
    ANNOT[it.i].se2 = it.se2 || '';
    it.se = [it.se1,it.se2].filter(Boolean);
    saveAnnot();
    if(inList){ renderAnnot(); } else { openItem(rid); }
  }
  else if(a==='asm'||a==='asx'){
    annFeSave();
    const it = S.annList[S.annIdx];
    if(!it) return;
    const v = el.dataset.v;
    ANNOT[it.i] = ANNOT[it.i] || {};
    if(a==='asm'){ it.se1 = v; ANNOT[it.i].se1 = v; if(it.se2===v){ it.se2=''; ANNOT[it.i].se2=''; } }
    else { it.se2 = (it.se2===v?'':v); ANNOT[it.i].se2 = it.se2; }
    it.se = [it.se1,it.se2].filter(Boolean);
    saveAnnot();
    /* 主/副风格点完留在原地：原来 annDone 一成立就 S.annIdx++，副风格根本没机会点 */
    renderAnnot();
  }
  else if(a==='ast'){
    const it = S.annList[S.annIdx];
    const v = el.dataset.v;
    it.st = v; ANNOT[it.i] = ANNOT[it.i] || {}; ANNOT[it.i].st = v; saveAnnot();
    if(v==='已淘汰'){ annFeSave(); S.annIdx++; }
    renderAnnot();
  }
  else if(a==='editst'){ openItem(el.dataset.r,'st'); scrollOpt(); }
  else if(a==='namedit'){ S.nameEdit = el.dataset.r; openItem(el.dataset.r); }
  else if(a==='namecancel'){ S.nameEdit = null; openItem(el.dataset.r); }
  else if(a==='namesave'){
    const rid = el.dataset.r; const it = itemById(rid);
    const box = document.getElementById('nameBox');
    const v = (box && box.value || '').trim();
    if(!v){ alert('名字不能空着'); return; }
    it.n = v; ANNOT[rid] = ANNOT[rid] || {}; ANNOT[rid].n = v; saveAnnot();
    S.nameEdit = null; openItem(rid);
  }
  else if(a==='setsm'||a==='setsx'){
    const rid = el.dataset.r, v = el.dataset.v, it = itemById(rid);
    ANNOT[rid] = ANNOT[rid] || {};
    if(a==='setsm'){ it.se1 = v; ANNOT[rid].se1 = v; if(it.se2===v) { it.se2=''; ANNOT[rid].se2=''; } }
    else { it.se2 = (it.se2===v?'':v); ANNOT[rid].se2 = it.se2; }
    it.se = [it.se1,it.se2].filter(Boolean);
    saveAnnot();
    openItem(rid);
  }
  else if(a==='setst'){
    const it = itemById(el.dataset.r);
    it.st = el.dataset.v; ANNOT[it.i] = ANNOT[it.i] || {}; ANNOT[it.i].st = it.st; saveAnnot();
    openItem(it.i,'st');
  }
  else if(a==='predel'){ predelOpen(false); }
  else if(a==='predelall'){ predelOpen(true); }
  else if(a==='apr'){ const it=S.preList[S.preIdx]; if(it) preSet(it, el.dataset.v); }
  else if(a==='prskip'){ S.preIdx++; renderPredel(); }
  else if(a==='prclear'){ const it=S.preList[S.preIdx]; if(it) preSet(it, ''); }
  else if(a==='askip'){ annFeSave(); S.annIdx++; renderAnnot(); }
  else if(a==='anext'){ annFeSave(); S.annIdx++; renderAnnot(); }
  else if(a==='lsub'){ S.lsub = el.dataset.s; renderLook(); }
  else if(a==='ckask'){ S.ckAsk={d:el.dataset.d, i:+el.dataset.i}; renderCal(); }
  else if(a==='ckcancel'){ S.ckAsk=null; renderCal(); }
  else if(a==='ckdo'){
    const d=el.dataset.d, i=+el.dataset.i, c=checkOn(d)[i];
    S.ckAsk=null;
    if(!c){ renderCal(); return; }
    dropCheck(c);
    toast('已删掉这次打卡；导出备份时会把这条一起从表里删掉', 3000);
    renderCal();
  }
  else if(a==='ckstar'){
    const d=el.dataset.d, i=+el.dataset.i, cs=checkOn(d); const c=cs[i]; if(!c) return;
    setStar(c, !isStar(c)); renderCal();
  }
  else if(a==='ootdopen'){ openOotdDetail(+el.dataset.n); }
  else if(a==='ootddel'){
    const d=el.dataset.n; const o=ootdList()[+d]; if(!o) return;
    setStar(o.c,false); closeSheet(); renderLook();
  }
  else if(a==='gotocal'){ S.lsub='look'; S.sel=todayStr(); setTab('cal'); }
  else if(a==='wcat'){ S.wearCat = el.dataset.c; renderMe(); }
  else if(a==='syear'){ S.spendYear = el.dataset.y; S.spendSel = null; renderMe(); }
  else if(a==='sbar'){
    const mm2=Number(el.dataset.m);
    S.spendSel = (S.spendSel===mm2)?null:mm2;
    renderMe();
    if(S.spendSel) setTimeout(()=>{ const t=document.getElementById('monthList'); if(t) t.scrollIntoView({behavior:'smooth',block:'center'}); },70);
  }
  else if(a==='stpick'){
    const kk2 = el.dataset.r+'|'+(el.dataset.s||'');
    S.stPick = (S.stPick===kk2) ? null : kk2;
    renderMe();
    if(S.stPick) setTimeout(()=>{ const t=document.getElementById('stList'); if(t) t.scrollIntoView({behavior:'smooth',block:'center'}); },70);
  }
  else if(a==='fs'){ S.fselS = el.dataset.v; renderMe(); }
  else if(a==='ff'){ S.fselF = el.dataset.v; renderMe(); }
  else if(a==='fse'){ const v=el.dataset.v; let arr=(S.fselSes||[]).slice(); if(!v) arr=[]; else { const p=arr.indexOf(v); p>=0?arr.splice(p,1):arr.push(v); } S.fselSes=arr; renderMe(); }
  else if(a==='mtx'){
    S.fselS = el.dataset.s || '';
    S.fselF = el.dataset.f || '';
    S.open = {...(S.open||{}), quad:true};
    renderMe();
    const tgt = document.querySelector('#v-me .qlink') || document.querySelector('#v-me .rlist');
    if(tgt) setTimeout(()=>tgt.scrollIntoView({behavior:'smooth', block:'start'}), 80);
  }
  else if(a==='fclear'){
    S.fselS=''; S.fselF=''; S.fselSes=[];
    S.open = {...(S.open||{}), quad:true};
    renderMe();
    const t=document.querySelector('#v-me .mtxwrap');
    if(t) setTimeout(()=>t.scrollIntoView({behavior:'smooth',block:'start'}),80);
  }
  else if(a==='fold'){ S.open[a2key(el)] = !S.open[a2key(el)]; renderMe(); }
  else if(a==='wswap'){
    const n=(S.wNm||'').trim(), y=(S.wWhy||'').trim();
    S.wNm=y; S.wWhy=n; renderWishSheet(!!S.wNew);
  }
  else if(a==='pstytog'){ pstyToggle(el.dataset.s); renderMe(); }
  else if(a==='pstfold'){ S.psOpen = !S.psOpen; renderMe(); }
  else if(a==='pstsheet'){ openSheet(planStySheetHTML()); }
  else if(a==='pstytogs'){ pstyToggle(el.dataset.s); openSheet(planStySheetHTML()); }
  else if(a==='pstsheetok'){ closeSheet(); renderMe(); }
  else if(a==='pstsheetnew'){ closeSheet(); renderTags(); }
  else if(a==='tagsopen') renderTags();
  else if(a==='tgren'){
    S.tgEdit = {g:el.dataset.g, n:el.dataset.n};
    renderTags();
    const inp=document.getElementById('tgEditIn'); if(inp){ inp.focus(); inp.select(); }
  }
  else if(a==='tgcancel'){ S.tgEdit=null; renderTags(); }
  else if(a==='tgsave'){
    const g=el.dataset.g, n=el.dataset.n, inp=document.getElementById('tgEditIn');
    const nv=(inp && inp.value || '').trim();
    if(!nv){ alert('名字不能为空'); return; }
    if(nv===n){ S.tgEdit=null; renderTags(); return; }
    if(tagGroup(g).includes(nv)){ alert('已经有同名标签了'); return; }
    applyRename(g, n, nv); saveTags(); syncTags(); S.tgEdit=null; renderTags();
  }
  else if(a==='tgdel'){
    const g=el.dataset.g, n=el.dataset.n, c=refCount(g,n);
    if(!confirm(c?`「${n}」还有 ${c} 条在用，删掉只是不再出现在词表里，条目会显示成未收录。继续？`:`从词表里删掉「${n}」？`)) return;
    if(g==='scenes'){ TAGS.scenes = scenePool().filter(v=>v!==n); }
    else if(g==='cats'){ TAGS.cats = TAGS.cats.filter(v=>v!==n); if(S.wCat===n) S.wCat=''; }
    else { TAGS.styles = TAGS.styles.filter(v=>v!==n); if(S.iSty===n) S.iSty='全部'; }
    saveTags(); syncTags(); renderTags();
  }
  else if(a==='tgadd'){
    const g=el.dataset.g, inp=document.getElementById('tg_'+g);
    const v=(inp && inp.value || '').trim(); if(!v) return;
    if(tagGroup(g).includes(v)){ alert('已经有这个标签了'); return; }
    if(g==='scenes') TAGS.scenes = scenePool().concat([v]);
    else if(g==='cats') TAGS.cats = TAGS.cats.concat([v]);
    else TAGS.styles = TAGS.styles.concat([v]);
    saveTags(); syncTags(); renderTags();
  }
  else if(a==='tgkeep'){
    const g=el.dataset.g, n=el.dataset.n;
    if(g==='scenes') TAGS.scenes = scenePool().concat([n]);
    else if(g==='cats') TAGS.cats = TAGS.cats.concat([n]);
    else TAGS.styles = TAGS.styles.concat([n]);
    saveTags(); syncTags(); renderTags();
  }
  else if(a==='inspadd') openInsp();
  else if(a==='inspopen') openInspDetail(Number(el.dataset.i));
  else if(a==='itab'){ S.iTab = el.dataset.t; S.iTopic = null; renderInsp(); }
  else if(a==='igropen'){ S.iGrp = el.dataset.u; renderInsp(); }
  else if(a==='igrback'){ S.iGrp = null; renderInsp(); }
  else if(a==='itopen'){ S.iTopic = el.dataset.id; renderInsp(); }
  else if(a==='itback'){ S.iTopic = null; renderInsp(); }
  else if(a==='itnew'){ openTopicNewSheet(null); }
  else if(a==='itnewd'){ openTopicNewSheet(Number(el.dataset.i)); }
  else if(a==='itnewok'){
    const nm = (document.getElementById('tpName')||{}).value || '';
    const de = (document.getElementById('tpDesc')||{}).value || '';
    const t = topicNew(nm, de);
    if(!t){ toast&&toast('专题名要填一下'); return; }
    closeSheet();
    if(_tpFrom!=null && INSP[_tpFrom]){ const f=_tpFrom; _tpFrom=null; inspToggleTid(INSP[f], t.id); openInspDetail(f); }
    else { _tpFrom=null; renderInsp(); }
  }
  else if(a==='itintod'){ const i=Number(el.dataset.i); if(INSP[i] && inspToggleTid(INSP[i], el.dataset.id)){ openInspDetail(i); } }
  else if(a==='iusew'){ const i=Number(el.dataset.i); inspSetUse(INSP[i], el.dataset.u); renderInsp(); }
  else if(a==='iusesheet'){ openInspUseSheet(Number(el.dataset.i)); }
  else if(a==='iused'){ const i=Number(el.dataset.i); inspSetUse(INSP[i], el.dataset.u); closeSheet(); renderInsp(); }
  else if(a==='iusenone'){ const i=Number(el.dataset.i); inspSetUse(INSP[i], ''); closeSheet(); renderInsp(); }
  else if(a==='inspfromitem'){ const r=el.dataset.r; openInsp(); S.inspIds=[r]; renderInspSheet(); }
  else if(a==='inspedit'){ const i=Number(el.dataset.i); closeSheet(); setTimeout(()=>openInsp(i),230); }
  else if(a==='iarch'){ const i=Number(el.dataset.i); const x=INSP[i]; if(x){ x.ar = el.dataset.ar||'已收起'; saveInspStore(); closeSheet(); renderInsp(); } }
  else if(a==='iunarch'){ const i=Number(el.dataset.i); const x=INSP[i]; if(x){ delete x.ar; saveInspStore(); closeSheet(); renderInsp(); } }
  else if(a==='ipicker') openPicker('insp');
  else if(a==='ipickerd'){ S.pickerInspI = Number(el.dataset.i); openPicker('inspd'); }
  else if(a==='imatch'){ openInspMatch(Number(el.dataset.i)); }
  else if(a==='imatchclose'){ openInspDetail(Number(el.dataset.i)); }
  else if(a==='imatchuse'){
    const i = Number(el.dataset.i), x = INSP[i];
    if(x){
      const r = inspMatch(x);
      const ids = [];
      r.groups.forEach(g=>{ if(!g.empty && g.list[0] && g.list[0].sc >= 8) ids.push(g.list[0].it.i); });
      if(ids.length){ x.ids = ids; x.udt = todayStr(); saveInspStore(); }
    }
    openInspDetail(i);
  }
  else if(a==='iunpick'){ S.inspIds = S.inspIds.filter(x=>x!==el.dataset.r); renderInspSheet(); }
  else if(a==='isg'){ const k=el.dataset.s; const arr=(S.inspSg||[]).slice(); const p=arr.indexOf(k); if(p>=0) arr.splice(p,1); else arr.push(k); S.inspSg=arr; renderInspSheet(); }
  else if(a==='isty'){ S.inspSty = (S.inspSty===el.dataset.s?'':el.dataset.s); if(S.inspSty2===S.inspSty) S.inspSty2=''; renderInspSheet(); }
  else if(a==='isty2'){ const k=el.dataset.s; if(k===S.inspSty) return; S.inspSty2 = (S.inspSty2===k?'':k); renderInspSheet(); }
  else if(a==='ifopen'){ openInspFilter(); }
  else if(a==='ifclose'){ S.iFilOpen = false; closeSheet(); }
  else if(a==='ifclear'){ S.iSg='全部'; S.iSty='全部'; S.iLink=false; renderInsp(); openInspFilter(); }
  else if(a==='ifilter'){
    const t=el.dataset.t, v=el.dataset.v;
    if(t==='sg') S.iSg=v; else if(t==='sty') S.iSty=v; else S.iLink = (v==='1');
    renderInsp();
    if(S.iFilOpen) openInspFilter();
  }
  else if(a==='inssave') saveInsp();
  else if(a==='inspbig'){ openPhoto(Number(el.dataset.i), Number(el.dataset.k)); }
  else if(a==='inspmerge'){ openInspMerge(Number(el.dataset.i)); }
  else if(a==='inssplit'){
    const i=Number(el.dataset.i), k=Number(el.dataset.k);
    if(confirm('把这张单独拆成一条新灵感？原来的那组会少一张。')){
      if(splitInsp(i,k)){ closeSheet(); renderInsp(); openInspDetail(0); }
    }
  }
  else if(a==='inspmergego'){
    const f=Number(el.dataset.f), t=Number(el.dataset.t);
    const src=INSP[f], dst=INSP[t];
    if(!src || !dst || f===t) return;
    /* 第一次点：这一行变成“再点一次就并进”，避免误触；第二次点才真并 */
    if(el.dataset.armed!=='1'){
      document.querySelectorAll('#sheet .wrow[data-armed="1"]').forEach(r=>{
        r.dataset.armed='';
        r.classList.remove('armed');
        const s0=r.querySelector('.wtx span');
        if(s0 && s0.dataset.orig) s0.textContent = s0.dataset.orig;
      });
      el.dataset.armed='1';
      el.classList.add('armed');
      const sp=el.querySelector('.wtx span');
      if(sp){ if(!sp.dataset.orig) sp.dataset.orig = sp.textContent; sp.textContent='再点一下，并进这一套'; }
      return;
    }
    if(mergeInsp(f,t)){
      const ni = t-(f<t?1:0);
      closeSheet(); renderInsp();
      toast('已并成一套，多出来的图可以在详情里「拆出」');
      if(INSP[ni]) setTimeout(()=>openInspDetail(ni), 240);
    } else {
      toast('没并上：本地空间可能满了，先删几条旧灵感');
    }
  }
  else if(a==='iphdel'){ const k=Number(el.dataset.k); S.inspPhs = (S.inspPhs||[]).filter((_,j)=>j!==k); S.inspPh=(S.inspPhs[0]||''); renderInspSheet(); }
  else if(a==='iphplus'){ S.inspRep=-1; const inp=document.getElementById('inspFile2'); if(inp) inp.click(); }
  else if(a==='pvclose'){ const v=document.getElementById('pv'); if(v) v.classList.remove('on'); document.body.style.overflow=''; }
  else if(a==='inspdel'){ if(confirm('删掉这条灵感？')){ const ii=Number(el.dataset.i); inspMarkDel(INSP[ii]); INSP.splice(ii,1); saveInspStore(); closeSheet(); renderInsp(); } }
  else if(a==='dcat'){
    const n=document.getElementById('dName'), pr=document.getElementById('dPrice'), tm=document.getElementById('dTimes');
    if(n) S.dName=n.value; if(pr) S.dPrice=pr.value; if(tm) S.dTimes=tm.value;
    S.dCat = el.dataset.c; renderDecide(); }
  else if(a==='wlink'){
    const i=Number(el.dataset.i), w=WISH[i];
    if(w && S.wInsp){
      const ok = wishLinkInsp(w, {t:S.wInsp.t, ph:S.wInsp.ph});
      S.lsub = 'insp';
      closeSheet(); renderLook();
      if(!ok) alert('这条灵感已经挂在这件上了');
    }
  }
  else if(a==='wishadd'){ openWishAdd(); }
  else if(a==='wboxopen'){ openWishBox(); }
  else if(a==='wdel'){ wishDel(Number(el.dataset.i)); }
  else if(a==='wboxlink'){ openWishLink(Number(el.dataset.i)); }
  else if(a==='wishfrominsp'){ openWishAdd(+el.dataset.i); }
  else if(a==='wishopen'){ openWish(+el.dataset.i); }
  else if(a==='wtabs'){ S.wtab = el.dataset.s; S.wcf = []; renderDecide(); }
  else if(a==='wssopen'){ S.wsOpen = !S.wsOpen; renderDecide(); }
  else if(a==='wsst'){ S.wss = el.dataset.s; S.wsOpen = false; renderDecide(); }
  else if(a==='wcft'){
    if(!Array.isArray(S.wcf)) S.wcf = [];
    const c = el.dataset.c;
    if(c==='__all'){ S.wcf = []; }
    else { const k = S.wcf.indexOf(c); if(k>=0) S.wcf.splice(k,1); else S.wcf.push(c); }
    renderDecide();
  }
  else if(a==='wpush'){ openWish(+el.dataset.i); }
  else if(a==='wcut'){
    const i = +el.dataset.i;
    if(WISH[i]){ WISH[i].st = '放弃'; WISH[i].note = WISH[i].note || '挂了太久，撤掉'; saveWish(); }
    renderDecide();
  }
  else if(a==='wcatx'){ S.wCat = el.dataset.c; renderWishSheet(!!S.wNew); }
  else if(a==='wconcl'){ S.wConcl = (S.wConcl===el.dataset.s?'':el.dataset.s); renderWishSheet(!!S.wNew); }
  else if(a==='wishsave'){ saveWishNew(); }
  else if(a==='wsave'){ saveWishDecision(); }
  else if(a==='wdrop'){ const i=+el.dataset.i; if(WISH[i]){ WISH[i].st='放弃'; saveWish(); } closeSheet(); renderDecide(); }
  else if(a==='decopen'){ openDecDetail(+el.dataset.i); }
  else if(a==='bkdump'){ bkDump(el.dataset.v); }
  else if(a==='bkrestore'){ bkRestore(); }
  else if(a==='bkdo'){ bkDo(); }
  else if(a==='bkcopy'){
    const t=document.getElementById('bkBox'); if(t){ t.select(); try{ document.execCommand('copy'); }catch(e){} }
    const b=document.querySelector('[data-act=bkcopy]'); if(b){ b.textContent='已复制'; }
  }
  else if(a==='pclear'){
    if(confirm('清空手机本地的标注/打卡缓存？表格里的数据不受影响，清完以表格为准。')){
      [LS_AN,LS_DT,LS_CK,LS_NEW,LS_DEL].forEach(k=>{ try{ localStorage.removeItem(k); }catch(e){} });
      location.reload();
    }
  }
  else if(a==='fresh'){ if(window.__forceUpdate) window.__forceUpdate(); else location.reload(); }
  else if(a==='dump') dumpPending();
  else if(a==='copydump'){ copyDump(); }
});

S.fselS = ''; S.fselF = ''; S.fselSes = [];
S.spendYear = (()=>{ const ys=[...new Set(ITEMS.filter(x=>x.dt).map(x=>x.dt.slice(0,4)))]; const ty=String(new Date().getFullYear()); return ys.includes(ty)?ty:'ALL'; })();
setTab('wardrobe');
/* ---------- 单品详情：关联照片 ---------- */
function relatedPics(it){
  const out = [];
  (INSP||[]).forEach((x,idx)=>{
    if((x.ids||[]).includes(it.i) && x.ph) out.push({ph:x.ph, kind:'灵感', cap:(x.t||'').slice(0,8), src:'insp', idx:idx, d:x.d||''});
  });
  allChecks().forEach((c,idx)=>{
    if((c.ids||[]).includes(it.i) && c.ph) out.push({ph:c.ph, kind:'实穿', cap:(c.d||'').slice(5).replace('-','/'), src:'chk', idx:idx, d:c.d||''});
  });
  out.sort((a,b)=>(b.d||'').localeCompare(a.d||''));
  return out;
}
function picOfSrc(src, idx){
  if(src==='insp'){ const x=(INSP||[])[idx]; return {ph:(x&&x.ph)||'', t:(x&&x.t)||'灵感', d:(x&&x.d)||''}; }
  const c=(allChecks()||[])[idx];
  return {ph:(c&&c.ph)||'', t:(c&&c.f)||'', d:(c&&c.d)||''};
}
function doWearNow(rid){
  const d = todayStr();
  const ex = LOCAL_CK.find(c=>c.d===d);
  if(ex){ ex.ids = ex.ids||[]; if(!ex.ids.includes(rid)) ex.ids.push(rid); }
  else LOCAL_CK.unshift({d:d, sc:'', fe:'', ids:[rid], ph:''});
  lsSet(LS_CK, LOCAL_CK);
  S.wearAsk = null;
  openItem(rid);
}

/* ---------- 穿搭库（方案，无实拍图） ---------- */
/* 封面：四宫格递归。左上外套 / 右上上装 / 右下下装 / 左下其余；某格超过一件，就把那一格自己再拆四格。
   版式规则由数据窗口定，App 只按它渲染，不建槽位表。 */
const WHY_TAGS = ['版型','材质','颜色','场合'];
function lookCover(its){
  const b = {o:[], t:[], b:[], r:[]};
  (its||[]).forEach(x=>{
    const k = x.k || '';
    if(k==='外套' && !b.o.length) b.o.push(x);
    else if(['针织','衬衫','T恤','吊带'].indexOf(k)>=0) b.t.push(x);
    else if(['裤装','裙装','半身裙','连衣裙'].indexOf(k)>=0) b.b.push(x);
    else b.r.push(x);
  });
  const cell = x => '<div class="qcell">' + (x && x.img ? '<img src="'+x.img+'" alt="">' : '') + '</div>';
  const slot = arr=>{
    if(!arr.length) return '<div class="qcell"></div>';
    if(arr.length===1) return cell(arr[0]);
    return '<div class="qcell qsub">' + arr.slice(0,4).map(cell).join('') + '</div>';
  };
  return '<div class="libcov">' + slot(b.o) + slot(b.t) + slot(b.r) + slot(b.b) + '</div>';
}
function lookWhy(l){ return (l && l.why) || {}; }
function lookWorn(l){
  /* 这套的每一件都在那天出现过，就算穿过一次（不要求当天只有这几件） */
  const ids = (l.ids||[]);
  if(!ids.length) return 0;
  try{
    const cks = (typeof allChecks==='function' ? allChecks() : []) || [];
    return cks.filter(c => { const d=(c.ids||[]); return ids.every(x=>d.indexOf(x)>=0); }).length;
  }catch(e){ return 0; }
}
/* 好在哪：默认一行小 chips；点开才是四选 + 一句为什么。跳过就是跳过，不追问。 */
function whyBlock(l, li){
  const w = lookWhy(l), tg = (w.tg||[]);
  const open = (S.whyOpen === li);
  if(!open && !tg.length && !w.nt)
    return '<div class="whywrap"><div class="whyline"><button class="whychip ghost" data-act="whyopen" data-i="'+li+'">＋ 补一句好在哪</button></div></div>';
  if(!open)
    return '<div class="whywrap"><div class="whyline">'
      + tg.map(t=>'<span class="whychip on">'+t+'</span>').join('')
      + '<button class="whychip ghost" data-act="whyopen" data-i="'+li+'">改</button></div>'
      + (w.nt ? '<div class="whytext">'+esc(w.nt)+'</div>' : '') + '</div>';
  return '<div class="whybar"><div class="t">这套好在哪？</div>'
    + '<div class="whyline" style="margin-top:8px">' + WHY_TAGS.map(t=>'<button class="whychip'+((tg.indexOf(t)>=0)?' on':'')+'" data-act="whytg" data-i="'+li+'" data-t="'+t+'">'+t+'</button>').join('')
    + '<button class="whychip ghost" data-act="whyopen" data-i="'+li+'">收起</button></div>'
    + '<textarea id="whyNote" data-i="'+li+'" placeholder="补一句为什么（可不填）：两块料都是粗的，互相应和">'+esc(w.nt||'')+'</textarea>'
    + '<div class="h">点按钮就生效，不用打字。这句就是规则草稿的原料。</div>'
    + '<button class="whychip" data-act="whysave" data-i="'+li+'" style="margin-top:9px;background:#2A2622;color:#FFF8EC">存下这句话</button></div>';
}
function openLibDetail(li){
  const l = LOOKS[li]; if(!l) return;
  const its = (l.ids||[]).map(r=>itemById(r)).filter(Boolean);
  const worn = lookWorn(l);
  S.libDetail = li; S.whyOpen = li;
  if(S.libEdit === li && S.libEditIds) return renderLibEdit(li);
  openSheet('<div class="sh-grab"><i></i></div><div class="sh-body">'
    + '<div style="display:flex;align-items:center"><span style="font-size:11px;color:#A9A093;line-height:26px">这一套</span>'
    + '<button class="libtopedit" data-act="libedit" data-i="'+li+'">改这套</button>'
    + '<span class="dc" data-act="close" style="margin-left:auto;width:26px;height:26px;border-radius:50%;background:#F2EFE8;display:flex;align-items:center;justify-content:center;font-size:11px;color:#8B8272;flex:none">✕</span></div>'
    + '<div>' + lookCover(its) + '</div>'
    + '<div style="font-size:15px;font-weight:600;margin-top:12px">' + esc(l.t||'这套') + '</div>'
    + '<div class="libmeta"><span>' + its.length + ' 件' + (l.sty?(' · '+esc(l.sty)):'') + ' · 穿过 ' + worn + ' 次</span></div>'
    + whyBlock(l, li)
    + '<div class="sec-title" style="margin-top:14px"><span class="t">这套的单品</span><span class="m">点开可改</span></div>'
    + '<div class="librow">' + its.map(x=>'<div class="lk" data-act="item" data-r="'+x.i+'">'+(x.img?'<img src="'+x.img+'" alt="">':'<div class="ph"></div>')+'<span>'+esc(x.c)+'</span></div>').join('') + '</div>'
    + '<div style="height:14px"></div>'
    + '<div class="libacts"><button class="mini star'+(l.fav?' on':'')+'" data-act="libfav" data-i="'+li+'">'+(l.fav?'★ 已收藏':'☆ 收进收藏')+'</button>'
    + '<button class="mini" data-act="diyfrom" data-i="'+li+'">进画板拼图</button>'
    + '<button class="mini" data-act="libplan" data-i="'+li+'">排进某天</button></div>'
    + '<div style="height:16px"></div></div>');
}
/* 改这套：换件 / 去掉 / 加件 / 改名字，存下改动才落库（改到一半退出就作废） */
function renderLibEdit(li){
  if(li==null) li = (S.libEdit!=null ? S.libEdit : S.libDetail);
  const l = LOOKS[li]; if(!l || !S.libEditIds) return;
  S.libEdit = li;
  const ids = S.libEditIds;
  const its = ids.map(r=>itemById(r)).filter(Boolean);
  const tile = (x, j)=>'<div class="lke">'
    + '<div class="lkeimg">'+(x.img?'<img src="'+x.img+'" alt="">':'<div class="ph"></div>')+'</div>'
    + '<span>'+esc(x.c||'')+'</span>'
    + '<div class="lkebtns"><button data-act="libswap" data-i="'+j+'">换</button><button data-act="libdrop" data-i="'+j+'">✕</button></div></div>';
  openSheet('<div class="sh-grab"><i></i></div><div class="sh-body">'
    + '<div style="display:flex"><span style="font-size:11px;color:#A9A093;line-height:26px">改这套 · 还没存</span>'
    + '<span class="dc" data-act="libeditcancel" data-i="'+li+'" style="margin-left:auto;width:26px;height:26px;border-radius:50%;background:#F2EFE8;display:flex;align-items:center;justify-content:center;font-size:11px;color:#8B8272;flex:none">✕</span></div>'
    + '<div>' + lookCover(its) + '</div>'
    + '<input class="libname" id="libEditName" value="'+esc(l.t||'')+'" placeholder="这套叫什么（可不填）" autocomplete="off">'
    + '<div class="sec-title" style="margin-top:14px"><span class="t">这套的单品</span><span class="m">'+its.length+' 件 · 至少两件</span></div>'
    + '<div class="lkerow">' + its.map(tile).join('') + '</div>'
    + '<button class="lkeadd" data-act="libadd">＋ 再加一件</button>'
    + '<div style="height:14px"></div>'
    + '<div class="libacts"><button class="mini ghost" data-act="libeditcancel" data-i="'+li+'">不改了</button>'
    + '<button class="mini" data-act="libeditsave" data-i="'+li+'">存下改动</button></div>'
    + '<div class="h" style="margin-top:8px">这套的收藏、好在哪、穿过的次数都保留。</div>'
    + '<div style="height:16px"></div></div>');
}
function libEditSave(){
  const li = (S.libEdit!=null ? S.libEdit : S.libDetail), l = LOOKS[li]; if(!l || !S.libEditIds) return;
  const ids = [];
  S.libEditIds.forEach(r=>{ const it=itemById(r); if(it && ids.indexOf(r)<0) ids.push(r); });
  if(ids.length < 2){ toast('至少留两件才算一套'); return; }
  const key = ids.slice().sort().join(',');
  const dup = LOOKS.some((x,j)=>j!==li && (x.ids||[]).slice().sort().join(',')===key);
  if(dup){ toast('库里已经有一套一模一样的了，换一件再存'); return; }
  l.ids = ids;
  const nm = document.getElementById('libEditName');
  if(nm && nm.value.trim()) l.t = nm.value.trim();
  l.udt = todayStr();
  if(!saveLooks()){ toast('没存进去：手机本地空间满了'); return; }
  S.libEdit = null; S.libEditIds = null;
  openLibDetail(li);
  toast('改好了 · '+ids.length+' 件');
}
function renderLib(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const all = LOOKS.slice().reverse();
  const favN = all.filter(l=>l.fav).length;
  const tab = S.libTab || 'fav';
  const list = tab==='fav' ? all.filter(l=>l.fav) : all;
  const card = (l,i)=>{
    const its = (l.ids||[]).map(r=>itemById(r)).filter(Boolean);
    const li = all.length-1-i;
    return `<div class="libcard${l.fav?' fav':''}" data-li="${li}">
      <div data-act="libopen" data-i="${li}">${lookCover(its)}</div>
      <div class="libmeta"><b>${esc(l.t||'这套')}</b><span>${its.length} 件${l.sty?' · '+esc(l.sty):''}${l.src?' · '+esc(l.src):''}</span></div>
      ${whyBlock(l, li)}
      <div class="libacts">
        <button class="mini star${l.fav?' on':''}" data-act="libfav" data-i="${li}">${l.fav?'★ 已收藏':'☆ 收进收藏'}</button>
        <button class="mini" data-act="libplan" data-i="${li}">排进某天</button>
        <button class="mini ghost" data-act="libdel" data-i="${li}">删掉</button>
      </div>
    </div>`;
  };
  b.innerHTML = `
    <div class="insp-top"><div><span class="t">穿搭库</span><span class="m">${all.length} 套</span></div><button class="insp-add" data-act="libnew">＋ 新建一套</button></div>
    <div class="seg">
      <button class="segbtn${tab==='fav'?' on':''}" data-act="libtab" data-s="fav">收藏夹 · ${favN}</button>
      <button class="segbtn${tab==='raw'?' on':''}" data-act="libtab" data-s="raw">随手存的 · ${all.length}</button>
    </div>
    <p class="libintro">${tab==='fav'
      ? '这栏只放你验证过、真穿得出去的那几套。还没收进来的，都在「随手存的」里。'
      : '想到就存下来的方案，会杂。哪套真穿出门过、觉得对，就点「收进收藏」挑出来。'}</p>
    <p class="libhint">轻点看详情，长按直接排期。</p>
    ${list.length ? list.map(card).join('') : (tab==='fav'
      ? `<div class="empty">收藏夹还空着。<br>去「随手存的」里翻一遍，<br>觉得哪套真穿得出去，点「收进收藏」。</div>`
      : `<div class="empty">还没有存下来的方案。<br>在单品详情页点「围绕它搭一套」，<br>搭好之后可以存进这里。</div>`)}`;
}
function libPlanSet(li, d){
  const l = LOOKS[li]; if(!l) return;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d||'')){ toast('这个日期没认出来'); return; }
  PLAN[d] = {ids:(l.ids||[]).slice(), sty:l.sty||'', note:'', t:Date.now()};
  const ok = savePlanAll();
  closeSheet();
  if(!ok){ toast('没存进去：手机本地空间满了，先删掉几张旧的实拍照片'); return; }
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">已排进 '+(d===todayStr()?'今天':d.slice(5)+' 周'+wdOf(d))+'</span><span class="m">'+(l.ids||[]).length+' 件</span></div>'
    +'<p class="hint">那天在日历里能看到这套；到那天点「就穿这套」就能打卡。</p>'
    +'<div style="height:6px"></div><button class="btn ghost" data-act="close">好</button>');
}
function openLibPlan(li){
  const ds = planDates(7);
  const l = LOOKS[li]; if(!l) return;
  const key = a=>(a||[]).slice().sort().join(',');
  const mine = key(l.ids);
  const booked = ds.filter(d=>PLAN[d]);
  const sameDay = ds.filter(d=>PLAN[d] && key(PLAN[d].ids)===mine);
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">'+(l.ids||[]).length+' 件</span></div>'
    +(booked.length
      ? '<p class="hint" style="margin:0 0 8px">这周已经排了 '+booked.length+' 天：'+booked.map(d=>d.slice(5)+' 周'+wdOf(d)).join('、')
        + (sameDay.length ? '；其中 '+sameDay.map(d=>d.slice(5)).join('、')+' 排的就是这一套。' : '。')
        + '</p>'
      : '<p class="hint" style="margin:0 0 8px">这周还空着，选一天排进去。</p>')
    +'<div class="chips wrap">'+ds.map(d=>{
        const has = !!PLAN[d], same = has && key(PLAN[d].ids)===mine;
        const tag = same ? ' · 已排' : (has ? ' · 已排别的' : '');
        return '<button class="chip'+(same?' on':'')+'" data-act="libplan2" data-d="'+d+'" data-i="'+li+'" style="'+(same?'':'')+'"><span>'+d.slice(5)+' 周'+wdOf(d)+tag+'</span></button>';
      }).join('')+'</div>'
    +'<div class="libdate"><input type="date" id="libPlanDate" min="'+todayStr()+'" value="'+todayStr()+'" autocomplete="off">'
    +'<button class="chip" data-act="libplan2date" data-i="'+li+'">排这天</button></div>'
    +'<p class="hint">上面只有这一周；更远的日子用日期框自己挑。排进去之后，在日历那天能看到这套；到那天点「就穿这套」就能打卡。原来排过的安排会被替换。</p>'
    +'<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>');
}

/* ---------- 版本探测：让打开的页面自己跟上新版 ----------
   背景（踩过的坑，别改回去）：
   1) 单文件 App 有 5MB 多，浏览器/CDN 会缓存 HTML，桌面图标或常驻标签页会一直停在旧版；
   2) 曾经把版本号写成 <meta name="app-ver">，但豆包托管平台渲染时会重建 <head>，
      自定义 meta 被丢掉 —— 页面里读不到版本，探测等于没做，于是"底栏消失/样式不对"反复出现；
   3) 现在以 <html data-ver> 为主通道（<html> 上的属性平台保得住），meta 只作兼容兜底。

   做法：启动 1.5 秒后、以及标签页重新可见时（10 分钟节流），
   取自己这份 HTML 的头 16KB 找 data-ver，和当前版本不一致就带随机参数重进一次。
   同一会话只跳一次，避免死循环；file:// 下不启用。 */
(function () {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

  var SHORT = /v\d+/;

  function readCur() {
    var d = document.documentElement.getAttribute('data-ver');
    if (d) { var m = SHORT.exec(d); if (m) return m[0]; }
    var meta = document.querySelector('meta[name="app-ver"]');
    if (meta && meta.content) { var m2 = SHORT.exec(meta.content); if (m2) return m2[0]; }
    return '';
  }

  var CUR = readCur();
  if (!CUR) return;               // 老页面读不到版本就别乱跳

  var lastCheck = 0;
  var busy = false;

  function parseVer(t) {
    var m = t.match(/data-ver="(v\d+)"/);
    if (m) return m[1];
    var m2 = t.match(/name="app-ver" content="([^"]+)"/);
    if (m2) { var s = SHORT.exec(m2[1]); if (s) return s[0]; }
    return '';
  }

  function probe() {
    if (busy) return;
    busy = true;
    lastCheck = Date.now();
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) {}
    var opt = { cache: 'no-store' };
    if (ctrl) opt.signal = ctrl.signal;
    fetch(location.pathname + '?_p=' + Date.now(), opt).then(function (r) {
      if (!r.ok) return '';
      if (!r.body || !r.body.getReader) return r.text();
      var rd = r.body.getReader(), got = '', dec = new TextDecoder();
      function step() {
        return rd.read().then(function (x) {
          if (x.done) return got;
          got += dec.decode(x.value, { stream: true });
          if (got.length > 16384) {
            try { ctrl.abort(); } catch (e) {}
            return got;
          }
          return step();
        });
      }
      return step();
    }).then(function (t) {
      busy = false;
      if (!t) return;
      var v = parseVer(t);
      if (!v || v === CUR) return;
      try { if (sessionStorage.getItem('ver_jumped') === v) return; } catch (e) {}
      try { sessionStorage.setItem('ver_jumped', v); } catch (e) {}
      var sep = location.search ? '&' : '?';
      location.replace(location.pathname + location.search + sep + '_r=' + Date.now() + location.hash);
    }).catch(function () { busy = false; });
  }

  setTimeout(probe, 1500);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastCheck < 10 * 60 * 1000) return;
    probe();
  });

  /* 设置页的「检查更新」按钮走这里：直接带新参数重进，不依赖任何探测 */
  window.__forceUpdate = function () {
    var sep = location.search ? '&' : '?';
    location.replace(location.pathname + location.search + sep + '_r=' + Date.now() + location.hash);
  };
})();

/* 收尾：只有闭合标签，必须排在 src/*.js 的最后，别往这里加代码 */
/* ===== 演示数据：第一次打开时给打卡页灌 3 天排期，方便看到完整效果 ===== */
if(!localStorage.getItem('wardrobe_plan_v1')){
  try{
    var _day = function(n){
      var t = new Date(); t.setDate(t.getDate()+n);
      var p2 = function(v){ return String(v).padStart(2,'0'); };
      return t.getFullYear()+'-'+p2(t.getMonth()+1)+'-'+p2(t.getDate());
    };
    PLAN[_day(0)] = {ids:['demo_o102','demo_s102','demo_k102','demo_p101'], sty:'知性通勤', note:'', t:Date.now()};
    PLAN[_day(1)] = {ids:['demo_o101','demo_k101','demo_p102'], sty:'优雅知性', note:'', t:Date.now()};
    PLAN[_day(2)] = {ids:['demo_d101','demo_o103','demo_sh102'], sty:'浪漫约会', note:'', t:Date.now()};
    savePlanAll();
  }catch(e){}
}
</script>
</body>
</html>