/* ===== 00_head.js · 全局状态与初始化：ITEMS 组装、SEED、localStorage 键、通用小工具 ===== */
<script>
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
ITEMS.forEach(x=>{ x.kc = x.k; x.k = normCat(x.k); if(SEO[x.i]) x.se = SEO[x.i]; if(DEL.indexOf(x.i)>=0) x.del=1; });
window.ITEMS = ITEMS;

const SEED_CHECKS = __CHECKS__;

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
function catCount(c){
  if(c==='全部') return ITEMS.filter(x=>!isRet(x)).length;
  if(c===RETIRED) return ITEMS.filter(isRet).length;
  return ITEMS.filter(x=>!isRet(x) && catOf(x)===c).length;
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
function subList(c){
  const base = c==='全部' ? ITEMS.filter(x=>!isRet(x)) : ITEMS.filter(x=>catOf(x)===c);
  const order = orderedSubNames(c);
  const cnt = {};
  base.forEach(x=>{ const s=subOf(x); cnt[s]=(cnt[s]||0)+1; });
  return order.filter(s=>cnt[s]).map(s=>({s, n:cnt[s]}));
}
const SCENES = ['通勤','约会','居家','运动','正式场合'];
const LS_CK = 'wardrobe_checks_v2';
const LS_AN = 'wardrobe_annot_v1';
const LS_DT = 'wardrobe_dates_v1';
const WD = ['一','二','三','四','五','六','日'];

const S = { tab:'wardrobe', cat:'全部', sub:'全部', sort:'def', sortView:'cat', mxYear:null, mxCell:null, stSeason:'冬', q:'', picked:[], scene:'通勤', feel:'', inspSg:[], inspSty:'', inspSty2:'',
  recDate:'', pickerCat:'全部', pickerSel:[], pickerBack:'record', limit:30, nameEdit:null, rend:0,
  lsub:'look', lookMode:'scene', anchor:null, anchorWhy:'', anchorTags:[], spendYear:null, spendSel:null, open:{},  inspText:'', inspIds:[], inspPh:'', inspPhs:[], inspRep:-1, inspSc:'通勤', iSg:'全部', iSty:'全部', iLink:false, lSty:[], lSg:'', lEv:'', lFlags:{}, wE:null, wCat:'', wCl:'', wMt:'', wUrl:'', wPrice:'', wTimes:'', wWhy:'', dCat:'针织', dName:'', dPrice:'', dTimes:'', dPh:'', decResult:null,
  ym:{y:new Date().getFullYear(), m:new Date().getMonth()+1}, sel:'', fselSes:[], incShoes:false };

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
function saveAnnot(){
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
    if(!alive) delete ANNOT[k];
  });
  return lsSet(LS_AN, ANNOT);
}
/* 一次性：清掉只存在于本地、对应单品已从衣橱删除的孤儿标注 */
(()=>{
  const K='wardrobe_orphan_clean_v1';
  if(lsGet(K,'')==='1') return;
  delete ANNOT['reczz28hRyHni0iz'];
  saveAnnot(); lsSet(K,'1');
})();
let DATEOV = lsGet(LS_DT, (SEED&&SEED.dates)||{});
let LOCAL_CK = lsGet(LS_CK, (SEED&&SEED.checks)||[]);
const LS_OOTD = 'wardrobe_ootd_v1';
let STARS = lsGet(LS_OOTD, {});
function ckKey(c){ return (c.d||'')+'|'+((c.ids||[]).slice().sort().join(',')); }
function isStar(c){ const k=ckKey(c); return STARS[k]!==undefined ? !!STARS[k] : !!c.star; }
function setStar(c,v){ STARS[ckKey(c)] = v; lsSet(LS_OOTD, STARS); }
const BASEV = {};
ITEMS.forEach(it=>{ BASEV[it.i] = {s:it.s||'', f:it.f||'', fe:it.fe||'', st:it.st||'', dt:it.dt||''}; });
ITEMS.forEach(it=>{ const a=ANNOT[it.i]; if(a){ if(a.s) it.s=a.s; if(a.f) it.f=a.f; if(a.fe) it.fe=a.fe; if(a.st) it.st=a.st; if(a.n) it.n=a.n; if(a.k) it.k=normCat(a.k); if(a.sub) it.sub=a.sub; } const d=DATEOV[it.i]; if(d) it.dt=d; });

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
  if(it.img) return `<img class="${cls}" src="${it.img}" alt="${esc(it.c)}" onerror="this.style.opacity=0">`;
  return `<div class="${cls} ph"><span>${esc(it.c)}</span></div>`;
}
function itemById(rid){ return ITEMS.find(x=>x.i===rid); }
function allChecks(){ return SEED_CHECKS.concat(LOCAL_CK); }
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

