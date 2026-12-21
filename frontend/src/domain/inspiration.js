import { sheetContent } from './sheets.js'
import * as screen from '../screen'
import { WISH, wishInspList } from './wishlist.js'
import { openSheet, sheet, mask, closeSheet } from './sheets.js'
import { lsGet, lsSet, TAGS, S, esc, ITEMS, isRet, pic, itemById, todayStr } from './inventory.js'
export let SEED_INSP
export let SEED_INSP3
export let SEED_INSP4
export let SEED_INSP5
export let INSP
export let INSDEL
export let ISG
export let ISTY
export let SEED_TAGS
export let SEED_PACKS
export let TOKPH
export let TXTPH
export let CMAP
export let MMATS
export let DETAILS
export let MGROUPS
export let THUMB

export const LS_INSP = 'wardrobe_insp_v1'

export const LS_INSP_SEED = 'wardrobe_insp_seed_v2'

export const LS_INSP_OV = 'wardrobe_insp_ov_v1'

export function inspSeedKey(x) {
  return (x.dt || '') + '|' + String(x.t || '').slice(0, 24)
}
/* 种子只在内存里参与渲染，localStorage 只留用户自己加的。
   以前每次启动都把三十多条内联大图整包写回 5MB 的本地存储，写满后新条目悄悄丢掉。 */
export const LS_INSP_DEL = 'wardrobe_insp_seed_del_v1'

export function inspMarkDel(x) {
  if (!x || !x._seed) return
  const k = x._sid || inspSeedKey(x)
  if (INSDEL.indexOf(k) < 0) {
    INSDEL.push(k)
    lsSet(LS_INSP_DEL, INSDEL)
  }
}

export function saveInspStore() {
  const ov = {}
  INSP.forEach((x) => {
    if (x._seed) {
      const key = x._sid || inspSeedKey(x)
      const o = { sg: x.sg, sty: x.sty, sty2: x.sty2, sc: x.sc, t: x.t, ids: x.ids, ar: x.ar }
      const ps = x.phs && x.phs.length ? x.phs : x.ph ? [x.ph] : []
      if (ps.length > 1) o.phs = ps /* 只在合并过多张图时才存，避免覆盖层被图撑爆 */
      ov[key] = o
    }
  })
  const ok1 = lsSet(LS_INSP_OV, ov)
  const ok2 = lsSet(
    LS_INSP,
    INSP.filter((x) => !x._seed),
  )
  if (!ok1 || !ok2) {
    alert('手机本地空间满了，这次改动没能存下来。\n先在灵感里删掉几条不用的（图很占地方），再操作一次。')
  }
  return ok1 && ok2
}

export function picFix(u) {
  if (!u || typeof u !== 'string') return ''
  if (u.startsWith('/api/wardrobe/images/') || /^data:image\//.test(u)) return u
  const t = String(u).split('?')[0].replace(/\/+$/, '').split('/').pop()
  return TOKPH[t] || ''
}
/* 一条灵感可以挂多张图（中景/特写/全身），phs 是图组，ph 只是封面 */
export function inspToken(u) {
  return u ? u.split('?')[0].split('/').pop() : ''
}

export function inspPhs(x) {
  const a = x && x.phs && x.phs.length ? x.phs.slice() : x && x.ph ? [x.ph] : []
  return a.filter((u) => u && String(u).trim() && !/^(undefined|null)$/.test(String(u).trim()))
}

export function renderInsp() {
  screen.showLook('insp')
}
export function inspText(x) {
  return (((x && x.t) || '') + ' ' + ((x && x.sc) || '')).replace(/\s+/g, ' ').trim()
}

export function cnGrams(str) {
  const out = new Set()
  const segs = String(str || '')
    .replace(/[^\u4e00-\u9fa50-9A-Za-z]+/g, ' ')
    .split(/\s+/)
  segs.forEach((ch) => {
    for (let i = 0; i < ch.length - 1; i++) {
      const g = ch.substr(i, 2)
      if (/^[\u4e00-\u9fa5]{2}$/.test(g) && '的了和与把就这那些么'.indexOf(g[0]) < 0) out.add(g)
    }
  })
  return out
}

export function inspFingerprint(x) {
  const t = inspText(x)
  const cats = []
  const add = (c) => {
    if (cats.indexOf(c) < 0) cats.push(c)
  }
  if (/开衫|针织|毛衣|毛衫|套头/.test(t)) add('针织')
  if (/衬衫/.test(t)) add('衬衫')
  if (/吊带/.test(t)) add('吊带')
  if (/T恤|短袖/.test(t)) add('T恤')
  if (/大衣|风衣|外套|夹克|西装|羽绒|皮衣|马甲|背心/.test(t)) add('外套')
  if (/裙/.test(t)) add('裙子')
  if (/裤|阔腿|直筒|牛仔|灯笼/.test(t)) add('裤装')
  if (/靴|鞋|乐福|球鞋|凉鞋/.test(t)) add('鞋')
  if (/包/.test(t)) add('包')
  if (/围巾|帽子|腰带|项链|耳|胸针|手套|皮草/.test(t)) add('配饰')
  const colors = []
  CMAP.forEach(([w, cs]) => {
    if (t.indexOf(w) >= 0)
      cs.forEach((c) => {
        if (colors.indexOf(c) < 0) colors.push(c)
      })
  })
  const mats = MMATS.filter((m) => t.indexOf(m) >= 0)
  const dets = DETAILS.filter((d) => t.indexOf(d) >= 0)
  return { cats, colors, mats, dets, text: t, grams: cnGrams(t) }
}

export function inspPhrases(x) {
  const t = inspText(x)
  return t
    .split(/[，,；;。、\n]|和/g)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const f = inspFingerprint({ t: p })
      const sub = []
      if (/裙/.test(p)) sub.push('裙子')
      else if (/裤|阔腿|直筒|牛仔|灯笼/.test(p)) sub.push('裤装')
      return { text: p, cats: f.cats, colors: f.colors, mats: f.mats, sub: sub }
    })
    .filter((o) => o.cats.length)
}
/* 单品侧的比对文本：商品名 + 材质 + 颜色 */
export function itemBlob(it) {
  const m = Array.isArray(it.m) ? it.m : it.m ? [String(it.m)] : []
  return [it.n || '', m.join(' '), it.cl || ''].join(' ')
}

