import { sheetContent } from './sheets.js'
import * as screen from '../screen'
import { sheet, mask } from './sheets.js'
import { TAGS, S, ITEMS, catOf, subOf, itemById, pic, esc, allChecks, isStar } from './inventory.js'
export let SCENE_STYLE
export let LSTY
export let STY_TAGS
export let LAYER
export let NEUTRAL
export let SLOTCATS

export function curSeason() {
  const m = new Date().getMonth() + 1
  return m >= 11 || m <= 2 ? '冬' : m >= 6 && m <= 8 ? '夏' : '春秋'
}

export function lookSeasons() {
  const s = S.lSg || curSeason()
  return s === '春秋' ? ['春', '秋'] : [s]
}

export function lookTags() {
  const t = []
  ;(S.lSty || []).forEach((k) =>
    (STY_TAGS[k] || []).forEach((x) => {
      if (!t.includes(x)) t.push(x)
    }),
  )
  return t.length ? t : ['通勤', '休闲', '法式']
}

export function fitSeason(x) {
  const w = lookSeasons()
  return (x.sg || []).some((g) => w.includes(g))
}

export function isNew(x) {
  if (!x.dt) return false
  const d = new Date(x.dt)
  return !isNaN(d) && (Date.now() - d.getTime()) / 86400000 <= 95
}

export const FUNC_RE = /打底|保暖内衣|秋裤|瑜伽裤|安全裤|塑身|衬裙/

export function isFunc(it) {
  if (!it) return false
  return FUNC_RE.test((it.sub || '') + ' ' + (it.n || ''))
}

export function pool() {
  return ITEMS.filter((x) => x.st !== '已淘汰' && x.img)
}

export function compat(x, anchor) {
  if (!anchor) return 0
  let s = 0
  const ac = String(anchor.cl || ''),
    xc = String(x.cl || '')
  if (ac && xc && (ac.includes(xc) || xc.includes(ac))) s += 3
  if (NEUTRAL.some((n) => xc.includes(n))) s += 2
  if (NEUTRAL.some((n) => ac.includes(n)) && !NEUTRAL.some((n) => xc.includes(n))) s += 1
  return s
}

export function pickOne(cats, tags, exclude, anchor) {
  const cands = pool().filter(
    (x) =>
      cats.includes(catOf(x)) &&
      !(exclude && exclude.has(x.i)) &&
      (!isFunc(x) || (anchor && x.i === anchor.i)),
  )
  if (!cands.length) return null
  const scored = cands
    .map((x) => {
      let sc =
        (x.f === 'A 常穿' ? 3 : 0) +
        (x.f === 'B 偶尔' ? 1 : 0) +
        (x.s === '喜欢' ? 2 : 0) +
        (x.s === '不错' ? 1 : 0)
      if (fitSeason(x)) sc += 4
      else sc -= 4
      ;(x.se || []).forEach((g) => {
        if (tags.includes(g)) sc += 2.2
      })
      if (S.lFlags && S.lFlags.layer) {
        if (['外套', '针织', '衬衫', '吊带', '配饰', '围巾', '帽子'].includes(catOf(x))) sc += 2.2
      }
      if (S.lFlags && S.lFlags.rare) {
        sc += (x.w || 0) <= 1 ? 6 : -4
      }
      if (S.lFlags && S.lFlags.newbuy) {
        sc += isNew(x) ? 7 : -3
      }
      sc += compat(x, anchor)
      sc += Math.random() * 2.4
      return { x, sc }
    })
    .sort((a, b) => b.sc - a.sc)
  return scored[0].x
}

export function slotOf(k) {
  k = TAGS.alias[k] || k
  if (SLOTCATS['外套'].includes(k)) return '外套'
  if (SLOTCATS['上装'].includes(k)) return '上装'
  if (SLOTCATS['下装'].includes(k)) return '下装'
  return '配件'
}

