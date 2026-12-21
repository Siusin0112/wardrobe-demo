import { identify } from '../records'
import * as screen from '../screen'
export let BASE_ITEMS
export let NEW_ITEMS
export let CATOVR
export let SUBDEF
export let SUBORD
export let SECOND
export let DEL
export let SEO
export let allItems
export let ITEMS
export let SEED_CHECKS
export let DEFAULT_TAGS
export let TAGS
export let CATS
export let L1
export let SUBRULES
export let SCENES
export let WD
export let S
export let IMG_FALLBACK
export let ANNOT
export let DATEOV
export let LOCAL_CK
export let STARS
export let BASEV

export const cloudMode = true

export const LS_NEW = 'wardrobe_new_v1'

export const LS_DEL = 'wardrobe_del_v1'

export const LS_CAT = 'wardrobe_cat_v1'

export const LS_SUBDEF = 'wardrobe_subdef_v1'

export const LS_SUBORD = 'wardrobe_subord_v1'

export const LS_SECOND = 'wardrobe_second_v1'

export function arr(v) {
  return Array.isArray(v) ? v : v ? [v] : []
}

export function secondOf(rid) {
  return ((itemById(rid) || {}).s2 || []).concat(SECOND[rid] || [])
}

export const LS_SE = 'wardrobe_se_v1'
// Keep archived records available for history and recovery, not for new outfits.
export function updateInventory() {
  if (cloudMode) ITEMS.splice(0, ITEMS.length, ...allItems.filter((x) => !x.del))
}
/* ---------- 全局标签（品类 / 风格 / 场景）--------- */
export const LS_TAGS = 'wardrobe_tags_v1'

export function saveTags() {
  try {
    lsSet(LS_TAGS, TAGS)
  } catch (e) {}
}

export function saveSEO() {
  try {
    lsSet(LS_SE, SEO)
  } catch (e) {}
}

export const RE_DRESS = /连衣裙|吊带裙|背心裙|浴衣|和服|礼服/

export const RE_SHORT = /短裙|短款|短裤裙|42裙|JK/i

export const RE_LONG = /长裙|长款|及踝|马面|大摆|拖地/

export function normCat(k) {
  return k === '裙装' || k === '连衣裙' ? '裙子' : k
}

export function catOf(it) {
  const o = CATOVR[it.i]
  return normCat(o && o.k ? o.k : it.kc || it.k)
}

export function subOf(it) {
  const o = CATOVR[it.i]
  if (o && o.sub) return o.sub
  if (it.sub) return it.sub
  const k = catOf(it),
    n = it.n || ''
  if (k === '裙子') {
    if ((it.kc || it.k) === '连衣裙' || RE_DRESS.test(n)) return '连衣裙'
    if (RE_SHORT.test(n)) return '短裙'
    if (RE_LONG.test(n)) return '长裙'
    return '半裙'
  }
  const rs = SUBRULES[k] || []
  for (const [nn, re] of rs) {
    if (re.test(n)) return nn
  }
  return '其他'
}

export function subNames(k) {
  return (SUBRULES[k] || [])
    .map((r) => r[0])
    .concat(SUBDEF[k] || [], ['其他'])
    .filter((v, i, a) => a.indexOf(v) === i)
}

export const RETIRED = '已淘汰'

export function isRet(it) {
  return it.st === RETIRED
}

export function catCount(c) {
  if (c === '全部') return ITEMS.filter((x) => !isRet(x)).length
  if (c === RETIRED) return ITEMS.filter(isRet).length
  return ITEMS.filter((x) => !isRet(x) && catOf(x) === c).length
}

export function orderedSubNames(k) {
  const base = subNames(k)
  const o = SUBORD[k] || []
  return base.slice().sort((a, b) => {
    const ia = o.indexOf(a),
      ib = o.indexOf(b)
    if (ia < 0 && ib < 0) return 0
    if (ia < 0) return 1
    if (ib < 0) return -1
    return ia - ib
  })
}

export function subList(c) {
  const base = ITEMS.filter((x) => !isRet(x) && (c === '全部' || catOf(x) === c))
  const order = orderedSubNames(c)
  const cnt = {}
  base.forEach((x) => {
    const s = subOf(x)
    cnt[s] = (cnt[s] || 0) + 1
  })
  return order.filter((s) => cnt[s]).map((s) => ({ s, n: cnt[s] }))
}

export const LS_CK = 'wardrobe_checks_v2'

export const LS_AN = 'wardrobe_annot_v1'

export const LS_DT = 'wardrobe_dates_v1'

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function money(n) {
  if (n == null || n === '') return '—'
  const v = Number(n)
  return '¥' + v.toLocaleString('zh-CN', { maximumFractionDigits: v < 100 ? 2 : 0 })
}

export function pad(n) {
  return String(n).padStart(2, '0')
}

export function lsGet(k, d) {
  try {
    const v = JSON.parse(screen.storage.getItem(k))
    return v == null ? d : v
  } catch (e) {
    return d
  }
}