export function inspMatch(x) {
  const fp = inspFingerprint(x)
  const raw = fp.text
  const live = ITEMS.filter((it) => it.st !== '已淘汰' && !isRet(it))
  const rows = live.map((it) => {
    const blob = itemBlob(it)
    const m = Array.isArray(it.m) ? it.m : it.m ? [String(it.m)] : []
    let sc = 3
    const why = []
    // 颜色
    if (fp.colors.indexOf(it.cl) >= 0) {
      sc += 3
      why.push(it.cl + '色')
    }
    // 材质：灵感里的材质词能在单品名/材质字段找到
    const mh = []
    fp.mats.forEach((w) => {
      if (blob.indexOf(w) >= 0) mh.push(w)
      else if (w.length >= 3 && blob.indexOf(w.slice(0, 2)) >= 0) mh.push(w)
      else if (m.some((v) => v && (v.indexOf(w) >= 0 || w.indexOf(v) >= 0))) mh.push(w)
    })
    if (mh.length) {
      sc += (mh[0].length >= 2 ? 2 : 1) + Math.min(mh.length - 1, 2) * 0.8
      why.push(mh[0])
    }
    // 版型/细节
    const dh = fp.dets.filter((w) => blob.indexOf(w) >= 0)
    if (dh.length) {
      sc += 2 + Math.min(dh.length - 1, 2) * 0.8
      why.push(dh[0])
    }
    // 与商品名的二字词重叠（最能补“油蜡皮”“百褶”这类）
    const g2 = cnGrams(blob)
    let hit = 0
    const gh = []
    fp.grams.forEach((g) => {
      if (g2.has(g)) {
        hit++
        if (gh.length < 3) gh.push(g)
      }
    })
    if (hit) {
      sc += Math.min(hit, 4) * 1.3
      gh.forEach((g) => {
        if (why.length >= 3) return
        if (why.indexOf(g) >= 0) return
        if (g.indexOf('色') >= 0) return
        if (fp.colors.some((c) => g.indexOf(c) >= 0)) return
        why.push(g)
      })
    }
    // 风格 / 季节 / 常穿
    const ise = Array.isArray(it.se) ? it.se : it.se ? [String(it.se)] : []
    const isg = Array.isArray(it.sg) ? it.sg : it.sg ? [String(it.sg)] : []
    if (x.sty && ise.indexOf(x.sty) >= 0) sc += 1
    if ((x.sg || []).some((g) => isg.indexOf(g) >= 0)) sc += 0.8
    sc += it.f === 'A 常穿' ? 0.8 : it.f === 'B 偶尔' ? 0.3 : 0
    if (it.s === '后悔') sc -= 1.5
    else if (it.s === '一般') sc -= 0.5
    return { it, sc, why: why.slice(0, 3) }
  })
  const groups = MGROUPS.map(([gname, ks]) => {
    const arr = rows.filter((r) => ks.indexOf(r.it.k) >= 0).sort((a, b) => b.sc - a.sc)
    const relevant = fp.cats.some((c) => ks.indexOf(c) >= 0)
    return {
      name: gname,
      ks,
      list: arr.slice(0, 2),
      best: arr.length ? arr[0].sc : 0,
      relevant,
      empty: !arr.length,
    }
  }).filter((g) => g.relevant || g.best >= 8.5)
  return { fp, rows, groups }
}

export function matchLevel(sc) {
  if (sc >= 10) return ['很像', 'hi']
  if (sc >= 8) return ['有点像', 'mid']
  return ['只是同类', 'lo']
}

