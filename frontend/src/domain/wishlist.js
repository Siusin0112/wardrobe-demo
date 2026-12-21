import { sheetContent } from './sheets.js'
import * as screen from '../screen'
import { sheet, mask, closeSheet } from './sheets.js'
import { REV, revKey, REV_TAGS, wearCnt } from './details.js'
import { fitSeason, renderLook, isNew, curSeason } from './outfits.js'
import { INSP } from './inspiration.js'
import { lsGet, lsSet, esc, S, ITEMS, normCat, catOf, CATS, todayStr, pic } from './inventory.js'
export let WISH
export let DEC
export let SEED_WISH
export let SEED_WISH_V

export const LS_WISH = 'wardrobe_wish_v1'

export const LS_DEC = 'wardrobe_dec_v1'

export const LS_WISH_SEED = 'wardrobe_wish_seed_v1'

export function saveWish() {
  try {
    lsSet(LS_WISH, WISH)
  } catch (e) {
    alert('本地存满了')
  }
}

export function saveDEC() {
  try {
    lsSet(LS_DEC, DEC)
  } catch (e) {}
}

export function wishPics(w) {
  return wishInspList(w)
    .map((l) => l && l.ph)
    .filter((u) => u && String(u).trim() && !/^(undefined|null)$/.test(String(u).trim()))
}

export function wishCover(w) {
  const own = w && w.ph && String(w.ph).trim() && !/^(undefined|null)$/.test(String(w.ph).trim())
  if (own) return w.ph
  const ps = wishPics(w)
  return ps.length ? ps[0] : ''
}

export function wishExtra(w) {
  const c = wishCover(w),
    ps = wishPics(w)
  const rest = ps.filter((u) => u !== c)
  return rest.length ? rest[0] : ''
}

export function wishInspList(w) {
  const a = w && w.inss ? w.inss.slice() : []
  if (!a.length && w && w.inspPh && w.inspT) a.push({ t: w.inspT, ph: w.inspPh })
  return a
}

export function wishLinkInsp(w, it) {
  w.inss = wishInspList(w)
  if (it.ph && w.inss.some((l) => l.ph === it.ph)) return false
  w.inss.push({ t: it.t || '', ph: it.ph || '' })
  w.inspT = w.inspT || it.t || ''
  w.inspPh = w.inspPh || it.ph || ''
  saveWish()
  return true
}

export function wishLive() {
  return WISH.filter((w) => !(w.st === '已买' || w.st === '不买' || w.st === '放弃'))
}

export function wishDone() {
  return WISH.filter((w) => w.st === '已买' || w.st === '不买' || w.st === '放弃')
}

export function renderDecide() {
  screen.showLook('decide')
}
export function openWishAdd(inspI) {
  S.wNew = true
  S.wCat = ''
  S.wCl = ''
  S.wMt = ''
  S.wNm = ''
  S.wPrice = ''
  S.wUrl = ''
  S.wTimes = ''
  S.wWhy = ''
  S.wNote = ''
  S.wInsp = inspI != null && INSP[inspI] ? { t: INSP[inspI].t, ph: INSP[inspI].ph } : null
  renderWishSheet(true)
}

export function openWish(i) {
  const w = WISH[i]
  if (!w) return
  S.wNew = false
  S.wIdx = i
  S.wNm = w.nm || ''
  S.wCat = w.cat || ''
  S.wCl = w.cl || ''
  S.wMt = w.mt || ''
  S.wPrice = w.price || ''
  S.wUrl = w.url || ''
  S.wTimes = w.times || ''
  S.wWhy = w.why || ''
  S.wNote = w.note || ''
  S.wInsp = w.inspT || w.inspPh ? { t: w.inspT, ph: w.inspPh } : null
  renderWishSheet(false)
}

export function wishCalc(w) {
  const live = ITEMS.filter((x) => x.st !== '已淘汰')
  const topCats = ['T恤', '衬衫', '针织', '吊带'],
    botCats = ['裤装', '裙子']
  const cnt = (cs) => live.filter((x) => fitSeason(x) && cs.includes(x.k)).length
  const cat = w.cat || ''
  let sets = null
  if (cat === '外套') sets = Math.min(cnt(topCats), cnt(botCats))
  else if (topCats.includes(cat)) sets = Math.min(cnt(botCats) + 1, cnt(['外套']) + 1)
  else if (botCats.includes(cat)) sets = Math.min(cnt(topCats), cnt(['外套']) + 1)
  const sameCat = live.filter((x) => normCat(x.k) === cat).length
  const sameCl = w.cl ? live.filter((x) => String(x.cl || '').includes(w.cl)).length : 0
  const nums = live
    .filter((x) => normCat(x.k) === cat && typeof x.w === 'number' && x.w > 0 && x.w < 300)
    .map((x) => x.w)
    .sort((a, b) => a - b)
  const est = nums.length ? nums[Math.floor(nums.length / 2)] : 6
  if (sets != null && sets > 8) sets = 8
  return { sets, sameCat, sameCl, est: Math.max(1, Math.min(60, Math.round(est))) }
}