/* ===== 10_closet.js · 衣橱：列表、单品卡、分组 ===== */
/* ---------- 衣橱 ---------- */
function renderWardrobe(){
  const el = document.getElementById('v-wardrobe');
  const rail = ['全部'].concat(L1.filter(c=>catCount(c))).concat(catCount(RETIRED)?[RETIRED]:[]).map(c=>
    `<button class="railitem${c===S.cat?' on':''}" data-act="cat" data-c="${c}"><span class="rn">${c}</span><span class="rc">${catCount(c)}</span></button>`).join('');
  const subs = (S.cat==='全部' || S.cat===RETIRED) ? [] : subList(S.cat);
  const subHTML = (S.cat==='全部' || S.cat===RETIRED) ? '' :
    `<div class="subchips" id="subChips">${[{s:'全部',n:ITEMS.filter(x=>catOf(x)===S.cat).length}].concat(subs).map(o=>
      `<button class="subchip${o.s===S.sub?' on':''}" data-act="sub" data-s="${o.s}">${o.s} ${o.n}</button>`).join('')}</div>`;
  el.innerHTML = `
    <div class="wtop">
      <div class="search">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/></svg>
        <input id="q" placeholder="搜名字、品牌或编号" value="${esc(S.q)}">
      </div>
      <button class="sortb" data-act="filteropen" aria-label="筛选">筛选${(S.wsg&&S.wsg!=='全部')?'<b class="fdot"></b>':''}</button>
      <button class="sortb" data-act="sortopen" aria-label="排序"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>排序</button>
    </div>
    <div class="wbrowse">
      <aside class="rail">${rail}</aside>
      <div class="pane">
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
  if(key==='未标') return !g.length;
  if(key==='冬') return g.includes('冬');
  if(key==='夏') return g.includes('夏');
  if(key==='春秋') return g.includes('春') || g.includes('秋');
  return true;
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
const LS_PLAN = 'wardrobe_plan_v1', LS_LOOKS = 'wardrobe_looks_v1';
let PLAN = lsGet(LS_PLAN, (SEED&&SEED.plan)||{});
let LOOKS = lsGet(LS_LOOKS, (SEED&&SEED.looks)||[]);
const PSTY = [
  {k:'优雅知性', tags:['通勤','正式'], hint:'日常常穿 · 最稳'},
  {k:'复古文艺', tags:['文艺','法式','复古'], hint:''},
  {k:'休闲帅气', tags:['休闲','运动','街头','中性'], hint:''}
];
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
const APP_VER = 'demo · 2026-12-24';
const WX_CITY = '上海';   // 需要改城市就改这里
const PLAN_LOOKBACK = 7;
let PLAN_BAN = [];          /* 本次会话已出过的套，避免连点“换一套”来回跳 */
let PLAN_MEM = null;
function dayGap(a,b){ const t1=new Date(a+'T00:00:00').getTime(), t2=new Date(b+'T00:00:00').getTime(); return Math.round((t1-t2)/864e5); }
const COOL_DAYS = 3;   /* 0=当天，3=三天前：这几天穿过的单件不再排，等于至少隔 3 天 */
const UPN = ['T恤','衬衫','针织','吊带'], DNN = ['裤装','裙子'];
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
  const conf = PSTY.find(p=>p.k===style) || PSTY[0];
  const used = new Set(extra||[]);
  const cold = coldOf(S.planDate || todayStr());
  const out = [];
  if(cold){ const c = planPick(['外套'], conf.tags, used, null, rare); if(c){ out.push(c); used.add(c.i); } }
  const up = planPick(['T恤','衬衫','针织','吊带'], conf.tags, used, null, rare);
  if(up){ out.push(up); used.add(up.i); }
  const dn = planPick(['裤装','裙子'], conf.tags, used, null, rare);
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
  const conf = PSTY.find(p=>p.k===style) || PSTY[0];
  const used = new Set([anchor.i].concat(extraEx||[]));
  const slot = slotOf(anchor.k);
  const cold = coldOf(S.planDate || todayStr());
  const out = [anchor];
  ['外套','上装','下装'].forEach(sl=>{
    if(sl===slot) return;
    if(sl==='外套' && !cold) return;
    const cats = sl==='外套' ? ['外套'] : (sl==='上装' ? ['T恤','衬衫','针织','吊带'] : ['裤装','裙子']);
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
  const dn = list.find(x=>['裤装','裙子'].includes(x.k));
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
  PSTY.forEach(conf=>{
    if(!S.planCand[conf.k]) S.planCand[conf.k] = planBuild(conf.k, allUsed.slice(), false);
    (S.planCand[conf.k]||[]).forEach(x=>{ if(allUsed.indexOf(x.i)<0) allUsed.push(x.i); });
  });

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
  const candHTML = PSTY.map(conf=>{
    const list = S.planCand[conf.k]||[];
    const isSel = sameSet(list);
    return '<div class="pcardx'+(isSel?' on':'')+'" data-act="planuse" data-s="'+conf.k+'">'
      +'<div class="th">'+list.slice(0,4).map(x=>'<img src="'+x.img+'" alt="">').join('')+'</div>'
      +'<div class="tb"><b>'+esc(conf.k)+'</b></div>'
      +'<div class="acts">'
      +'<button class="b1" data-act="planredo" data-s="'+conf.k+'">重配</button>'
      +'<button class="b2" data-act="planuse" data-s="'+conf.k+'">'+(isSel?'当前':'换上')+'</button>'
      +'</div></div>';
  }).join('');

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
  const catsOf = k=>{ const sl=slotOf(k); return sl==='外套'?['外套']:(sl==='上装'?['T恤','衬衫','针织','吊带']:(sl==='下装'?['裤装','裙子']:['包','配饰'])); };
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
  const conf = PSTY.find(p=>p.k===style) || PSTY[0];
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
  addSlot('下装', ['裤装','裙子']);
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
  const conf = PSTY.find(p=>p.k===style) || PSTY[0];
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
      const cats = sl==='外套' ? ['外套'] : (sl==='上装' ? ['T恤','衬衫','针织','吊带'] : (sl==='下装' ? ['裤装','裙子'] : ['包','配饰']));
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
  if(!item && !card) return;
  if(e.target.closest('.del') || e.target.closest('button:not(.pitem)')) return;
  planLPFired = false;
  lpStart = {x:e.clientX, y:e.clientY};
  const lpEl = item || card;
  if(planLP) clearTimeout(planLP);
  lpEl.classList.add('pressing');
  planLP = setTimeout(()=>{
    planLPFired = true;
    lpEl.classList.remove('pressing');
    lpEl.classList.add('lpact');
    setTimeout(()=>lpEl.classList.remove('lpact'), 520);
    if(item && item.dataset.act==='planitem'){ openPlanItemMenu(Number(item.dataset.i)); }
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
        const img = c0 && c0.ph ? `<img src="${c0.ph}" loading="lazy" alt="">` : '';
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
  return cs.map((c,ci)=>`<div class="daycard">
      <div class="dh"><b>${Number(d.slice(5,7))} 月 ${dn} 日 · 周${wd}</b><span class="dhr"><em>${esc(c.sc||'未填场合')}</em><button class="starmini${isStar(c)?' on':''}" data-act="ckstar" data-d="${d}" data-i="${ci}" title="设为 OOTD">${isStar(c)?'★':'☆'}</button></span></div>
      ${c.ph?`<img class="bigphoto" src="${c.ph}" loading="lazy" alt="">`:''}
      <div class="dayrow">${(c.ids||[]).map(r=>{const it=itemById(r); return it?`<div class="lk" data-act="item" data-r="${r}">${pic(it,'')}<span class="c">${esc(it.c)}</span></div>`:'';}).join('')}</div>
      ${c.fe?`<p>${esc(c.fe)}</p>`:''}
    </div>`).join('') + `<div style="height:10px"></div><button class="recbtn" data-act="rec" data-d="${d}">再记录一次</button>`;
}

/* ===== 31_record.js · 记录（当天回写） ===== */
/* ---------- 记录 ---------- */
function openRecord(date){
  S.recDate = date; S.picked = []; S.feel = ''; S.scene = '通勤'; S.recPh = '';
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
    <button class="vbtn" data-act="voice" data-t="feel" data-label="语音记一句"><span class="vdot"></span>语音记一句</button>
    <div style="height:14px"></div>
    <button class="btn" data-act="save">存下这条</button>
    <div style="height:6px"></div></div>`;
  const f = document.getElementById('feel'); if(f) f.addEventListener('input', e=>{ S.feel = e.target.value; });
  const rf = document.getElementById('recPhFile');
  if(rf) rf.addEventListener('change', e=>{
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const fr = new FileReader();
    fr.onload = ev=>{
      const im = new Image();
      im.onload = ()=>{
        const w = Math.min(760, im.width), h = Math.round(im.height*w/im.width);
        const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
        cv.getContext('2d').drawImage(im,0,0,w,h);
        S.recPh = cv.toDataURL('image/jpeg',0.66);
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
      <span class="fv"><i>${esc(it.f||'未标频率')}</i><i>${esc(it.s||'未标')}</i>${sgArr(it).map(g=>`<i>${esc(g)}</i>`).join('')}<i>${esc(catOf(it))}${subOf(it)?'·'+esc(subOf(it)):''}</i></span>
      <span class="fch">${F.tag?'收':'›'}</span>
    </button>
    ${F.tag?`<div class="foldbody">
      <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">${['A 常穿','B 偶尔','C 很少','D 没穿'].map(v=>`<button class="opt${it.f===v?' on':''}" data-act="setf" data-v="${v}" data-r="${it.i}" style="font-size:11.5px">${v.replace(' ','')}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">${['喜欢','不错','一般','后悔'].map(v=>`<button class="opt${it.s===v?' on':''}" data-act="sets" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">还在穿吗</div><div class="ops">${['在穿','闲置','已淘汰'].map(v=>`<button class="opt${it.st===v?' on':''}" data-act="setst" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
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
  S.pickerCat = '全部';
  S.pickerQ = '';
  S.pickerSort = 'wear';
  if((back||'record')!=='plan') S.planAddStyle = '';
  S.pickerSel = (S.pickerBack==='insp' ? S.inspIds : (S.pickerBack==='inspd' && INSP[S.pickerInspI]) ? (INSP[S.pickerInspI].ids||[]) : S.pickerBack==='plan' ? (S.planSel||[]) : S.picked).slice();
  renderPicker();
}
function pickerList(){
  const q = (S.pickerQ||'').trim().toLowerCase();
  let list = ITEMS.filter(x=>x.st!=='已淘汰' && !isRet(x));
  if(S.pickerCat!=='全部') list = list.filter(x=>x.k===S.pickerCat);
  if(q) list = list.filter(x=>((x.n||'')+' '+(x.b||'')+' '+(x.c||'')+' '+(x.cl||'')+' '+(x.k||'')).toLowerCase().includes(q));
  if(S.pickerSort==='wear') list.sort((a,b)=>(b.w||0)-(a.w||0) || (a.c>b.c?1:-1));
  else if(S.pickerSort==='new') list.sort((a,b)=>(b.dt||'').localeCompare(a.dt||''));
  else list.sort((a,b)=>(a.c>b.c?1:-1));
  return list;
}
function renderPicker(){
  const list = pickerList();
  const selNames = S.pickerSel.map(r=>{const it=itemById(r);return it?`<b data-act="punpick" data-r="${r}">${esc(it.c)}<i>×</i></b>`:'';}).join('');
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${S.pickerBack==='anchor'?'选主角':'选单品'}</span><span class="m">${S.pickerBack==='anchor'?(S.pickerSel.length?'已选 1 件':'选一件'):'已选 '+S.pickerSel.length+' 件'}</span></div>
    <div class="pksearch">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="width:15px;height:15px;color:#A0A0A0"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/></svg>
      <input id="pkQ" placeholder="搜编号、名字、品牌或颜色" value="${esc(S.pickerQ||'')}" autocomplete="off">
    </div>
    <div class="pk-tabs">${CATS.map(c=>`<button class="chip${S.pickerCat===c?' on':''}" data-act="pcat" data-c="${c}"><span>${c}</span></button>`).join('')}</div>
    <div class="pkbar">
      ${[['wear','常穿优先'],['new','最近买'],['no','按编号']].map(([k,t])=>`<button class="s${S.pickerSort===k?' on':''}" data-act="psort" data-s="${k}">${t}</button>`).join('')}
      <span style="margin-left:auto;font-size:11px;color:#A0A0A0;align-self:center">${list.length} 件</span>
    </div>
    ${selNames?`<div class="pksel">${selNames}</div>`:''}
    <div class="pk-grid" id="pkGrid">${list.map(it=>`<div class="pg${S.pickerSel.includes(it.i)?' sel':''}" data-act="ptoggle" data-r="${it.i}">${pic(it,'')}<span class="tick">✓</span><span class="cn">${esc(it.c)}</span></div>`).join('')}</div>
    <div class="sh-actions pkactions"><button class="btn ghost" data-act="cancelpick">返回</button><button class="btn" data-act="pdone">完成${S.pickerSel.length?' · '+S.pickerSel.length:''}</button></div>
    <div style="height:6px"></div></div>`;
  const q = document.getElementById('pkQ');
  if(q) q.addEventListener('input', e=>{
    S.pickerQ = e.target.value;
    const list2 = pickerList();
    const g = document.getElementById('pkGrid');
    if(g) g.innerHTML = list2.map(it=>`<div class="pg${S.pickerSel.includes(it.i)?' sel':''}" data-act="ptoggle" data-r="${it.i}">${pic(it,'')}<span class="tick">✓</span><span class="cn">${esc(it.c)}</span></div>`).join('');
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

function openAnnot(){
  const un = ITEMS.filter(x=>!x.s && !x.f && x.st!=='已淘汰');
  if(!un.length){ openSheet(`<div class="empty">247 件都标完了<br>四象限已经是最新的</div><div class="sh-actions"><button class="btn" data-act="close">好</button></div>`); return; }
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
  const done = ITEMS.length - ITEMS.filter(x=>!x.s&&!x.f&&x.st!=='已淘汰').length;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 6px">
      <span style="font-size:11px;color:#6D6D6D">${esc(it.c)} · 第 ${done+1} / ${ITEMS.length} 件</span>
      <button style="border:0;background:transparent;color:#8A8A8A;font-size:11.5px" data-act="close">退出</button></div>
    <div class="ann-prog"><i style="width:${Math.round(done/ITEMS.length*100)}%"></i></div>
    ${it.img?`<img class="ann-img" src="${it.img}" alt="${esc(it.c)}">`:`<div class="ann-img ph" style="height:38vh;display:flex;align-items:center;justify-content:center;color:#A0A0A0">${esc(it.c)}</div>`}
    <h2 class="ann-name">${esc(it.n)}</h2>
    <span class="sh-brand">${esc(it.b||'—')} · ${money(it.p)} · ${esc(it.dt||'日期未记')}</span>
    <div style="height:16px"></div>
    <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">
      ${['喜欢','不错','一般','后悔'].map(v=>`<button class="opt${it.s===v?' on':''}" data-act="as" data-v="${v}" style="font-size:12px;padding:11px 2px"><span>${v}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">
      ${['A 常穿','B 偶尔','C 很少','D 没穿'].map(v=>`<button class="opt${it.f===v?' on':''}" data-act="af" data-v="${v}" style="font-size:11.5px"><span>${v.replace(' ','')}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">还在穿吗<span style="font-size:10.5px;color:#8A8A8A;font-weight:400">　淘汰的点一下就跳下一件</span></div><div class="ops">
      ${['在穿','已淘汰'].map(v=>`<button class="opt${(it.st||'在穿')===v?' on':''}" data-act="ast" data-v="${v}" style="font-size:12.5px"><span>${v}</span></button>`).join('')}</div></div>
    <button class="vbtn" data-act="voice" data-t="annFe" data-label="说一句感受"><span class="vdot"></span>说一句感受</button>
    <textarea id="annFe" style="min-height:58px;margin-top:8px;font-size:13px" placeholder="喜欢它哪一点？哪里不够好？不写也行">${esc(it.fe||'')}</textarea>
    <div style="height:10px"></div>
    <div class="sh-actions"><button class="btn ghost" data-act="askip" style="font-size:13px;padding:11px">这件跳过</button><button class="btn" data-act="anext" style="font-size:13px;padding:11px">下一件</button></div>
    <div style="height:6px"></div></div>`;
  mask.classList.add('on'); sheet.classList.add('on'); document.body.style.overflow='hidden';
}

/* ===== 50_look.js · 搭配：围绕一件搭一套 ===== */
/* ---------- 搭配 ---------- */
const SCENE_STYLE = {'通勤':['通勤','正式','中性','休闲'],'约会':['法式','文艺','中性'],'居家':['居家','休闲'],'运动':['运动','休闲'],'正式场合':['正式','通勤']};
let LSTY = TAGS.styles.filter(s=>s!=='其他');
const STY_TAGS = {'知性':['通勤','正式'],'千金':['法式','度假'],'休闲':['休闲','运动'],'帅气':['街头','中性'],'复古':['文艺','法式'],'明亮':['度假','文艺'],'清冷':['中性'],'温柔':['法式','文艺']};
function curSeason(){ const m=new Date().getMonth()+1; return (m>=11||m<=2)?'冬':(m>=6&&m<=8?'夏':'春秋'); }
function lookSeasons(){ const s=S.lSg||curSeason(); return s==='春秋'?['春','秋']:[s]; }
function lookTags(){
  const t=[]; (S.lSty||[]).forEach(k=>(STY_TAGS[k]||[]).forEach(x=>{ if(!t.includes(x)) t.push(x); }));
  return t.length?t:['通勤','休闲','法式'];
}
function fitSeason(x){ const w=lookSeasons(); return (x.sg||[]).some(g=>w.includes(g)); }
function isNew(x){ if(!x.dt) return false; const d=new Date(x.dt); return !isNaN(d) && (Date.now()-d.getTime())/86400000<=95; }
const LAYER = [['外套',['外套']],['上装',['T恤','衬衫','针织','吊带']],['下装',['裤装','裙子']],['配件',['包','配饰']]];
const FUNC_RE = /打底|保暖内衣|秋裤|瑜伽裤|安全裤|塑身|衬裙/;
function isFunc(it){ if(!it) return false; return FUNC_RE.test((it.sub||'')+' '+(it.n||'')); }
function pool(){ return ITEMS.filter(x=>x.st!=='已淘汰' && x.img); }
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
function pickOne(cats, tags, exclude, anchor){
  const cands = pool().filter(x=>cats.includes(catOf(x)) && !(exclude&&exclude.has(x.i)) && (!isFunc(x) || (anchor && x.i===anchor.i)));
  if(!cands.length) return null;
  const scored = cands.map(x=>{
    let sc = (x.f==='A 常穿'?3:0) + (x.f==='B 偶尔'?1:0) + (x.s==='喜欢'?2:0) + (x.s==='不错'?1:0);
    if(fitSeason(x)) sc+=4; else sc-=4;
    (x.se||[]).forEach(g=>{ if(tags.includes(g)) sc+=2.2; });
    if(S.lFlags&&S.lFlags.layer){ if(['外套','针织','衬衫','吊带','配饰','围巾','帽子'].includes(catOf(x))) sc+=2.2; }
    if(S.lFlags&&S.lFlags.rare){ sc += ((x.w||0)<=1?6:-4); }
    if(S.lFlags&&S.lFlags.newbuy){ sc += (isNew(x)?7:-3); }
    sc += compat(x, anchor);
    sc += Math.random()*2.4;
    return {x, sc};
  }).sort((a,b)=>b.sc-a.sc);
  return scored[0].x;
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
  const parts = [{label:'主角', i:anchor.i, c:anchor.c, n:anchor.n, k:ak, img:anchor.img}];
  ['外套','上装','下装','配件'].forEach(sl=>{
    if(sl===slot) return;
    if(sl==='下装' && subOf(anchor)==='连衣裙') return;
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
    let x = pickOne(cats, tags, exclude);
    if(label==='配件'){ const shoes=pool().filter(p=>catOf(p)==='鞋' && !(exclude&&exclude.has(p.i))); if(!shoes.length) x = pickOne(cats, tags, exclude); }
    if(x) parts.push({label, ...x, k:catOf(x)});
  });
  return parts;
}
function renderLook(){
  const el = document.getElementById('v-look');
  el.innerHTML = `
    <div class="subnav">${[['look','今日搭配'],['insp','灵感本'],['ootd','OOTD'],['lib','穿搭库'],['decide','买不买']].map(([k,n])=>
      `<button class="sb${(S.lsub||'look')===k?' on':''}" data-act="lsub" data-s="${k}"><span>${n}</span></button>`).join('')}</div>
    <div id="lookBody"></div>`;
  const sub = S.lsub||'look';
  if(sub==='insp') renderInsp();
  else if(sub==='ootd') renderOotd();
  else if(sub==='lib') renderLib();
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
    <div class="seg">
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
        <input id="lkEv" class="inspScIn" placeholder="比如 去迪士尼、想拍照、见客户" value="${esc(S.lEv||'')}">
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
        ${c.ph?`<img src="${c.ph}" alt="">`:`<div class="noimg">这套没留照片</div>`}
        ${(c.ids||[]).length?`<span class="cnt">配 ${c.ids.length} 件</span>`:''}
        <div class="cap"><p>${esc(c.fe||((c.ids||[]).map(r=>{const it=itemById(r);return it?it.c:'';}).filter(Boolean).slice(0,4).join(' · ')||'这套没写感受'))}</p><span class="k">${esc(c.d||'')}${c.sc?' · '+esc(c.sc):''}</span></div>
      </button>`;}).join('')}</div>`
    : `<div class="empty">还没有 OOTD。<br>先照常在日历里记录一天，<br>再在当天卡片上点一下 ☆ ，这套就收进这里。</div>`}`;
}
function openOotdDetail(n){
  const list = ootdList(); const o = list[n]; if(!o) return;
  const c = o.c;
  sheet.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    ${c.ph?`<img class="ish" src="${c.ph}" alt="">`:''}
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

/* ===== 53_insp_tags.js · 灵感标签：季节 / 主风格 / 副风格 ===== */
/* ---------- 灵感标签：季节 / 主风格 / 副风格 ---------- */
const ISG = ['冬','春秋','夏'];
let ISTY = TAGS.styles.slice();
const SEED_TAGS = {};;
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
function renderInsp(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const all = INSP.map((x,i)=>({x,i}));
  const list = all.filter(o=>{
    const x=o.x;
    if(x.ar) return false;
    if(S.iSg!=='全部' && !(x.sg||[]).includes(S.iSg)) return false;
    if(S.iSty!=='全部' && x.sty!==S.iSty && x.sty2!==S.iSty) return false;
    if(S.iLink && !(x.ids||[]).length) return false;
    return true;
  });
  const arch = all.filter(o=>o.x.ar);
  const card = o => {
    const x=o.x;
    const ps = inspPhs(x);
    return `<button class="icard" data-act="inspopen" data-i="${o.i}">
        ${ps.length?`<img src="${ps[0]}" alt="">`:`<div class="noimg">${esc((x.t||'一条灵感').slice(0,16))}</div>`}
        ${ps.length>1?`<span class="cnt n2">${ps.length} 张</span>`:''}
        ${(x.ids||[]).length?`<span class="cnt">配 ${x.ids.length} 件</span>`:''}
        <div class="cap"><p>${esc(x.t||'（只有一套搭配，没写字）')}</p><span class="k">${esc(x.dt||'')}${x.sty?' · '+esc(x.sty):''}${(x.sg||[]).length?' · '+esc((x.sg||[]).join('/')):''}${x.ar?' · '+esc(x.ar):''}</span></div>
      </button>`;
  };
  b.innerHTML = `
    <div class="insp-top"><div><span class="t">灵感本</span><span class="m">${list.length===INSP.length-arch.length?list.length+' 条':list.length+' / '+(INSP.length-arch.length)+' 条'}</span></div>
      <div style="display:flex;gap:8px;align-items:center"><button class="mini" data-act="tagsopen">标签</button><button class="insp-add" data-act="inspadd">＋ 记一条</button></div></div>
    <div class="ifbar">
      <div class="ifrow"><span class="ifl">季节</span>${['全部'].concat(ISG).map(k=>
        `<button class="ichip${S.iSg===k?' on':''}" data-act="ifilter" data-t="sg" data-v="${k}">${k}</button>`).join('')}</div>
      <div class="ifrow"><span class="ifl">风格</span>${['全部'].concat(ISTY).map(k=>
        `<button class="ichip${S.iSty===k?' on':''}" data-act="ifilter" data-t="sty" data-v="${k}">${k}</button>`).join('')}</div>
      <div class="ifrow"><span class="ifl">能搭吗</span>
        <button class="ichip${S.iLink?' on':''}" data-act="ifilter" data-t="link" data-v="${S.iLink?0:1}">只看衣柜能搭的</button></div>
    </div>
    ${list.length ? `<div class="inspgrid">${list.map(card).join('')}</div>`
    : `<div class="empty">${(S.iLink && !INSP.some(x=>(x.ids||[]).length))?'还没有任何灵感关联到衣柜单品。<br>点开一条，把衣柜里对得上的那几件挂上就能筛出来。<br><br>':''}这个组合下暂时没有灵感。<br>换个筛选条件，或者点右上角记一条。</div>`}
    ${arch.length?`<details class="dgroup" style="margin-top:12px"><summary><span>已收起 ${arch.length} 条</span><span class="dd">买过的 / 不感兴趣了</span></summary>
      <div class="inspgrid arch">${arch.map(card).join('')}</div></details>`:''}`;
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
  const live = ITEMS.filter(it=>it.st!=='已淘汰' && !isRet(it));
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
    INSP[S.inspE] = { dt:o.dt, udt:todayStr(), sc:(S.inspSc||'').trim(), t:S.inspText.trim(), ids:S.inspIds.slice(), ph:(S.inspPhs[0]||S.inspPh||''), phs:(S.inspPhs||[]).slice(), sg:(S.inspSg||[]).slice(), sty:S.inspSty||'', sty2:S.inspSty2||'' };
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

/* ===== 60_buy.js · 买不买：待购清单与深度决策 ===== */
/* ---------- 买不买：待购清单 + 深度决策 ---------- */
const LS_WISH='wardrobe_wish_v1', LS_DEC='wardrobe_dec_v1';
let WISH = lsGet(LS_WISH, []);
let DEC  = lsGet(LS_DEC, []);
const LS_WISH_SEED='wardrobe_wish_seed_v1';
const SEED_WISH = [];
const SEED_WISH_V=lsGet(LS_WISH_SEED,'');
if(SEED_WISH_V!=='v2'){
  const add=[];
  if(!SEED_WISH_V) WISH = SEED_WISH.concat(WISH);
  add.forEach(n=>{ if(!WISH.some(w=>w.id===n.id)) WISH.unshift(n); });
  saveWish(); try{ lsSet(LS_WISH_SEED,'v2'); }catch(e){}
}
if(lsGet('wardrobe_wish_patch','')!=='v3'){ const t=WISH.find(w=>w.id==='ws2'); if(t){ t.st='不买'; t.why='¥469，2026-12-17 决定不买：风格不算特别喜欢，柜里能搭的少'; saveWish(); } try{ lsSet('wardrobe_wish_patch','v3'); }catch(e){} }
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
function wishDone(){ return WISH.filter(w=>w.st==='已买'||w.st==='不买'||w.st==='放弃'); }

function renderDecide(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const open = wishLive(), done = wishDone();
  const decs = DEC.slice().sort((x,y)=>(y.dt||'').localeCompare(x.dt||''));
  const row = (w, full)=>{
    const i = WISH.indexOf(w);
    const sub = [w.cat, w.cl, full?w.mt:''].filter(Boolean).join(' · ') || '—';
    const tail = full && w.price ? ' · ¥'+esc(String(w.price)) : '';
    const from = (full && wishInspList(w).length)
      ? `<span class="wfrom">灵感 ${wishInspList(w).length} 条：${esc(String(wishInspList(w)[0].t||'').slice(0,14))}</span>` : '';
    return `<div class="wrow" data-act="wishopen" data-i="${i}">
      <div class="wlead">${wishCover(w)?`<img src="${wishCover(w)}" alt="">`:`<span class="wph">${esc((w.cat||'待').slice(0,1))}</span>`}</div>
      <div class="wtx"><b>${esc(w.nm||'未命名')}</b><span>${esc(sub)}${tail}</span>${from}</div>
      <span class="wst${w.st==='决策中'?' mid':''}">${esc(w.st||'想买')}</span>
    </div>`;
  };
  b.innerHTML = `
    <div class="insp-top"><div><span class="t">待购清单</span><span class="m">${open.length} 件想买</span></div></div>
    ${open.length?`<div class="wlist">${open.map(w=>row(w,true)).join('')}</div>`
      :`<div class="empty">还没有想买的。<br>在灵感里看到「就差这一件」，<br>点灵感详情里的「这套还缺一件」加进来。</div>`}
    ${done.length?`<details class="dgroup"><summary><span>已了结 ${done.length} 件</span><span class="dd">点开看是哪几件</span></summary>
      <div class="wlist">${done.map(w=>row(w,false)).join('')}</div></details>`:''}
    ${decs.length?`<div class="sec-title" style="margin-top:20px"><span class="t">已决策</span><span class="m">${decs.length} 条 · 全部保留</span></div>
    <div class="dlist">${decs.map((d,i)=>`
      <div class="drow2" data-act="decopen" data-i="${i}">
        <div class="dtx2"><b>${esc(d.nm||'未命名')}</b><span>${esc(d.dt||'')}${d.cost?' · 单次 ¥'+d.cost:''}${d.sets!=null?' · 能搭 '+d.sets+' 套':''}</span>${d.note?`<span class="dnote-in">${esc(d.note)}</span>`:''}</div>
        <span class="vb ${esc(d.tone||'mid')}">${esc(d.concl||'—')}</span>
      </div>`).join('')}</div>`:''}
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
function lookWhy(lk){
  const cols=[...new Set(lk.map(p=>String(p.cl||'').trim()).filter(Boolean))];
  const neut=cols.filter(isNeut), acc=cols.filter(c=>!isNeut(c));
  const mats=[...new Set(lk.map(matOf).filter(Boolean))];
  const coat=lk.some(p=>p.label==='外套');
  const a = acc.length
    ? `主线是${neut.length?neut.join('、'):'中性色'}，${acc.join('、')}做那一点跳色`
    : '整体同一色系，靠深浅和材质分层';
  const b = mats.length>1? `材质上 ${mats.slice(0,3).join('／')} 有反差，不会糊成一片` : (mats[0]?`全身以${mats[0]}为主，胜在干净`:'');
  const c = coat? '有外套压着，5–12℃ 能穿' : '没有外套，适合室内或 15℃ 以上';
  return [a,b,c].filter(Boolean).join('；')+'。';
}
function partWhy(p,lk){
  const bits=[];
  if(p.i===S.anchor) bits.push('这套从它出发');
  const role={外套:'管温度、压轮廓',上装:'定上半身气质',下装:'定腿长',配件:'收尾'}[p.label];
  if(role) bits.push(role);
  const neutN=lk.filter(q=>isNeut(q.cl)).length;
  if(isNeut(p.cl)){ if(neutN<3) bits.push('中性色托底'); }
  else if(p.cl) bits.push(p.cl+'色当亮点');
  if(isNew(p)) bits.push('刚入的新件');
  else if(wearCnt(p)<=1) bits.push('平时穿得少，正好用起来');
  else bits.push('常穿的，不会出错');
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
      <div class="lt"><b>方案 ${['一','二','三'][i]}</b><em>${lk.length} 件 · ${esc((S.lSty||[]).slice(0,2).join('＋')||'基础')} · ${esc(S.lSg||curSeason())}</em></div>
      <div class="lookrow">${lk.map(p=>`<div class="lk" data-act="item" data-r="${p.i}">${pic(p,'')}${p.s==='喜欢'?FAVICON:''}<span class="c"${p.i===S.anchor?' style="color:#8A8A8A;font-weight:600"':''}>${esc(p.c)}${p.i===S.anchor?' 主角':''}</span></div>`).join('')}</div>
      <p class="lwhy">${esc(lookWhy(lk))}</p>
      ${S.lookMode==='item'?`<div class="lookacts"><button class="mini ghost libsave" data-act="savelook" data-n="${i}">存进穿搭库</button><button class="mini ghost" data-act="lookplanday" data-n="${i}">排进这周</button></div>`:''}
      <div class="lpl">${lk.map(p=>`<div class="lprow"><b>${esc(p.label)}</b><span>${esc(p.c)} · ${esc((p.n||'').slice(0,12))}</span><em>${esc(partWhy(p,lk))}</em></div>`).join('')}</div>
    </div>`).join('');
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
function sgHit(x){ const w=seSel(); return !w.length || sgArr(x).some(g=>w.includes(g)); }
function tagList(){
  const ss=S.fselS, ff=S.fselF;
  return ITEMS.filter(x=>x.st!=='已淘汰' && (!ss||x.s===ss) && (!ff||x.f===ff) && sgHit(x))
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
  LSTY = TAGS.styles.filter(x=>x!=='其他');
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
  const noSg = live.filter(x=>!sgArr(x).length).length;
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
function renderFilter(){
  let m=document.getElementById('filterMask');
  if(!m){ m=document.createElement('div'); m.id='filterMask'; m.className='smask'; document.body.appendChild(m); }
  const cur=S.wsg||'全部';
  const cnt=k=>ITEMS.filter(x=>!isRet(x) && (S.cat==='全部'||S.cat===RETIRED||catOf(x)===S.cat) && sgMatch(x,k)).length;
  m.innerHTML=`<div class="smod">
    <h4>筛选</h4>
    <div class="sg">季节</div>
    ${SG_OPTS.map(([k,t])=>`<div class="srow${cur===k?' on':''}" data-act="wsgset" data-k="${k}"><span>${t}</span><span style="margin-left:auto;font-size:10.5px;color:#A8A8A8">${cnt(k)}</span><span class="rd" style="margin-left:10px"></span></div>`).join('')}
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
const SCOL=['#1A1A1A','#5A5A5A','#8A8A8A','#B0B0B0','#CCCCCC','#E2E2E2'];
function structOf(y,season){
  const rowsDef=[['外套',it=>catOf(it)==='外套'],['上装',it=>['T恤','衬衫','针织','吊带'].includes(catOf(it))],
    ['下装',it=>['裤装','裙子'].includes(catOf(it))],['鞋',it=>catOf(it)==='鞋'],['配饰包',it=>['包','配饰'].includes(catOf(it))]];
  const live=ITEMS.filter(x=>!isRet(x) && (S.incShoes||catOf(x)!=='鞋') && (y==='ALL'||(x.dt||'').slice(0,4)===y) && sgArr(x).includes(season));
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
  const ANNL = ITEMS.filter(x=>x.s||x.f).length;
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
        const scope = ITEMS.filter(x=>x.st!=='已淘汰' && sgHit(x) && (mxy==='ALL'||(x.dt||'').slice(0,4)===mxy));
        const list  = ITEMS.filter(x=>x.st!=='已淘汰' && (!S.fselS||x.s===S.fselS) && (!S.fselF||x.f===S.fselF) && sgHit(x) && (mxy==='ALL'||(x.dt||'').slice(0,4)===mxy)).sort((a,b)=>(b.w||0)-(a.w||0)||(b.p||0)-(a.p||0));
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
        const noseason = seSel().length ? ITEMS.filter(x=>x.st!=='已淘汰' && !sgArr(x).length).length : 0;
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
      <div class="pend" style="margin-top:10px"><div class="ph-row"><div><b>${ANNL<ITEMS.length?'还有 '+(ITEMS.length-ANNL)+' 件没标注':'全部标完了'}</b><span style="display:block;font-size:10.5px;color:#8A8A8A;margin-top:4px">一件两下</span></div>
      <button class="mini" data-act="annot">开始标注</button></div></div>`;
}

/* ===== 81_report.js · 分析报告 ===== */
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
  const season = S.stSeason || '冬';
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
      ${SP.flow.length?SP.flow.map(f=>`<div class="frow"><span class="fn">${f.g}</span><div class="ft"><i style="width:${Math.round(f.p/flowMax*100)}%"></i></div><span class="fv">¥${f.p.toLocaleString('zh-CN')}</span><span class="fc">${f.n} 件</span></div>`).join(''):'<div class="hint" style="margin:0">这个年份没有记录。</div>'}
    </div>

    <div class="sec-title"><span class="t">衣柜结构</span><span class="m">${ypHTML('st')}</span></div>
    <div class="sstabs">${['冬','春','夏','秋'].map(x=>`<button class="sstab${season===x?' on':''}" data-act="stseason" data-s="${x}">${x}</button>`).join('')}</div>
    <div style="background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px">
      <div class="sstotal"><b>${season}</b><span>${ST.tot} 件可穿</span></div>
      ${ST.rows.map(r=>{
        const mxv = Math.max(1, ...ST.rows.map(z=>z.n));
        if(!r.n) return `<div class="ssr z"><span class="n">${r.rn}</span><div class="bar"></div><span class="v">0</span></div>`;
        return `<div class="ssr"><span class="n" data-act="stpick" data-r="${r.rn}" data-s="">${r.rn}</span><div class="bar">${r.segs.map((sg,k)=>`<i data-act="stpick" data-r="${r.rn}" data-s="${esc(sg[0])}" style="width:${(sg[1]/mxv*100).toFixed(2)}%;background:${SCOL[k%6]}"></i>`).join('')}</div><span class="v" data-act="stpick" data-r="${r.rn}" data-s="">${r.n}</span></div>`
          + (r.segs.length>1?`<div class="sleg">${r.segs.map((sg,k)=>`<span><i style="background:${SCOL[k%6]}"></i>${sg[0]} ${sg[1]}</span>`).join('')}</div>`:'');
      }).join('')}
      ${stList.length?`<div class="mheads" style="margin-top:14px"><b>${stTitle}</b><span>${stList.length} 件 · ¥${Math.round(stList.reduce((t,x)=>t+(Number(x.p)||0),0)).toLocaleString('zh-CN')}</span></div>
      <div class="slist" id="stList">${stList.map(x=>`<div class="t5" data-act="item" data-r="${x.i}">${pic(x,'')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc(x.f||'未标')} · ${money(x.p)}</span></div><span class="n">${x.w?x.w+' 次':'—'}</span></div>`).join('')}</div>
      <div class="hint" style="margin:6px 2px 0">滚动看全部，点一件进详情</div>`:''}
      <p class="ssins">${ST.tot===0 ? '这个季节没有可穿的单品。'
        : ST.tot<25 ? `这年${season}只进了 ${ST.tot} 件：${ST.rows.filter(r=>r.n).map(r=>r.rn+' '+r.n).join('、')}。样本不多，看比例意义有限。`
        : (season==='冬'&&ST.pants) ? `上装 ${ST.up} 件，裤装只有 ${ST.pants} 条——冬天想穿裤子你只有 ${ST.pants} 个选择，其余靠 ${ST.skirts} 条裙子配打底裤。`
        : `上装 ${ST.up} 件对下装 ${ST.down} 件，比例正常。`}</p>
    </div>
    <div class="hint" style="margin:8px 2px 0">${sty==='ALL'?'全部年份看整个衣柜':'选年份看的是这一年买进、现在还在库的东西'}${S.incShoes?' · 含鞋':' · 不含鞋'}</div>

    <div class="sec-title"><span class="t">喜好分析</span><span class="m">${ypHTML('mx')}</span></div>
    ${quadHTML()}
    <div class="hint" style="margin:10px 2px 0">${(S.mxYear&&S.mxYear!=='ALL')?S.mxYear+' 年买入':'全部年份'} · 已淘汰不计</div>

    <div class="sec-title"><span class="t">生成报告</span><span class="m">一次性</span></div>
    <div class="rptcard">
      <p>这三块是看板：你自己切年份、自己点格子。报告不一样，是一次生成一份完整文档，可以存下来对比。</p>
      <div class="rptlist">
        <span>各年份花费与满意率</span>
        <span>品类成功率 · 价格带成功率</span>
        <span>颜色与花色规律</span>
        <span>材质结构</span>
        <span>回本分析（估算 · 口径未定）</span>
        <span>淘汰记录</span>
      </div>
      <button class="rptbtn" data-act="rpt">生成报告</button>
    </div>

    <div class="sec-title"><span class="t">设置</span><span class="m">全局生效</span></div>
    <div class="setrow" data-act="tagsopen"><div><b>标签管理</b><span>品类 · 风格 · 场景，改一次全 App 跟着变</span></div><i>›</i></div>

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
    <div class="note">数据来自飞书多维表格「衣橱账本」，共 ${ITEMS.length} 条。页面是本地副本：浏览和标注即时生效，要落到表里得把记录同步回去。</div>
    <div style="height:8px"></div>`;
  const ypm=document.getElementById('yp_sp');
}

/* ===== 90_export.js · 保存与导出 ===== */
/* ---------- 保存与导出 ---------- */
function saveCheck(){
  if(!S.picked.length && !S.feel){ alert('先选几件，或者写一句'); return; }
  LOCAL_CK.unshift({d:S.recDate||todayStr(), sc:S.scene, fe:S.feel, ids:S.picked.slice(), ph:S.recPh||''});
  lsSet(LS_CK, LOCAL_CK);
  S.ym = {y:Number((S.recDate||todayStr()).slice(0,4)), m:Number((S.recDate||todayStr()).slice(5,7))};
  S.sel = S.recDate||todayStr();
  S.picked = []; S.feel = ''; S.recPh = '';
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
function backupText(light){
  const strip = v => light ? JSON.parse(JSON.stringify(v, (k,val)=> (typeof val==='string' && val.slice(0,5)==='data:') ? '' : val)) : v;
  return JSON.stringify({v:5, at:todayStr(), light:!!light,
    annot:ANNOT, checks:LOCAL_CK, items:NEW_ITEMS, meta:META, rev:REV, looks:LOOKS, plan:PLAN,
    cat:CATOVR, sg:SGOVR, seo:SEO, tags:TAGS, sdef:SUBDEF, sord:SUBORD, second:SECOND,
    del:DEL, ootd:STARS,
    insp:strip(lsGet(LS_INSP, [])), inspOv:lsGet(LS_INSP_OV, {}),
    wish:strip(WISH), dec:strip(DEC)});
}
function bkDump(mode){
  const light = mode==='light';
  const txt = backupText(light);
  const kb = (txt.length/1024).toFixed(1);
  openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">备份文本</span><span class="m">${light?'轻量':'完整'} · ${kb} KB</span></div>
    <div class="hint" style="margin-bottom:8px">${light?'只带文字，不带图片本体。灵感里的图恢复后会空着。':'带图片本体，文件较大，复制时多等一会儿。'} 两份都包含衣橱、点评、灵感本、待购清单、买不买决策、排期、穿搭方案、打卡。</div>
    <textarea id="bkBox" style="min-height:220px;font-size:10px;line-height:1.4">${esc(txt)}</textarea>
    <div class="sh-actions"><button class="btn ghost" data-act="close">关闭</button><button class="btn" data-act="bkcopy">复制</button></div>
    <div class="sh-actions" style="margin-top:8px"><button class="btn ghost" data-act="bkdump" data-v="${light?'full':'light'}">换成${light?'完整（含图）':'轻量（不含图）'}备份</button></div>
    <div style="height:6px"></div>`);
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
    if(o.checks) lsSet(LS_CK, o.checks);
    if(o.items) lsSet(LS_NEW, o.items);
    if(o.meta) lsSet(LS_META, o.meta);
    if(o.rev) lsSet(LS_REV, o.rev);
    if(o.looks) lsSet(LS_LOOKS, o.looks);
    if(o.plan) lsSet(LS_PLAN, o.plan);
    if(o.cat) lsSet(LS_CAT, o.cat);
    if(o.sg) lsSet(LS_SG, o.sg);
    if(o.seo) lsSet(LS_SE, o.seo);
    if(o.tags) lsSet(LS_TAGS, o.tags);
    if(o.sdef) lsSet(LS_SUBDEF, o.sdef);
    if(o.sord) lsSet(LS_SUBORD, o.sord);
    if(o.second) lsSet(LS_SECOND, o.second);
    if(o.del) lsSet(LS_DEL, o.del);
    if(o.ootd) lsSet(LS_OOTD, o.ootd);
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
  else if(a==='sset'){
    if(el.dataset.g==='view') S.sortView = el.dataset.v; else S.sort = el.dataset.v;
    const mm=document.getElementById('sortMask'); if(mm) mm.classList.remove('on');
    if(S.tab==='wardrobe') renderWGrid();
  }
  else if(a==='stseason'){ S.stSeason = el.dataset.s; S.stPick=null; renderMe(); }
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
  else if(a==='pcat'){ S.pickerCat = el.dataset.c; renderPicker(); }
  else if(a==='psort'){ S.pickerSort = el.dataset.s; renderPicker(); }
  else if(a==='punpick'){ S.pickerSel = S.pickerSel.filter(x=>x!==el.dataset.r); renderPicker(); }
  else if(a==='ptoggle'){
    const r = el.dataset.r;
    if(S.pickerBack==='anchor'){ S.pickerSel = S.pickerSel[0]===r?[]:[r]; renderPicker(); return; }
    if(S.pickerBack==='swap'){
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
  else if(a==='cancelpick'){ if(S.pickerBack==='insp') renderInspSheet(); else if(S.pickerBack==='inspd'){ openInspDetail(S.pickerInspI); } else if(S.pickerBack==='anchor'){ closeSheet(); renderToday(); } else if(S.pickerBack==='plan'||S.pickerBack==='swap'){ renderPlan(); } else renderRecord(); }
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
  else if(a==='libplan2'){ const li=+el.dataset.i, d=el.dataset.d, l=LOOKS[li]; if(!l) return; PLAN[d]={ids:(l.ids||[]).slice(), sty:l.sty||'', note:'', t:Date.now()}; savePlanAll(); closeSheet(); openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">已排进 '+d.slice(5)+'</span></div><p class="hint">那天在日历里能看到这套。</p><button class="btn ghost" data-act="close">好</button>'); }
  else if(a==='libdel'){ const li=+el.dataset.i; LOOKS.splice(li,1); saveLooks(); renderLib(); }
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
    if(it.s && it.f){ S.annIdx++; }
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
  else if(a==='setst'){
    const it = itemById(el.dataset.r);
    it.st = el.dataset.v; ANNOT[it.i] = ANNOT[it.i] || {}; ANNOT[it.i].st = it.st; saveAnnot();
    openItem(it.i,'st');
  }
  else if(a==='askip'){ annFeSave(); S.annIdx++; renderAnnot(); }
  else if(a==='anext'){ annFeSave(); S.annIdx++; renderAnnot(); }
  else if(a==='lsub'){ S.lsub = el.dataset.s; renderLook(); }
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
  else if(a==='ifilter'){
    const t=el.dataset.t, v=el.dataset.v;
    if(t==='sg') S.iSg=v; else if(t==='sty') S.iSty=v; else S.iLink = (v==='1');
    renderInsp();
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
  else if(a==='wishfrominsp'){ openWishAdd(+el.dataset.i); }
  else if(a==='wishopen'){ openWish(+el.dataset.i); }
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
function renderLib(){
  const b = document.getElementById('lookBody'); if(!b) return;
  const list = LOOKS.slice().reverse();
  b.innerHTML = `
    <div class="insp-top"><div><span class="t">穿搭库</span><span class="m">${list.length} 套</span></div></div>
    <p class="libintro">搭好还没穿的方案都在这里。要看成片和心得，去 OOTD。</p>
    ${list.length ? list.map((l,i)=>{
      const its = (l.ids||[]).map(r=>itemById(r)).filter(Boolean);
      return `<div class="libcard">
        <div class="librow">${its.map(x=>`<div class="lk" data-act="item" data-r="${x.i}">${x.img?`<img src="${x.img}" alt="">`:`<div class="ph"></div>`}<span>${esc(x.c)}</span></div>`).join('')}</div>
        <div class="libmeta"><b>${esc(l.t||'这套')}</b><span>${its.length} 件${l.sty?' · '+esc(l.sty):''}${l.src?' · '+esc(l.src):''}</span></div>
        <div class="libacts">
          <button class="mini" data-act="libplan" data-i="${LOOKS.length-1-i}">排进某天</button>
          <button class="mini ghost" data-act="libdel" data-i="${LOOKS.length-1-i}">删掉</button>
        </div>
      </div>`;
    }).join('') : `<div class="empty">还没有存下来的方案。<br>在单品详情页点「围绕它搭一套」，<br>搭好之后可以存进这里。</div>`}`;
}
function openLibPlan(li){
  const ds = planDates(7);
  const l = LOOKS[li]; if(!l) return;
  openSheet('<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">'+(l.ids||[]).length+' 件</span></div>'
    +'<div class="chips wrap">'+ds.map(d=>'<button class="chip" data-act="libplan2" data-d="'+d+'" data-i="'+li+'"><span>'+d.slice(5)+' 周'+wdOf(d)+'</span></button>').join('')+'</div>'
    +'<p class="hint">排进去之后，在日历那天能看到这套；到那天点「就穿这套」就能打卡。</p>'
    +'<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>');
}
</script>
</body>
</html>
/* ---------- 版本探测：从桌面快捷方式打开时自动跟上新版 ----------
   构建时 <meta name="app-ver"> 写的是这个文件的版本。
   启动后偷偷取一次线上 HTML 的头部（只读到 8KB 就掐断），
   版本对不上就带随机参数重进一次，绕过浏览器/CDN 的旧缓存。
   同一会话只跳一次，不会循环；正在使用的页面不会被它打断。 */
(function () {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  var meta = document.querySelector('meta[name="app-ver"]');
  if (!meta || !meta.content) return;
  var CUR = meta.content;

  function probe(url) {
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) {}
    var opt = { cache: 'no-store' };
    if (ctrl) opt.signal = ctrl.signal;
    return fetch(url, opt).then(function (r) {
      if (!r.ok || !r.body || !r.body.getReader) return r.text();
      var rd = r.body.getReader(), got = '', dec = new TextDecoder();
      function step() {
        return rd.read().then(function (x) {
          if (x.done) return got;
          got += dec.decode(x.value, { stream: true });
          if (got.length > 8192) { try { ctrl.abort(); } catch (e) {} return got; }
          return step();
        });
      }
      return step();
    }).catch(function () { return ''; });
  }

  function jumpTo(v) {
    try { sessionStorage.setItem('ver_jumped', v); } catch (e) {}
    var sep = location.search ? '&' : '?';
    location.replace(location.pathname + location.search + sep + '_r=' + Date.now() + location.hash);
  }

  setTimeout(function () {
    try { if (sessionStorage.getItem('ver_jumped') === CUR) return; } catch (e) {}
    probe(location.pathname + '?_p=' + Date.now()).then(function (t) {
      if (!t) return;
      var m = t.match(/name="app-ver" content="([^"]+)"/);
      if (!m || !m[1] || m[1] === CUR) return;
      jumpTo(m[1]);
    });
  }, 1500);
})();