export function openInspMatch(i) {
  const x = INSP[i]
  if (!x) return
  const r = inspMatch(x)
  const fp = r.fp
  const groups = r.groups
  const allkw = []
    .concat(
      fp.cats,
      fp.colors.map((c) => c + '色'),
      fp.mats,
      fp.dets,
    )
    .filter((v, k, a) => a.indexOf(v) === k)
  const kw = allkw
    .filter((v) => !allkw.some((o) => o !== v && o.length > v.length && o.indexOf(v) >= 0))
    .slice(0, 8)
  const anyNear = groups.some((g) => g.best >= 8)
  const body = groups
    .map((g) => {
      if (g.empty)
        return `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="none">衣柜里没有这类的单品</span></div></div>`
      const good = g.list.filter((o) => o.sc >= 8)
      if (!good.length)
        return `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="none">只有同类的，颜色材质都对不上</span></div></div>`
      const near = g.best >= 10
      return (
        `<div class="mg"><div class="mgt"><b>${g.name}</b><span class="${near ? 'ok' : 'none'}">${near ? '有很像的' : '有接近的'}</span></div>` +
        good
          .map((o) => {
            const lv = matchLevel(o.sc)
            return `<div class="mrow">${pic(o.it, '')}<div class="mtx"><b>${esc(o.it.n)}</b><span>${esc(o.it.c)} · ${esc(o.it.k)} · ${esc(o.it.cl || '')}${o.why.length ? ' · 对上 ' + esc(o.why.join('/')) : ''}</span></div><i class="lv ${lv[1]}">${lv[0]}</i></div>`
          })
          .join('') +
        `</div>`
      )
    })
    .join('')
  openSheet(`<div class="sec-title" style="margin-top:2px"><span class="t">衣柜里最接近的</span><span class="m">${anyNear ? '有对得上的' : '没有很像的'}</span></div>
    <div class="mtags">${kw.length ? kw.map((k) => `<b>${esc(k)}</b>`).join('') : '<b class="warn">这段文字里没读到品类</b>'}</div>
    <p class="hint" style="margin:8px 2px 12px">拿这段描述里的品类、颜色、材质、版型去比你的商品名和材质记录，图片本身没做视觉识别。</p>
    ${body || '<p class="hint">这段描述里没读出能对上衣柜的线索，补一句它是什么、什么颜色、什么料子，我再找。</p>'}
    <p class="hint">${anyNear ? '挂上之后，搭配和「只看衣柜能搭的」都会用这几件。' : '这几组都没对上颜色和材质，说明衣柜里确实没有这种感觉的单品——可以考虑加进待购。'}</p>
    <div class="sh-actions"><button class="btn ghost" data-act="imatchclose" data-i="${i}">回去</button>
      <button class="btn" data-act="imatchuse" data-i="${i}">${anyNear ? '就挂这几件' : '还是挂上'}</button></div>
    <div style="height:6px"></div>`)
}