export function wishSuggest(m, cost) {
  let sug = cost == null ? '再想想' : cost <= 3 ? '买' : cost <= 10 ? '再想想' : '不买'
  if (m.sameCat >= 3 && sug !== '不买') sug = '已有替代'
  if (m.sets != null && m.sets < 2 && sug === '买') sug = '再想想'
  return sug
}
/* 翻历史点评：同品类踩过什么坑 */
export function wishRevWarnHtml(catRaw) {
  const c0 = String(catRaw || '').trim()
  if (!c0) return ''
  const cat = /裙/.test(c0) ? '裙子' : normCat(c0)
  const hits = []
  ITEMS.forEach((it) => {
    if (catOf(it) !== cat) return
    const r = REV[revKey(it)]
    if (!r || !Array.isArray(r.tags) || !r.tags.length) return
    const bad = r.tags.filter((t) => REV_TAGS.indexOf(t) >= 0)
    if (bad.length) hits.push({ c: it.c, tags: bad })
  })
  if (!hits.length) return ''
  const cnt = {}
  hits.forEach((h) =>
    h.tags.forEach((t) => {
      cnt[t] = (cnt[t] || 0) + 1
    }),
  )
  const top = Object.keys(cnt)
    .sort((a, b) => cnt[b] - cnt[a])
    .slice(0, 2)
  const cs = hits
    .slice(0, 3)
    .map((h) => esc(h.c))
    .join('、')
  return `<p class="revwarn"><b>你在「${esc(cat)}」上踩过坑</b>${hits.length} 件留过差评${cs ? `（${cs}${hits.length > 3 ? ' 等' : ''}）` : ''}，主要是${top.map((t) => '「' + t + '」').join('')}。<br>这件先想清楚：同一个问题会不会再犯一次。</p>`
}

export function wishResHtml() {
  const m = wishCalc({ cat: S.wCat, cl: S.wCl })
  const price = Number(S.wPrice || 0)
  const times = Number(S.wTimes || 0) || (price ? m.est : 0)
  const cost = price && times ? Math.round((price / times) * 10) / 10 : null
  const sug = wishSuggest(m, cost)
  return (
    (price
      ? `<div class="verdict ${cost && cost <= 3 ? 'good' : cost && cost <= 10 ? 'mid' : 'bad'}"><span class="v">${esc(S.wConcl || sug || '再想想')}</span><em>${cost ? `单次 ¥${cost}` : '—'}</em></div>`
      : '') +
    `<div class="reasons">
        ${wishRevWarnHtml(S.wCat)}
        ${m.sameCat ? `<p>衣柜里${S.wCat || '同品类'}已有 <b>${m.sameCat}</b> 件${m.sameCl ? `，含同色 <b>${m.sameCl}</b> 件` : ''}${m.sameCat >= 3 ? '，<b>重复度偏高</b>' : ''}。</p>` : ''}
        ${m.sets != null ? `<p>按当前季节和已有单品，大概能搭 <b>${m.sets}</b> 套${m.sets < 2 ? '，不太好搭' : ''}。</p>` : ''}
        ${cost ? `<p>按 <b>${times}</b> 次算，单次成本 <b>¥${cost}</b>。</p>` : ''}
      </div>`
  )
}

export function repaintWishRes() {
  const el = document.getElementById('wres')
  if (el) el.innerHTML = wishResHtml()
}

