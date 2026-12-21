const byId = id => document.getElementById(id);
const form = byId('auth'), submit = form.querySelector('[type=submit]');
let registering = false;

async function request(path, body, method='POST') {
  const res = await fetch('/api/'+path, body ? {
    method, headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  } : {cache:'no-store'});
  if(!res.ok) throw res.status;
  return res.status===204 ? null : res.json();
}

function passwordRules(){
  byId('password').minLength=registering?8:1;
  byId('password').placeholder=registering?'至少 8 位':'输入密码';
}
passwordRules();
byId('switchMode').onclick = () => {
  registering = !registering;
  passwordRules();
  submit.textContent = registering ? '注册并登录' : '登录';
  byId('password').autocomplete = registering ? 'new-password' : 'current-password';
  byId('switchMode').textContent = registering ? '已有账号？登录' : '还没有账号？注册';
  byId('feedback').textContent = '';
};

form.onsubmit = async event => {
  event.preventDefault();
  submit.disabled = true;
  byId('switchMode').disabled = true;
  const credentials = {username:byId('username').value,password:byId('password').value};
  try {
    if(registering) await request('auth/register',credentials);
    await request('auth/login',credentials);
    form.reset();
    location.reload();
  } catch(code) {
    byId('feedback').textContent = ({401:'用户名或密码不正确',409:'用户名已被使用',422:'请检查用户名和密码格式',429:'请求过多，请稍后重试'})[code] || '连接失败，请稍后重试';
    submit.disabled = byId('switchMode').disabled = false;
  }
};

function connect({uid,username,revision,state}) {
  let dirty=false, saving=null, conflict=false, timer, ready=false;
  const sync=byId('sync');
  const upload=uploader(uid);
  let previous,behind=false;
  byId('who').textContent=username;
  function message(text,problem=false){
    sync.textContent=text;
    sync.classList.toggle('problem',problem);
  }
  function change(){
    if(!ready) return;
    dirty=true;
    if(conflict) return;
    message('同步中…');
    clearTimeout(timer);
    timer=setTimeout(flush,180);
  }
  const storage={
    getItem:key=>state[key]??null,
    setItem(key,value){
      if(state[key]!==value){ state[key]=value; change(); }
    },
    removeItem(key){ delete state[key]; change(); }
  };
  async function save(){
    while(dirty && !conflict){
      if(behind){conflict=true;message('版本冲突 · 查看',true);return false;}
      dirty=false;
      try{
        const next=pack(state);
        const patch=differences(previous,next);
        if(patch){
          // Copy only changed records; the live UI may still hold data URLs.
          const payload=await upload(structuredClone(patch));
          const result=await request('wardrobe/sync',{uid,revision,...payload},'PATCH');
          if(result.behind) behind=true;
          revision=result.revision;
        }
        previous=next;
        message(behind?'有更新 · 刷新':'已同步',behind);
      }catch(code){
        dirty=true;
        conflict=code===409;
        message(({401:'登录已过期',409:'版本冲突 · 查看',413:'超过容量上限',422:'图片或数据无效'})[code]||'未同步 · 重试',true);
        return false;
      }
    }
    return !dirty;
  }
  function flush(){
    if(!saving) saving=save().finally(()=>{saving=null;});
    return saving;
  }
  async function refresh(){
    if(await flush()) location.reload();
  }
  sync.onclick=async()=>{
    if(conflict){
      if(confirm('账号或云端内容已变化，本页修改未上传。确定放弃本页修改并加载最新版本？')){
        dirty=false;location.reload();
      }
    }else if(dirty) await flush();
    else await refresh();
  };
  byId('logout').onclick=async()=>{
    if(!await flush() && !confirm('仍有未同步的修改，退出将丢弃这些修改。继续？')) return;
    try{ await request('auth/logout',{}); forgetCache(); dirty=false;location.reload(); }
    catch{alert('退出失败，请检查连接');}
  };
  window.addEventListener('beforeunload',e=>{
    if(dirty||saving){e.preventDefault();e.returnValue='';}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  window.addEventListener('online',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden && dirty) flush();});
  async function check(){
    if(document.hidden||dirty||saving) return;
    try{
      const current=await request('wardrobe/sync?version_only=true');
      if(dirty||saving) return;
      if(current.uid!==uid) return location.reload();
      if(current.revision>revision) message('有更新 · 刷新',true);
    }catch(code){if(code===401&&!dirty&&!saving) location.reload();}
  }
  setInterval(check,15000);
  window.addEventListener('focus',check);
  byId('gate').hidden=true;
  document.body.classList.remove('locked');
  launch(storage,refresh);
  previous=pack(state);
  ready=true;
  message('已同步');
}

function desktopPreview(){
  document.body.className='studio';
  const device=document.createElement('div');
  device.className='device';
  device.innerHTML=`<i></i><i></i><i></i><div class="glass">
    <div class="phone-status" aria-hidden="true"><time></time><span class="island"></span>
      <svg width="76" height="16" viewBox="0 0 76 16" fill="currentColor">
      <path d="M0 14V9h3v5zm5 0V7h3v7zm5 0V4h3v10zm5 0V2h3v12z"/>
      <path d="M24 5Q32 -2 40 5M27 8Q32 3 37 8M30 11Q32 9 34 11" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="32" cy="13" r="1.3"/>
      <rect x="48" y="2" width="24" height="12" rx="3.5" fill="none" stroke="#666"/><rect x="50" y="4" width="19" height="8" rx="2"/><path d="M74 6q3 2 0 4z"/></svg>
    </div>
    <iframe title="iPhone 17 衣橱预览" src="/"></iframe>
    <div class="home-line"></div></div>`;
  document.body.replaceChildren(...document.body.querySelectorAll('style'),device);
  const fit=()=>{device.style.transform='translate(-50%,-50%) scale('+Math.min(1,(innerHeight-36)/902,(innerWidth-40)/430)+')';};
  const clock=()=>{device.querySelector('time').textContent=new Date().toTimeString().slice(0,5);};
  fit();clock();setInterval(clock,10000);window.addEventListener('resize',fit);
}

if(window===window.top && matchMedia('(min-width: 700px) and (pointer: fine)').matches){
  desktopPreview();
}else loadCloud().then(connect).catch(code=>{
  forgetCache();
  if(code!==401) byId('feedback').textContent='衣橱加载失败，请刷新重试';
  submit.disabled=false;
});