export function openInspDetail(i) {
  const x = INSP[i]
  if (!x) return
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    ${(() => {
      const ps = inspPhs(x)
      if (!ps.length) return ''
      if (ps.length === 1) return `<img class="ish" src="${ps[0]}" alt="">`
      return `<div class="ishgal">${ps.map((u, k) => `<div class="gcell"><button class="gopen" data-act="inspbig" data-i="${i}" data-k="${k}"><img src="${u}" alt=""></button>${k > 0 ? `<button class="gsplit" data-act="inssplit" data-i="${i}" data-k="${k}">拆出</button>` : ''}</div>`).join('')}</div>`
    })()}
    <div class="ishmeta"><span>${esc(x.dt || '')}${x.sc ? ' · ' + esc(x.sc) : ''}</span>${x.udt ? `<span>改于 ${esc(x.udt)}</span>` : ''}</div>
    <div class="ishTags">${(x.sg || []).map((g) => `<b>${esc(g)}</b>`).join('')}${x.sty ? `<b class="sty">${esc(x.sty)}</b>` : ''}${x.sty2 ? `<b class="sty2">副 ${esc(x.sty2)}</b>` : ''}${!x.sty && !(x.sg || []).length ? '<b class="none">未打标</b>' : ''}</div>
    <div class="ishtext">${esc(x.t || '（这条只存了一套搭配）')}</div>
    <div class="sec-title"><span class="t">衣柜里对得上的</span>
      <span class="m" style="display:flex;gap:8px;align-items:center">${(x.ids || []).length ? x.ids.length + ' 件' : '还没挂'}
        <button class="mini" data-act="imatch" data-i="${i}">找类似的</button>
        <button class="mini" data-act="ipickerd" data-i="${i}">＋ 挂一件</button></span></div>
    ${
      (x.ids || []).length
        ? `<div class="ishitems">${x.ids
            .map((r) => {
              const it = itemById(r)
              return it
                ? `<div class="ishrow" data-act="item" data-r="${r}">${it.img ? `<img src="${it.img}" alt="">` : `<div class="ph"></div>`}<div class="tx"><b>${esc(it.n)}</b><span>${esc(it.c)} · ${esc(it.b || '品牌未记')}</span></div></div>`
                : ''
            })
            .join('')}</div>`
        : `<div class="empty" style="padding:6px 2px 10px;text-align:left">这条灵感对应到衣柜里的哪几件？可能是一件针织开衫，也可能开衫加一条裤子，有几件挂几件。<br>挂上了，搭配时就能按「只看衣柜能搭的」筛出来。</div>`
    }
    ${(() => {
      const ps2 = inspPhs(x)
      const ws = WISH.filter((w) => wishInspList(w).some((l) => ps2.includes(l.ph)))
      if (!ws.length) return ''
      return `<div class="sec-title"><span class="t">为这套想买的</span><span class="m">${ws.length} 件</span></div>
      <div class="wlist">${ws
        .map((w) => {
          const wi = WISH.indexOf(w)
          return `<div class="wrow" data-act="wishopen" data-i="${wi}">
        <div class="wtx"><b>${esc(w.nm || '未命名')}</b><span>${esc(w.st || '想买')}${w.cl ? ' · ' + esc(w.cl) : ''}${w.mt ? ' ' + esc(w.mt) : ''}${w.concl ? ' · ' + esc(w.concl) : ''}${w.price ? ' · ¥' + esc(String(w.price)) : ''}</span></div>
        <span class="wst${w.st === '决策中' ? ' mid' : ''}">${esc(w.concl || w.st || '想买')}</span>
      </div>`
        })
        .join('')}</div>`
    })()}
    <div style="display:flex;gap:9px;margin-top:14px">
      <button class="btn" data-act="inspedit" data-i="${i}" style="flex:1">修改</button>
      <button class="btn ghost" data-act="wishfrominsp" data-i="${i}" style="flex:1">加进待购清单</button>
    </div>
    <div class="imore">
      <button data-act="inspmerge" data-i="${i}">并进同套</button>
      <i>·</i>
      ${
        x.ar
          ? `<button data-act="iunarch" data-i="${i}">移回灵感本</button>`
          : `<button data-act="iarch" data-ar="已经买了" data-i="${i}">已经买了</button><i>·</i><button data-act="iarch" data-ar="不感兴趣了" data-i="${i}">不感兴趣了</button>`
      }
      <i>·</i>
      <button class="del" data-act="inspdel" data-i="${i}">删除</button>
    </div>
    <div style="height:6px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function splitInsp(i, k) {
  const x = INSP[i]
  if (!x) return false
  const ps = inspPhs(x)
  if (k < 1 || !ps[k]) return false
  const pic2 = ps[k]
  const rest = ps.filter((_, j) => j !== k)
  if (!rest.length) return false
  x.phs = rest
  x.ph = rest[0]
  INSP.unshift({
    dt: x.dt || todayStr(),
    udt: todayStr(),
    sc: x.sc || '',
    t: '（从同一套里拆出来的一张）',
    ids: [],
    ph: pic2,
    phs: [pic2],
    sg: (x.sg || []).slice(),
    sty: x.sty || '',
    sty2: x.sty2 || '',
  })
  saveInspStore()

  return true
}

export function mergeInsp(f, t) {
  const a = INSP[f],
    b = INSP[t]
  if (!a || !b || f === t) return false
  inspMarkDel(a)
  b.phs = inspPhs(b).concat(inspPhs(a))
  if (a.t && a.t !== b.t) b.t = (b.t ? b.t + '\n\n' : '') + a.t
  b.ids = Array.from(new Set((b.ids || []).concat(a.ids || [])))
  const sgs = (b.sg || []).concat(a.sg || []).filter((v, k, arr) => arr.indexOf(v) === k)
  if (sgs.length) b.sg = sgs
  INSP.splice(f, 1)
  saveInspStore()
  return true
}

export function filterMerge(q) {
  q = (q || '').trim()
  document.querySelectorAll('#sheet .wrow[data-q]').forEach((el) => {
    el.style.display = !q || (el.dataset.q || '').indexOf(q) >= 0 ? '' : 'none'
  })
}

export function openInspMerge(i) {
  const x = INSP[i]
  if (!x) return
  const others = INSP.map((o, idx) => ({ o, idx }))
    .filter((t) => t.idx !== i)
    .sort((a, b) => {
      const sameA = a.o.dt === (x.dt || '') ? 1 : 0,
        sameB = b.o.dt === (x.dt || '') ? 1 : 0
      return sameB - sameA
    })
  const ps = inspPhs(x)
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">并进同一套</span><span class="m">${ps.length} 张图会一起并过去</span></div>
    <div class="ishtext" style="color:#8A8C82;font-size:12px">同一次出街的中景／特写／全身，选一条已有的并进去，以后就按一套算。</div>
    <input id="imq" placeholder="搜标题里的字，比如「围巾」" style="margin:10px 2px 6px;width:100%;box-sizing:border-box;padding:11px 13px;border:1px solid #DFD6C8;border-radius:10px;background:#FBF8F3;font-size:13px;color:#4A463E;-webkit-appearance:none;outline:none">
    ${
      others.length
        ? `<div class="wlist">${others
            .map((t) => {
              const o = t.o,
                op = inspPhs(o)
              return `<div class="wrow" data-act="inspmergego" data-q="${esc((o.t || '').slice(0, 60))}" data-f="${i}" data-t="${t.idx}">
        ${op.length ? `<img class="winsp" src="${op[0]}" alt="">` : `<div class="winsp"></div>`}
        <div class="wtx"><b>${esc((o.t || '（没写字）').slice(0, 22))}</b><span>${esc(o.dt || '')}${o.dt && o.dt === x.dt ? ' · 同一天' : ''}${o.sty ? ' · ' + esc(o.sty) : ''}${op.length > 1 ? ' · ' + op.length + ' 张' : ''}</span></div>
      </div>`
            })
            .join('')}</div>`
        : `<div class="empty">还没有别的灵感可以并。</div>`
    }
    <div style="height:8px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
  sheet.scrollTop = 0
}