export function lsSet(k, v) {
  try {
    identify(k,v)
    screen.storage.setItem(k, JSON.stringify(v))
    return true
  } catch (e) {
    return false
  }
}
/* 轻提示：内嵌浏览器里 alert/confirm 常常静默失效，改用页面内提示 */
export let TOAST_T = null

export function toast(msg, ms) {
  let el = document.getElementById('toastBox')
  if (!el) {
    el = document.createElement('div')
    el.id = 'toastBox'
    el.className = 'toastbox'
    document.body.appendChild(el)
  }
  el.textContent = msg
  el.classList.add('on')
  clearTimeout(TOAST_T)
  TOAST_T = setTimeout(() => {
    el.classList.remove('on')
  }, ms || 2200)
}

export function todayStr() {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

export const LS_OOTD = 'wardrobe_ootd_v1'

export function ckKey(c) {
  return (c.d || '') + '|' + (c.ids || []).slice().sort().join(',')
}

export function isStar(c) {
  const k = ckKey(c)
  return STARS[k] !== undefined ? !!STARS[k] : !!c.star
}

export function setStar(c, v) {
  STARS[ckKey(c)] = v
  lsSet(LS_OOTD, STARS)
}
/* 真正待同步 = 与表内快照不一致的本地改动（历史上传过的旧记录不算） */
export function pendState() {
  const ids = new Set()
  Object.keys(ANNOT).forEach((i) => {
    const a = ANNOT[i] || {},
      b = BASEV[i]
    if (!b) return
    if (
      (a.s && a.s !== b.s) ||
      (a.f && a.f !== b.f) ||
      (a.fe && a.fe !== b.fe) ||
      (a.st && a.st !== b.st)
    )
      ids.add(i)
  })
  Object.keys(DATEOV).forEach((i) => {
    const b = BASEV[i]
    if (b && DATEOV[i] && DATEOV[i] !== b.dt) ids.add(i)
  })
  const key = (c) => c.d + '|' + (c.ids || []).slice().sort().join(',') + '|' + (c.fe || '')
  const seedKeys = new Set(SEED_CHECKS.map(key))
  const ckPend = LOCAL_CK.filter((c) => !seedKeys.has(key(c)))
  return {
    ids: [...ids],
    ck: ckPend.length,
    ckAll: LOCAL_CK.length,
    newN: NEW_ITEMS.length,
    del: DEL.length,
    annotAll: Object.keys(ANNOT).length,
  }
}

export function pic(it, cls) {
  if (it.img)
    return `<img class="${cls}" src="${esc(it.img)}${cls === 'pic' && it.img.startsWith('/api/wardrobe/images/') ? '?thumb=true' : ''}" alt="${esc(it.c)}" onerror="this.style.opacity=0">`
  return `<div class="${cls} ph"><span>${esc(it.c)}</span></div>`
}

export function itemById(rid) {
  return allItems.find((x) => x.i === rid)
}

export function allChecks() {
  return SEED_CHECKS.concat(LOCAL_CK)
}

export function checkOn(date) {
  return allChecks().filter((c) => c.d === date)
}
export function set_DATEOV(value) {
  DATEOV = value
}
export function set_CATS(value) {
  CATS = value
}
export function initInventory() {
  BASE_ITEMS = []

  NEW_ITEMS = lsGet(LS_NEW, [])

  CATOVR = lsGet(LS_CAT, {})

  SUBDEF = lsGet(LS_SUBDEF, {})

  SUBORD = lsGet(LS_SUBORD, {})

  SECOND = lsGet(LS_SECOND, {})

  DEL = lsGet(LS_DEL, [])

  SEO = lsGet(LS_SE, {})

  allItems = NEW_ITEMS.concat(BASE_ITEMS)

  ITEMS = allItems.slice()

  ITEMS.forEach((x) => {
    x.kc = x.k
    x.k = normCat(x.k)
    if (SEO[x.i]) x.se = SEO[x.i]
    if (DEL.indexOf(x.i) >= 0) x.del = 1
  })

  window.ITEMS = ITEMS

  SEED_CHECKS = []

  DEFAULT_TAGS = {
    cats: ['T恤', '衬衫', '针织', '吊带', '外套', '裤装', '裙子', '鞋', '包', '配饰'],
    styles: [
      '知性',
      '千金',
      '休闲',
      '帅气',
      '复古',
      '明亮',
      '清冷',
      '温柔',
      '少女',
      '文艺',
      '通勤',
      '街头',
      '法式',
      '中性',
      '度假',
      '运动',
      '正式',
      '居家',
      '其他',
    ],
    scenes: [],
    alias: {},
  }

  TAGS = Object.assign({}, DEFAULT_TAGS, lsGet(LS_TAGS, {}))

  TAGS.cats = Array.isArray(TAGS.cats) && TAGS.cats.length ? TAGS.cats : DEFAULT_TAGS.cats.slice()

  TAGS.styles =
    Array.isArray(TAGS.styles) && TAGS.styles.length ? TAGS.styles : DEFAULT_TAGS.styles.slice()

  TAGS.scenes = Array.isArray(TAGS.scenes) ? TAGS.scenes : []

  TAGS.alias = TAGS.alias || {}

  CATS = ['全部'].concat(TAGS.cats)

  L1 = ['外套', '针织', '裤装', '裙子', 'T恤', '衬衫', '吊带', '鞋', '包', '配饰']

  SUBRULES = {
    外套: [
      ['皮衣', /皮/],
      ['羽绒服', /羽绒/],
      ['大衣', /大衣|呢|风衣/],
      ['棉服', /棉服|棉衣|花苞|棉/],
      ['西装', /西装/],
      ['夹克', /夹克|机车|冲锋|机能|防风|bomber/],
      ['马甲', /马甲|背心式/],
      ['防晒衣', /防晒/],
    ],
    针织: [
      ['开衫', /开衫/],
      ['毛衣', /毛衣|套头|针织衫|打底衫|面膜纱/],
      ['针织背心', /背心/],
    ],
    裤装: [
      ['牛仔裤', /牛仔/],
      ['打底裤', /打底|羊毛裤|毛裤/],
      ['工装裤', /工装|机能|伞兵/],
      ['短裤', /短裤/],
      ['阔腿裤', /阔腿|弯刀|超模|聪明裤|喇叭|直筒|烟管/],
      ['西裤', /西装/],
      ['休闲裤', /休闲|速干|冰丝|运动|卫裤|登山/],
    ],
    裙子: [
      ['短裙', /短裙/],
      ['半裙', /半裙/],
      ['长裙', /长裙/],
      ['连衣裙', /连衣裙/],
    ],
    T恤: [
      ['短袖', /短袖/],
      ['长袖', /长袖|罩衫/],
    ],
    衬衫: [
      ['牛仔衬衫', /牛仔/],
      ['丝质', /真丝|缎|醋酸/],
    ],
    吊带: [
      ['针织', /针织/],
      ['丝质', /丝|缎/],
    ],
    鞋: [
      ['靴', /靴/],
      ['单鞋', /单鞋|玛丽珍|乐福/],
      ['运动鞋', /运动|跑|球鞋/],
    ],
  }

  SCENES = ['通勤', '约会', '居家', '运动', '正式场合']

  WD = ['一', '二', '三', '四', '五', '六', '日']

  S = {
    tab: 'wardrobe',
    cat: '全部',
    sub: '全部',
    sort: 'wear',
    q: '',
    picked: [],
    scene: '通勤',
    feel: '',
    inspSg: [],
    inspSty: '',
    inspSty2: '',
    recDate: '',
    pickerCat: '全部',
    pickerSel: [],
    pickerBack: 'record',
    limit: 30,
    nameEdit: null,
    rend: 0,
    lsub: 'look',
    lookMode: 'scene',
    anchor: null,
    anchorWhy: '',
    anchorTags: [],
    spendYear: null,
    spendSel: null,
    open: {},
    inspText: '',
    inspIds: [],
    inspPh: '',
    inspPhs: [],
    inspRep: -1,
    inspSc: '通勤',
    iSg: '全部',
    iSty: '全部',
    iLink: false,
    lSty: [],
    lSg: '',
    lEv: '',
    lFlags: {},
    wE: null,
    wCat: '',
    wCl: '',
    wMt: '',
    wUrl: '',
    wPrice: '',
    wTimes: '',
    wWhy: '',
    dCat: '针织',
    dName: '',
    dPrice: '',
    dTimes: '',
    dPh: '',
    decResult: null,
    ym: { y: new Date().getFullYear(), m: new Date().getMonth() + 1 },
    sel: '',
    fselSes: [],
  }
  /* 任何图片加载失败：换成米色占位卡，不再露破图问号 */
  IMG_FALLBACK =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="#F2EDE6"/><text x="120" y="154" font-size="12" fill="#B7A794" text-anchor="middle" font-family="sans-serif">图片没加载出来</text><text x="120" y="176" font-size="11" fill="#CFC2B1" text-anchor="middle" font-family="sans-serif">重新传一张就好</text></svg>',
    )

  document.addEventListener(
    'error',
    (e) => {
      const t = e.target
      if (t && t.tagName === 'IMG' && !t.dataset.fb) {
        t.dataset.fb = '1'
        t.src = IMG_FALLBACK
      }
    },
    true,
  )

  ANNOT = lsGet(LS_AN, {})

  DATEOV = lsGet(LS_DT, {})

  LOCAL_CK = lsGet(LS_CK, [])

  STARS = lsGet(LS_OOTD, {})

  BASEV = {}

  ITEMS.forEach((it) => {
    BASEV[it.i] = { s: it.s || '', f: it.f || '', fe: it.fe || '', st: it.st || '', dt: it.dt || '' }
  })

  ITEMS.forEach((it) => {
    const a = ANNOT[it.i]
    if (a) {
      if (a.s) it.s = a.s
      if (a.f) it.f = a.f
      if (a.fe) it.fe = a.fe
      if (a.st) it.st = a.st
      if (a.n) it.n = a.n
      if (a.k) it.k = normCat(a.k)
      if (a.sub) it.sub = a.sub
    }
    const d = DATEOV[it.i]
    if (d) it.dt = d
  })
}