export function buildAround(anchor, exclude) {
  const ak = catOf(anchor)
  const slot = slotOf(ak)
  const tags = lookTags().concat(S.anchorTags || [])
  const parts = [{ label: '主角', i: anchor.i, c: anchor.c, n: anchor.n, k: ak, img: anchor.img }]
  ;['外套', '上装', '下装', '配件'].forEach((sl) => {
    if (sl === slot) return
    if (sl === '下装' && subOf(anchor) === '连衣裙') return
    const x = pickOne(SLOTCATS[sl], tags, exclude, anchor)
    if (x) parts.push({ label: sl, ...x, k: catOf(x) })
  })
  return parts
}

export function buildLook(exclude) {
  const tags = lookTags()
  const parts = []
  LAYER.forEach(([label, cats]) => {
    if (label === '下装' && parts.some((p) => p.k === '裙子')) return
    let x = pickOne(cats, tags, exclude)
    if (label === '配件') {
      const shoes = pool().filter((p) => catOf(p) === '鞋' && !(exclude && exclude.has(p.i)))
      if (!shoes.length) x = pickOne(cats, tags, exclude)
    }
    if (x) parts.push({ label, ...x, k: catOf(x) })
  })
  return parts
}

export function renderLook() {
  screen.showLook(S.lsub || 'look')
}
export function renderToday() {
  S.lsub = 'look'
  screen.showLook('look')
}
export function ootdList() {
  const all = allChecks()
  return all.map((c, i) => ({ c, i })).filter((o) => isStar(o.c))
}

export function openOotdDetail(n) {
  const list = ootdList()
  const o = list[n]
  if (!o) return
  const c = o.c
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    ${c.ph ? `<img class="ish" src="${c.ph}" alt="">` : ''}
    <div class="ishmeta"><span>${esc(c.d || '')}${c.sc ? ' · ' + esc(c.sc) : ''}</span><span>OOTD</span></div>
    <div class="ishtext">${esc(c.fe || '（这套只留了照片，没写心得）')}</div>
    ${
      (c.ids || []).length
        ? `<div class="sec-title"><span class="t">这套里的单品</span><span class="m">${c.ids.length} 件</span></div>
      <div class="ishitems">${c.ids
        .map((r) => {
          const it = itemById(r)
          return it
            ? `<div class="ishrow" data-act="item" data-r="${r}">${it.img ? `<img src="${it.img}" alt="">` : `<div class="ph"></div>`}<div class="tx"><b>${esc(it.n)}</b><span>${esc(it.c)} · ${esc(it.b || '品牌未记')}</span></div></div>`
            : ''
        })
        .join('')}</div>`
        : ''
    }
    <div style="display:flex;gap:9px;margin-top:16px">
      <button class="btn ghost" data-act="ootddel" data-n="${n}" style="flex:1;color:#B0806A">从 OOTD 移出</button>
    </div>
    <div style="height:8px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}
export function set_LSTY(value) {
  LSTY = value
}
export function initOutfits() {
  SCENE_STYLE = {
    通勤: ['通勤', '正式', '中性', '休闲'],
    约会: ['法式', '文艺', '中性'],
    居家: ['居家', '休闲'],
    运动: ['运动', '休闲'],
    正式场合: ['正式', '通勤'],
  }

  LSTY = TAGS.styles.filter((s) => s !== '其他')

  STY_TAGS = {
    知性: ['通勤', '正式'],
    千金: ['法式', '度假'],
    休闲: ['休闲', '运动'],
    帅气: ['街头', '中性'],
    复古: ['文艺', '法式'],
    明亮: ['度假', '文艺'],
    清冷: ['中性'],
    温柔: ['法式', '文艺'],
  }

  LAYER = [
    ['外套', ['外套']],
    ['上装', ['T恤', '衬衫', '针织', '吊带']],
    ['下装', ['裤装', '裙子']],
    ['配件', ['包', '配饰']],
  ]

  NEUTRAL = ['黑', '白', '灰', '米', '驼', '棕', '卡其', '裸', '藏青', '咖']

  SLOTCATS = {
    外套: ['外套'],
    上装: ['T恤', '衬衫', '针织', '吊带'],
    下装: ['裤装', '裙子'],
    配件: ['包', '配饰'],
  }
}