export function openPhoto(i, k) {
  const x = INSP[i]
  if (!x) return
  const ps = inspPhs(x)
  if (!ps.length) return
  const src = ps[k || 0] || ps[0]
  let v = document.getElementById('pv')
  if (!v) {
    v = document.createElement('div')
    v.id = 'pv'
    v.className = 'pv'
    document.body.appendChild(v)
  }
  v.innerHTML = `<img src="${src}" alt=""><div class="pvb"><p>${esc(x.t || '')}</p><span>${esc(x.dt || '')}${x.sc ? ' · ' + esc(x.sc) : ''}</span></div><button class="pvx" data-act="pvclose">×</button>`
  v.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function openInsp(i) {
  if (i != null && INSP[i]) {
    const x = INSP[i]
    S.inspE = i
    S.inspText = x.t || ''
    S.inspIds = (x.ids || []).slice()
    S.inspPhs = inspPhs(x)
    S.inspPh = S.inspPhs[0] || ''
    S.inspSc = x.sc || ''
    S.inspSg = (x.sg || []).slice()
    S.inspSty = x.sty || ''
    S.inspSty2 = x.sty2 || ''
  } else {
    S.inspE = null
    S.inspText = ''
    S.inspIds = []
    S.inspPhs = []
    S.inspPh = ''
    S.inspSc = ''
    S.inspSg = S.iSg !== '全部' ? [S.iSg] : []
    S.inspSty = S.iSty !== '全部' ? S.iSty : ''
    S.inspSty2 = ''
  }
  renderInspSheet()
}

export function moveThumb(from, to) {
  const a = (S.inspPhs || []).slice()
  if (from < 0 || from >= a.length || to < 0 || to >= a.length || from === to) return
  const [v] = a.splice(from, 1)
  a.splice(to, 0, v)
  S.inspPhs = a
  S.inspPh = a[0] || ''
  renderInspSheet()
}

export function thumbMove(x, y, ev) {
  const st = THUMB.st
  if (!st) return
  if (!st.lift) {
    if (Math.abs(x - st.sx) > 8 || Math.abs(y - st.sy) > 8) clearTimeout(st.timer)
    return
  }
  if (ev && ev.cancelable) ev.preventDefault()
  let best = st.from,
    d = 1e9
  st.centers.forEach((cx, i) => {
    const dd = Math.abs(x - cx)
    if (dd < d) {
      d = dd
      best = i
    }
  })
  st.to = best
  st.items.forEach((it, i) => it.classList.toggle('target', i === st.to && i !== st.from))
}

export function thumbEnd() {
  const st = THUMB.st
  if (!st) return
  THUMB.st = null
  clearTimeout(st.timer)
  st.el.classList.remove('lift')
  st.items.forEach((it) => it.classList.remove('target'))
  if (st.lift && st.to !== st.from) moveThumb(st.from, st.to)
}

export function bindThumbDrag() {
  const row = document.querySelector('.iphs')
  if (!row) return
  const items = [...row.querySelectorAll('.it')]
  if (items.length < 2) return
  const begin = (el, x, y) => {
    THUMB.st = {
      el,
      from: Number(el.dataset.ph),
      sx: x,
      sy: y,
      to: Number(el.dataset.ph),
      lift: false,
      items,
      centers: items.map((it) => {
        const r = it.getBoundingClientRect()
        return r.x + r.width / 2
      }),
    }
    THUMB.st.timer = setTimeout(() => {
      if (THUMB.st) {
        THUMB.st.lift = true
        el.classList.add('lift')
        if (navigator.vibrate) {
          try {
            navigator.vibrate(10)
          } catch (_) {}
        }
      }
    }, 340)
  }
  items.forEach((el) => {
    el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.x')) return
      e.preventDefault()
      begin(el, e.clientX, e.clientY)
    })
    el.addEventListener(
      'touchstart',
      (e) => {
        if (e.target.closest('.x')) return
        const t = e.touches[0]
        if (t) begin(el, t.clientX, t.clientY)
      },
      { passive: true },
    )
  })
  if (!THUMB.bound) {
    THUMB.bound = true
    document.addEventListener('mousemove', (e) => thumbMove(e.clientX, e.clientY, e))
    document.addEventListener('mouseup', thumbEnd)
    document.addEventListener(
      'touchmove',
      (e) => {
        const t = e.touches[0]
        if (t) thumbMove(t.clientX, t.clientY, e)
      },
      { passive: false },
    )
    document.addEventListener('touchend', thumbEnd)
    document.addEventListener('touchcancel', thumbEnd)
  }
}