export function renderWishSheet(isNew) {
  const w = { nm: S.wNm, cat: S.wCat, cl: S.wCl, price: S.wPrice, url: S.wUrl, pm: S.wPrice }
  const m = wishCalc(w)
  const price = Number(S.wPrice || 0)
  const times = Number(S.wTimes || 0) || (price ? m.est : 0)
  const cost = price && times ? Math.round((price / times) * 10) / 10 : null
  const sug = wishSuggest(m, cost)
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${isNew ? '想买点什么' : '这件到底要不要买'}</span><span class="m">${isNew ? '先记一笔' : '填链接后再算'}</span></div>
    ${
      isNew && S.wInsp && wishLive().length
        ? `<div class="tgsec" style="margin-bottom:12px">
      <div class="tghead"><b>还是同一件？</b><em>挂到已有待购，不再重复一条</em></div>
      <div class="wlist">${wishLive()
        .map((w) => {
          const i = WISH.indexOf(w)
          const ls = wishInspList(w)
          return `<div class="wrow" data-act="wlink" data-i="${i}">
        <div class="wlead">${ls.length && ls[0].ph ? `<img src="${ls[0].ph}" alt="">` : `<span class="wph">${esc((w.cat || '待').slice(0, 1))}</span>`}</div>
        <div class="wtx"><b>${esc(w.nm || '未命名')}</b><span>${esc([w.cat, w.cl, w.mt].filter(Boolean).join(' · ') || '—')}${ls.length ? ' · 已挂 ' + ls.length + ' 条灵感' : ''}</span></div>
      </div>`
        })
        .join('')}</div>
    </div>`
        : ''
    }
    <div class="fld"><label>想买的单品</label><input type="text" id="wNm" placeholder="比如 米白蕾丝半裙" value="${esc(S.wNm || '')}"></div>
    <div class="sec-title"><span class="t">为什么想买</span><span class="m">可不填</span></div>
    <textarea id="wWhy" placeholder="比如：缺这一条就能凑成灵感那套 / 版型跟我已有那条不一样">${esc(S.wWhy || '')}</textarea>
    ${(S.wNm || '').length > 18 || (S.wWhy || '').length > 36 ? `<button class="swapbtn" data-act="wswap">填反了？↑ 把这两栏内容对调</button>` : ''}
    ${S.wInsp ? `<div class="winsp2"><div><span class="lb">来自这条灵感</span><p>${esc(String(S.wInsp.t || '').slice(0, 42))}</p></div>${S.wInsp.ph ? `<img src="${S.wInsp.ph}" alt="">` : ''}</div>` : ''}
    <div class="fld"><label>品类</label><div class="chips wrap" style="padding:0">${CATS.filter(
      (c) => c !== '全部',
    )
      .map(
        (c) =>
          `<button class="chip${S.wCat === c ? ' on' : ''}" data-act="wcatx" data-c="${c}"><span>${c}</span></button>`,
      )
      .join('')}</div></div>
    <div class="frow">
      <div class="fld" style="flex:1;margin:0"><label>颜色</label><input type="text" id="wCl" placeholder="米白" value="${esc(S.wCl || '')}"></div>
      <div class="fld" style="flex:1;margin:0"><label>材质</label><input type="text" id="wMt" placeholder="蕾丝" value="${esc(S.wMt || '')}"></div>
    </div>
    <div class="fld"><label>链接</label><input type="text" id="wUrl" placeholder="决定好买哪件再贴，可不填" value="${esc(S.wUrl || '')}"></div>
    ${
      isNew
        ? ''
        : `<div class="fld"><label>价格</label><input type="number" id="wPrice" inputmode="decimal" placeholder="¥" value="${esc(String(S.wPrice || ''))}"></div>
    <div class="fld"><label>一年大概穿几次</label><input type="number" id="wTimes" inputmode="numeric" placeholder="留空按同品类平均：${m.est} 次" value="${esc(String(S.wTimes || ''))}"></div>`
    }
    ${
      isNew
        ? ''
        : `<div id="wres">${wishResHtml()}</div>
    <div class="sec-title"><span class="t">结论</span><span class="m">存下来会留痕</span></div>
    <div class="chips" style="padding-top:0">${['买', '不买', '已有替代', '等打折', '再想想'].map((k) => `<button class="chip${S.wConcl === k ? ' on' : ''}" data-act="wconcl" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="fld" style="margin-top:10px"><label style="display:flex;justify-content:space-between;align-items:center"><span>为什么这么定</span>
        <button class="vmini" data-act="wnotevoice"><span class="vdot"></span>说一句</button></label>
      <textarea id="wNote" placeholder="一句话就行，也可以直接说，说完自动去掉口癖">${esc(S.wNote || '')}</textarea></div>`
    }
    <div style="display:flex;gap:9px;margin-top:14px">
      ${isNew ? `` : `<button class="btn ghost" data-act="wdrop" data-i="${S.wIdx}" style="flex:0 0 92px;color:#B0806A">放弃</button>`}
      <button class="btn" data-act="${isNew ? 'wishsave' : 'wsave'}" style="flex:1">${isNew ? '加入待购清单' : '保存决策'}</button>
    </div>
    <div style="height:8px"></div></div>`
  const bind = (id, key) => {
    const el = document.getElementById(id)
    if (el)
      el.addEventListener('input', (e) => {
        S[key] = e.target.value
      })
  }
  bind('wNm', 'wNm')
  bind('wCl', 'wCl')
  bind('wMt', 'wMt')
  bind('wUrl', 'wUrl')
  bind('wWhy', 'wWhy')
  bind('wNote', 'wNote')
  const p = document.getElementById('wPrice')
  if (p)
    p.addEventListener('input', (e) => {
      S.wPrice = e.target.value
      repaintWishRes()
    })
  const t = document.getElementById('wTimes')
  if (t)
    t.addEventListener('input', (e) => {
      S.wTimes = e.target.value
      repaintWishRes()
    })
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function saveWishNew() {
  if (!S.wNm.trim()) {
    alert('先写个名字')
    return
  }
  WISH.unshift({
    id: 'w' + Date.now(),
    nm: S.wNm.trim(),
    cat: S.wCat || '',
    cl: (S.wCl || '').trim(),
    mt: (S.wMt || '').trim(),
    url: S.wUrl || '',
    price: S.wPrice || '',
    times: S.wTimes || '',
    why: (S.wWhy || '').trim(),
    st: '想买',
    dt: todayStr(),
    inspT: S.wInsp ? S.wInsp.t : '',
    inspPh: S.wInsp ? S.wInsp.ph : '',
    inss: S.wInsp ? [{ t: S.wInsp.t || '', ph: S.wInsp.ph || '' }] : [],
  })
  saveWish()
  if (S.wInsp) {
    S.lsub = 'insp'
    closeSheet()
    renderLook()
  } else {
    S.lsub = 'decide'
    closeSheet()
    renderLook()
  }
}

export function saveWishDecision() {
  const i = S.wIdx,
    w = WISH[i]
  if (!w) return
  const price = Number(S.wPrice || 0),
    times = Number(S.wTimes || 0) || wishCalc(w).est
  const cost = price && times ? Math.round((price / times) * 10) / 10 : null
  const m = wishCalc({ cat: S.wCat || w.cat, cl: S.wCl || w.cl })
  const concl = S.wConcl || wishSuggest(m, cost)
  const tone = concl === '买' ? 'good' : concl === '不买' || concl === '已有替代' ? 'bad' : 'mid'
  DEC.unshift({
    dt: todayStr(),
    nm: S.wNm || w.nm,
    cat: S.wCat || w.cat,
    url: S.wUrl || '',
    price: price || null,
    concl,
    tone,
    why: (S.wWhy || '').trim(),
    note: (S.wNote || '').trim(),
    sets: m.sets,
    dup: m.sameCat,
    cost,
  })
  w.nm = S.wNm || w.nm
  w.cat = S.wCat || w.cat
  w.cl = (S.wCl || '').trim()
  w.mt = (S.wMt || '').trim()
  w.url = S.wUrl || ''
  w.price = S.wPrice || ''
  w.times = S.wTimes || ''
  w.why = (S.wWhy || '').trim()
  w.note = (S.wNote || '').trim()
  w.concl = concl
  w.st = concl === '买' ? '已买' : concl === '不买' || concl === '已有替代' ? '不买' : '决策中'
  saveWish()
  saveDEC()
  S.lsub = 'decide'
  closeSheet()
  renderLook()
}

export function openDecDetail(i) {
  const d = DEC[i]
  if (!d) return
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${esc(d.nm || '未命名')}</span><span class="m">${esc(d.dt || '')}</span></div>
    <div class="verdict ${esc(d.tone || 'mid')}" style="margin-top:6px"><span class="v">${esc(d.concl || '—')}</span><em>${d.cost ? `单次 ¥${d.cost}` : '没填价格'}</em></div>
    <div class="reasons">
      ${d.sets != null ? `<p>当时能搭 <b>${d.sets}</b> 套。</p>` : ''}
      ${d.dup ? `<p>同品类已有 <b>${d.dup}</b> 件。</p>` : ''}
      ${wishRevWarnHtml(d.cat)}
      ${d.note ? `<p class="dnote">当时想的是：${esc(d.note)}</p>` : ''}
      ${d.why ? `<p>${esc(d.why)}</p>` : ''}
    </div>
    ${d.url ? `<div class="hint" style="word-break:break-all">链接：${esc(d.url)}</div>` : ''}
    <div class="sh-actions"><button class="btn" data-act="close">好</button></div>
    <div style="height:8px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export const NEUT_CL = /黑|白|灰|米|驼|棕|卡其|裸|藏青|咖|银/

export function isNeut(c) {
  return NEUT_CL.test(String(c || ''))
}

export function matOf(x) {
  const m = x && x.m
  return Array.isArray(m) ? m[0] || '' : m || ''
}

export function lookWhy(lk) {
  const cols = [...new Set(lk.map((p) => String(p.cl || '').trim()).filter(Boolean))]
  const neut = cols.filter(isNeut),
    acc = cols.filter((c) => !isNeut(c))
  const mats = [...new Set(lk.map(matOf).filter(Boolean))]
  const coat = lk.some((p) => p.label === '外套')
  const a = acc.length
    ? `主线是${neut.length ? neut.join('、') : '中性色'}，${acc.join('、')}做那一点跳色`
    : '整体同一色系，靠深浅和材质分层'
  const b =
    mats.length > 1
      ? `材质上 ${mats.slice(0, 3).join('／')} 有反差，不会糊成一片`
      : mats[0]
        ? `全身以${mats[0]}为主，胜在干净`
        : ''
  const c = coat ? '有外套压着，5–12℃ 能穿' : '没有外套，适合室内或 15℃ 以上'
  return [a, b, c].filter(Boolean).join('；') + '。'
}

export function partWhy(p, lk) {
  const bits = []
  if (p.i === S.anchor) bits.push('这套从它出发')
  const role = { 外套: '管温度、压轮廓', 上装: '定上半身气质', 下装: '定腿长', 配件: '收尾' }[p.label]
  if (role) bits.push(role)
  const neutN = lk.filter((q) => isNeut(q.cl)).length
  if (isNeut(p.cl)) {
    if (neutN < 3) bits.push('中性色托底')
  } else if (p.cl) bits.push(p.cl + '色当亮点')
  if (isNew(p)) bits.push('刚入的新件')
  else if (wearCnt(p) <= 1) bits.push('平时穿得少，正好用起来')
  else bits.push('常穿的，不会出错')
  return bits.join('，')
}

export function lookDiffNote(looks) {
  if (looks.length < 2) return ''
  const common = looks[0].filter((p) => looks.every((l) => l.some((q) => q.i === p.i))).map((p) => p.c)
  const slots = ['外套', '上装', '下装', '配件']
  const vary = slots.filter((sl) => {
    const arr = looks.map((l) => {
      const q = l.find((p) => p.label === sl)
      return q ? q.c : '—'
    })
    return new Set(arr).size > 1
  })
  const out = []
  if (common.length) out.push(`三套都穿 ${common.join('、')}`)
  if (vary.length === slots.length) out.push('其余四件各套都不一样')
  else if (vary.length) out.push(`换掉的是 ${vary.join('、')}`)
  return out.length ? out.join('，') + '，按场合挑一套就行。' : ''
}

export function initWishlist() {
  WISH = lsGet(LS_WISH, [])

  DEC = lsGet(LS_DEC, [])

  SEED_WISH = []

  SEED_WISH_V = lsGet(LS_WISH_SEED, '')

  if (SEED_WISH_V !== 'v2') {
    const add = []
    if (!SEED_WISH_V) WISH = SEED_WISH.concat(WISH)
    add.forEach((n) => {
      if (!WISH.some((w) => w.id === n.id)) WISH.unshift(n)
    })
    saveWish()
    try {
      lsSet(LS_WISH_SEED, 'v2')
    } catch (e) {}
  }
  /* 待购里的图同样是过期外链，按 token 换回种子内嵌图 */
  ;(() => {
    const M = {}
    SEED_WISH.forEach((w) => {
      if (w.ph && w._tk) M[w._tk] = w.ph
      ;(w.inss || []).forEach((l) => {
        if (l._tk && l.ph) M[l._tk] = l.ph
      })
    })
    const fx = (u) => {
      if (!u || typeof u !== 'string') return ''
      if (u.startsWith('/api/wardrobe/images/') || /^data:image\//.test(u)) return u
      return M[String(u).split('?')[0].split('/').pop()] || ''
    }
    let ch = false
    WISH.forEach((w) => {
      const np = fx(w.ph)
      if (np !== (w.ph || '')) {
        w.ph = np
        ch = true
      }
      const ni = fx(w.inspPh)
      if (ni !== (w.inspPh || '')) {
        w.inspPh = ni
        ch = true
      }
      if (Array.isArray(w.inss)) {
        const a = w.inss
          .map((l) => {
            const p = fx(l.ph)
            if (p !== (l.ph || '')) {
              ch = true
              l.ph = p
            }
            return l
          })
          .filter((l) => l.ph)
        if (a.length !== w.inss.length) ch = true
        w.inss = a
      }
    })
    if (ch) saveWish()
  })()
}