export function handleInspFile(e) {
  const file = e.target && e.target.files && e.target.files[0]
  if (!file) return
  const fr = new FileReader()
  fr.onload = (ev) => {
    const im = new Image()
    im.onload = () => {
      const w = Math.min(600, im.width),
        h = Math.round((im.height * w) / im.width)
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      cv.getContext('2d').drawImage(im, 0, 0, w, h)
      const d = cv.toDataURL('image/jpeg', 0.6)
      S.inspPhs = (S.inspPhs || []).slice()
      if (S.inspRep >= 0 && S.inspPhs[S.inspRep]) S.inspPhs[S.inspRep] = d
      else S.inspPhs.push(d)
      S.inspRep = -1
      S.inspPh = S.inspPhs[0] || ''
      renderInspSheet()
    }
    im.src = ev.target.result
  }
  fr.readAsDataURL(file)
}

export function renderInspSheet() {
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${S.inspE != null ? '修改这条灵感' : '记一条灵感'}</span><span class="m">${S.inspIds.length ? '已配 ' + S.inspIds.length + ' 件' : ''}</span></div>
    <label class="filebtn bigph">${S.inspPhs && S.inspPhs.length ? `<img src="${S.inspPhs[0]}" alt=""><span class="rep">封面 · 换一张</span>` : `<span class="phi">＋ 上传一张截图<em>小红书、街拍、别人身上的都行</em></span>`}<input type="file" accept="image/*" id="inspFile"></label>
    <div class="iphs">
      ${(S.inspPhs || []).map((u, k) => `<div class="it${k === 0 ? ' cover' : ''}" data-ph="${k}"><img src="${u}" alt="">${k === 0 ? '<span class="cv">封面</span>' : `<button class="x" data-act="iphdel" data-k="${k}">×</button>`}</div>`).join('')}
      <button class="add" data-act="iphplus"><span style="font-size:17px;line-height:1">+</span><span>同套再一张</span></button>
      <input type="file" accept="image/*" id="inspFile2" hidden>
    </div>
    <div class="iphhint">长按缩略图左右拖动可换顺序，第一张就是封面</div>
    <button class="vbtn" data-act="voice" data-t="inspText" data-label="说一句为什么喜欢"><span class="vdot"></span>说一句为什么喜欢</button>
    <textarea id="inspText" placeholder="为什么喜欢它？想试的是哪一点？">${esc(S.inspText)}</textarea>
    <div class="sec-title"><span class="t">什么季节</span><span class="m">可多选</span></div>
    <div class="chips" style="padding-top:0">${ISG.map((k) => `<button class="chip${(S.inspSg || []).includes(k) ? ' on' : ''}" data-act="isg" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">主风格</span><span class="m">选一个</span></div>
    <div class="chips" style="padding-top:0">${ISTY.map((k) => `<button class="chip${S.inspSty === k ? ' on' : ''}" data-act="isty" data-s="${k}"><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">副风格</span><span class="m">可空</span></div>
    <div class="chips" style="padding-top:0">${ISTY.map((k) => `<button class="chip${S.inspSty2 === k ? ' on' : ''}${k === S.inspSty ? ' off' : ''}" data-act="isty2" data-s="${k}"${k === S.inspSty ? ' disabled' : ''}><span>${k}</span></button>`).join('')}</div>
    <div class="sec-title"><span class="t">场景 / 备注标签</span><span class="m">自由填写</span></div>
    <input id="inspSc" class="inspScIn" placeholder="比如 公司年会、看展、回老家" value="${esc(S.inspSc || '')}">
    <div class="sec-title"><span class="t">衣柜里对得上的</span><span class="m">可跳过</span></div>
    <div class="picked">
      ${S.inspIds
        .map((r) => {
          const it = itemById(r)
          return `<div class="pk">${it ? pic(it, '') : ''}<button class="x" data-act="iunpick" data-r="${r}">×</button><span class="lb">${esc(it ? it.c : '')}</span></div>`
        })
        .join('')}
      <button class="addbtn" data-act="ipicker"><span style="font-size:18px;line-height:1">+</span><span>选单品</span></button>
    </div>
    <div style="height:14px"></div>
    <button class="btn" data-act="inssave">${S.inspE != null ? '保存修改' : '存进灵感本'}</button>
    <div style="height:6px"></div></div>`
  const ta = document.getElementById('inspText')
  if (ta)
    ta.addEventListener('input', (e) => {
      S.inspText = e.target.value
    })
  const scIn = document.getElementById('inspSc')
  if (scIn)
    scIn.addEventListener('input', (e) => {
      S.inspSc = e.target.value
    })
  bindThumbDrag()
  const f2 = document.getElementById('inspFile2')
  if (f2)
    f2.addEventListener('change', (e) => {
      handleInspFile(e)
      if (e.target) e.target.value = ''
    })
  const f = document.getElementById('inspFile')
  if (f)
    f.addEventListener('change', (e) => {
      handleInspFile(e)
      if (e.target) e.target.value = ''
    })
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function saveInsp() {
  if (!S.inspText.trim() && !S.inspIds.length && !S.inspPh) {
    alert('写一句，或者挑几件、放张图')
    return
  }
  const inspPrev = INSP.slice()
  if (S.inspE != null && INSP[S.inspE]) {
    const o = INSP[S.inspE]
    INSP[S.inspE] = {
      dt: o.dt,
      udt: todayStr(),
      sc: (S.inspSc || '').trim(),
      t: S.inspText.trim(),
      ids: S.inspIds.slice(),
      ph: S.inspPhs[0] || S.inspPh || '',
      phs: (S.inspPhs || []).slice(),
      sg: (S.inspSg || []).slice(),
      sty: S.inspSty || '',
      sty2: S.inspSty2 || '',
    }
  } else {
    INSP.unshift({
      dt: todayStr(),
      sc: (S.inspSc || '').trim(),
      t: S.inspText.trim(),
      ids: S.inspIds.slice(),
      ph: S.inspPhs[0] || S.inspPh || '',
      phs: (S.inspPhs || []).slice(),
      sg: (S.inspSg || []).slice(),
      sty: S.inspSty || '',
      sty2: S.inspSty2 || '',
    })
  }
  S.inspE = null
  if (!saveInspStore()) {
    INSP = inspPrev
    alert('手机本地存储写满了，这条没存上。\n先删几条不用的灵感（或那几条带大图的），再回来存一次。')
    return
  }
  closeSheet()
  renderInsp()
}
export function set_ISTY(value) {
  ISTY = value
}
export function initInspiration() {
  SEED_INSP = []

  SEED_INSP3 = []

  SEED_INSP4 = []

  SEED_INSP5 = []

  INSP = lsGet(LS_INSP, [])

  INSDEL = lsGet(LS_INSP_DEL, [])
  /* ---------- 灵感标签：季节 / 主风格 / 副风格 ---------- */
  ISG = ['冬', '春秋', '夏']

  ISTY = TAGS.styles.slice()

  SEED_TAGS = {}

  ;[SEED_INSP, SEED_INSP3, SEED_INSP4].forEach((arr) =>
    arr.forEach((x) => {
      const m = SEED_TAGS[(x.ph || '').split('/').pop()]
      if (m) {
        x.sg = m[0]
        x.sty = m[1]
        x.sty2 = m[2]
      }
    }),
  )

  INSP.forEach((x) => {
    if (!x.sg && !x.sty) {
      const m = SEED_TAGS[(x.ph || '').split('/').pop()]
      if (m) {
        x.sg = m[0].slice()
        x.sty = m[1]
        x.sty2 = m[2]
      }
    }
  })
  /* 注意：此处不能 saveInspStore()。这时 INSP 里还没有 seed，
   保存会把「只含 seed 的覆盖层 OV」清空，标签/归档标记随之丢失。 */
  SEED_PACKS = [
    ['v2', SEED_INSP],
    ['v3', SEED_INSP3],
    ['v4', SEED_INSP4],
    ['v5', SEED_INSP5],
  ]

  SEED_PACKS.forEach(([v, arr]) => {
    arr.forEach((x, i) => {
      x._seed = 1
      x._sid = v + ':' + i
    })
    INSP = arr.concat(INSP)
  })

  INSP = INSP.filter((x) => !(x._seed && INSDEL.indexOf(x._sid) >= 0))

  ;(() => {
    const OV = lsGet(LS_INSP_OV, {})
    INSP.forEach((x) => {
      if (x._seed) {
        const o = OV[x._sid] || OV[inspSeedKey(x)]
        if (o) Object.assign(x, o)
      }
    })
  })()
  /* 图片修复：老数据里存的是外链（早就 403 了），用种子的内嵌图按 token / 文案补回来 */
  TOKPH = {}
  // 原链接末段 -> 内嵌图
  TXTPH = {}
  // dt|文案前24字 -> 内嵌图
  SEED_PACKS.forEach(([v, arr]) =>
    arr.forEach((x) => {
      if (!x.ph) return
      if (x._tk) TOKPH[x._tk] = x.ph
      const sk = inspSeedKey(x)
      if (sk !== '|') TXTPH[sk] = x.ph
    }),
  )

  INSP.forEach((x) => {
    if (x.ph) x.ph = picFix(x.ph)
    if (Array.isArray(x.phs)) x.phs = x.phs.map(picFix).filter(Boolean)
    if (!x.ph && !(x.phs || []).length) {
      const p = TXTPH[inspSeedKey(x)]
      if (p) {
        x.ph = p
        x.phs = [p]
      }
    }
    if (!x.ph && x.phs && x.phs.length) x.ph = x.phs[0]
  })
  /* 去重：同一张图（ph 末段）只留一条，防止历史重复插入 */
  ;(() => {
    const seen = new Set()
    const out = []
    INSP.forEach((x) => {
      const sk = inspSeedKey(x)
      const k = sk !== '|' ? sk : x.ph ? x.ph.slice(-24) : 'x' + out.length
      if (seen.has(k)) return
      seen.add(k)
      out.push(x)
    })
    INSP = out
    saveInspStore()
    lsSet(LS_INSP_SEED, SEED_PACKS[SEED_PACKS.length - 1][0])
  })()
  /* 坏图清洗：ph/phs 不是合法图片串（被截断、写了一半、外链失效留下的脏值）一律置空，走占位 */
  INSP.forEach((x) => {
    const ok = (u) =>
      typeof u === 'string' &&
      (u.startsWith('/api/wardrobe/images/') || (u.length > 200 && /^(data:image\/|https?:)/.test(u)))
    if (x.ph && !ok(x.ph)) x.ph = ''
    if (Array.isArray(x.phs)) x.phs = x.phs.filter(ok)
    if (!x.ph && x.phs && x.phs.length) x.ph = x.phs[0]
  })

  INSP.forEach((x) => {
    if (x.ph && !(x.phs && x.phs.length)) x.phs = [x.ph]
    if (!x.ph && x.phs && x.phs.length) x.ph = x.phs[0]
  })
  /* 一次性把已知的「同套不同角度」并成一组 */
  ;(() => {
    if (lsGet('wardrobe_insp_merge_v1', '') === '1') return
    ;[['aBajQQ4Zyd', ['6VUZIiHBvA']]].forEach(([keep, extra]) => {
      extra.forEach((t) => {
        const ki = INSP.findIndex((x) => inspToken(x.ph) === keep)
        const ei = INSP.findIndex((x) => inspToken(x.ph) === t)
        if (ki < 0 || ei < 0 || ei === ki) return
        const dst = INSP[ki],
          src = INSP[ei]
        dst.phs = inspPhs(dst).concat(inspPhs(src))
        if (src.t && src.t !== dst.t) dst.t = dst.t + '\n\n' + src.t
        dst.ids = Array.from(new Set((dst.ids || []).concat(src.ids || [])))
        INSP.splice(ei, 1)
      })
    })
    saveInspStore()
    lsSet('wardrobe_insp_merge_v1', '1')
  })()
  /* ---------- 灵感 → 衣柜：从文字里读出品类/颜色/材质，找最接近的单品 ---------- */
  CMAP = [
    ['藏青', ['藏青']],
    ['深蓝', ['蓝']],
    ['宝蓝', ['蓝']],
    ['雾霾蓝', ['蓝']],
    ['牛仔蓝', ['蓝']],
    ['蓝', ['蓝']],
    ['米白', ['米']],
    ['奶白', ['米', '白']],
    ['燕麦', ['米']],
    ['米色', ['米']],
    ['杏', ['米', '卡其']],
    ['米', ['米']],
    ['纯白', ['白']],
    ['白', ['白']],
    ['卡其', ['卡其']],
    ['驼', ['卡其', '棕']],
    ['焦糖', ['棕']],
    ['咖啡', ['棕']],
    ['咖', ['棕']],
    ['巧克力', ['棕']],
    ['棕', ['棕']],
    ['黑', ['黑']],
    ['浅灰', ['灰']],
    ['深灰', ['灰']],
    ['灰', ['灰']],
    ['裸粉', ['粉']],
    ['雾粉', ['粉']],
    ['粉', ['粉']],
    ['酒红', ['红']],
    ['红', ['红']],
    ['墨绿', ['绿']],
    ['橄榄', ['绿']],
    ['绿', ['绿']],
    ['柠檬', ['黄']],
    ['黄', ['黄']],
    ['紫', ['紫']],
  ]

  MMATS = [
    '油蜡皮',
    '油蜡',
    '羊皮',
    '麂皮',
    '皮革',
    '皮质',
    '真丝',
    '丝绸',
    '蕾丝',
    '雪纺',
    '灯芯绒',
    '粗花呢',
    '毛呢',
    '羊毛',
    '羊绒',
    '羽绒',
    '毛领',
    '皮草',
    '羊羔毛',
    '摇粒绒',
    '珊瑚绒',
    '针织',
    '牛仔',
    '棉',
    '麻',
    '化纤',
    '混纺',
    '纱',
    '缎',
    '绒',
    '皮',
  ]

  DETAILS = [
    '百褶',
    '褶',
    '开叉',
    '系带',
    '腰带',
    '收腰',
    '短款',
    '长款',
    '高腰',
    'A字',
    '直筒',
    '阔腿',
    '铅笔',
    '包臀',
    '鱼尾',
    '伞裙',
    '泡泡袖',
    '荷叶',
    '立领',
    '翻领',
    '九分',
    '喇叭',
    '不规则',
    '镂空',
    '刺绣',
    '亮片',
    '拼接',
    '不对称',
    '格纹',
    '条纹',
  ]

  MGROUPS = [
    ['外套', ['外套']],
    ['上装', ['针织', '衬衫', 'T恤', '吊带']],
    ['下装', ['裤装', '裙子']],
    ['鞋', ['鞋']],
    ['包', ['包']],
    ['配饰', ['配饰']],
  ]

  THUMB = { st: null, bound: false }
}
