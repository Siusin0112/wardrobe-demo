import { sheetContent } from './sheets.js'
import * as screen from '../screen'
import { FAVICON } from './browse.js'
import { APP_VER } from './plans.js'
import { sheet, mask } from './sheets.js'
import { WISH, DEC } from './wishlist.js'
import { ISTY, set_ISTY, INSP, saveInspStore } from './inspiration.js'
import { LSTY, set_LSTY, SLOTCATS } from './outfits.js'
import {
  ITEMS,
  S,
  CATS,
  set_CATS,
  TAGS,
  allChecks,
  LOCAL_CK,
  CATOVR,
  lsSet,
  LS_CAT,
  SEO,
  saveSEO,
  LS_CK,
  esc,
  catOf,
  pad,
  itemById,
  pendState,
  isRet,
  pic,
  money,
  cloudMode,
} from './inventory.js'
export let QUAD_NAME

export function quadOf(x) {
  if (x.st === '已淘汰') return null
  const hi = x.f === 'A 常穿' || x.f === 'B 偶尔'
  const lo = x.f === 'C 很少' || x.f === 'D 没穿'
  if (x.s === '后悔') return 'c'
  if (x.s === '喜欢') return hi ? 'a' : 'd'
  if (x.s === '不错' || x.s === '一般') return hi || lo ? 'b' : null
  return null
}

export function quadCount() {
  const q = { a: 0, b: 0, c: 0, d: 0 }
  ITEMS.forEach((x) => {
    const k = quadOf(x)
    if (k) q[k]++
  })
  return q
}

export function sgArr(x) {
  const v = x && x.sg
  if (!v) return []
  if (Array.isArray(v)) return v.filter(Boolean)
  return String(v)
    .split('')
    .filter((g) => '春夏秋冬'.includes(g))
}

export function seSel() {
  return S.fselSes || []
}

export function sgHit(x) {
  const w = seSel()
  return !w.length || sgArr(x).some((g) => w.includes(g))
}

export function tagList() {
  const ss = S.fselS,
    ff = S.fselF
  return ITEMS.filter(
    (x) => x.st !== '已淘汰' && (!ss || x.s === ss) && (!ff || x.f === ff) && sgHit(x),
  ).sort((a, b) => (b.w || 0) - (a.w || 0) || (b.p || 0) - (a.p || 0))
}

export function fmtMoney(v) {
  if (!v) return '0'
  if (v >= 10000) return (v / 10000).toFixed(1).replace('.0', '') + '万'
  if (v >= 1000) return (v / 1000).toFixed(1).replace('.0', '') + 'k'
  return String(Math.round(v))
}

export function spendBars() {
  const years = [...new Set(ITEMS.filter((x) => x.dt).map((x) => x.dt.slice(0, 4)))].sort()
  const y = S.spendYear
  let bars = []
  if (y === 'ALL') {
    bars = years.map((yy) => {
      const arr = ITEMS.filter((x) => x.dt && x.dt.slice(0, 4) === yy)
      return {
        label: yy.slice(2),
        amount: arr.reduce((s, x) => s + (x.p || 0), 0),
        count: arr.length,
        key: yy,
      }
    })
  } else {
    bars = Array.from({ length: 12 }, (_, i) => {
      const arr = ITEMS.filter(
        (x) => x.dt && x.dt.slice(0, 4) === y && Number(x.dt.slice(5, 7)) === i + 1,
      )
      return {
        label: String(i + 1),
        amount: arr.reduce((s, x) => s + (x.p || 0), 0),
        count: arr.length,
        key: i + 1,
      }
    })
  }
  return { years, bars }
}

export function monthItems() {
  const y = S.spendYear,
    m = S.spendSel
  if (y === 'ALL' || !m) return []
  return ITEMS.filter((x) => x.dt && x.dt.slice(0, 4) === y && Number(x.dt.slice(5, 7)) === m).sort(
    (a, b) => b.dt.localeCompare(a.dt),
  )
}
/* ---------- 标签管理 ---------- */
export function syncTags() {
  set_CATS(['全部'].concat(TAGS.cats))
  set_LSTY(TAGS.styles.filter((x) => x !== '其他'))
  set_ISTY(TAGS.styles.slice())
}

export function scenePool() {
  const p = TAGS.scenes.slice()
  INSP.forEach((x) => {
    if (x.sc && p.indexOf(x.sc) < 0) p.push(x.sc)
  })
  allChecks().forEach((c) => {
    if (c.sc && p.indexOf(c.sc) < 0) p.push(c.sc)
  })
  return p
}

export function tagGroup(g) {
  return g === 'cats' ? TAGS.cats : g === 'styles' ? TAGS.styles : scenePool()
}

export function refCount(g, name) {
  if (g === 'cats') {
    return ITEMS.filter((x) => x.k === name).length + WISH.filter((w) => w.cat === name).length
  }
  if (g === 'styles') {
    return (
      ITEMS.filter((x) => (x.se || []).includes(name)).length +
      INSP.filter((x) => x.sty === name || x.sty2 === name).length
    )
  }
  return INSP.filter((x) => x.sc === name).length + LOCAL_CK.filter((c) => c.sc === name).length
}

export function tagOrphans(g) {
  const known = new Set(tagGroup(g))
  const used = new Set()
  if (g === 'cats') {
    ITEMS.forEach((x) => x.k && used.add(x.k))
    WISH.forEach((w) => w.cat && used.add(w.cat))
  } else if (g === 'styles') {
    ITEMS.forEach((x) => (x.se || []).forEach((v) => used.add(v)))
    INSP.forEach((x) => {
      if (x.sty) used.add(x.sty)
      if (x.sty2) used.add(x.sty2)
    })
  } else {
    INSP.forEach((x) => x.sc && used.add(x.sc))
    LOCAL_CK.forEach((c) => c.sc && used.add(c.sc))
  }
  return [...used].filter((v) => !known.has(v))
}

export function applyRename(g, oldName, newName) {
  if (g === 'cats') {
    if (SLOTCATS[oldName] === undefined) {
      const core = TAGS.alias[oldName]
      const alias = Object.assign({}, TAGS.alias, { [newName]: core || oldName })
      TAGS.alias = alias
    }
    ITEMS.forEach((x) => {
      if (x.k === oldName) {
        CATOVR[x.i] = Object.assign({}, CATOVR[x.i] || {}, { k: newName })
        x.k = newName
      }
    })
    lsSet(LS_CAT, CATOVR)
    WISH.forEach((w) => {
      if (w.cat === oldName) w.cat = newName
    })
    DEC.forEach((d) => {
      if (d.cat === oldName) d.cat = newName
    })
    TAGS.cats = TAGS.cats.map((v) => (v === oldName ? newName : v))
    if (S.wCat === oldName) S.wCat = newName
    if (S.addCat === oldName) S.addCat = newName
    if (S.pickerCat === oldName) S.pickerCat = '全部'
  } else if (g === 'styles') {
    ITEMS.forEach((x) => {
      if ((x.se || []).includes(oldName)) {
        x.se = x.se.map((v) => (v === oldName ? newName : v))
        SEO[x.i] = x.se.slice()
      }
    })
    saveSEO()
    INSP.forEach((x) => {
      if (x.sty === oldName) x.sty = newName
      if (x.sty2 === oldName) x.sty2 = newName
    })
    saveInspStore()
    TAGS.styles = TAGS.styles.map((v) => (v === oldName ? newName : v))
    if (S.iSty === oldName) S.iSty = newName
    if (S.inspSty === oldName) S.inspSty = newName
    if (S.inspSty2 === oldName) S.inspSty2 = newName
    if (Array.isArray(S.lSty)) S.lSty = S.lSty.map((v) => (v === oldName ? newName : v))
  } else {
    INSP.forEach((x) => {
      if (x.sc === oldName) x.sc = newName
    })
    saveInspStore()
    LOCAL_CK.forEach((c) => {
      if (c.sc === oldName) c.sc = newName
    })
    lsSet(LS_CK, LOCAL_CK)
    TAGS.scenes = scenePool()
      .map((v) => (v === oldName ? newName : v))
      .filter((v, k, arr) => arr.indexOf(v) === k)
    if (S.inspSc === oldName) S.inspSc = newName
  }
}

export function renderTags() {
  const G = [
    ['cats', '品类', '衣橱筛选 / 待购 / 灵感选品共用'],
    ['styles', '风格', '灵感 / 今日搭配 / 单品共用一套'],
    ['scenes', '场景', '灵感与打卡里的场合'],
  ]
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">标签管理</span><span class="m">改一次，全 App 跟着变</span></div>
    <div class="hint" style="margin:0 0 12px">改名会连带替换已有条目；删掉只是从词表里拿下，不会删条目。</div>
    ${G.map(([g, title, sub]) => {
      const list = tagGroup(g),
        orph = tagOrphans(g)
      return `<div class="tgsec">
        <div class="tghead"><b>${title}</b><em>${list.length} 个 · ${sub}</em></div>
        ${list
          .map((name) => {
            const ed = S.tgEdit && S.tgEdit.g === g && S.tgEdit.n === name
            if (ed)
              return `<div class="trow editing">
            <input id="tgEditIn" value="${esc(name)}" placeholder="新名字">
            <button data-act="tgsave" data-g="${g}" data-n="${esc(name)}">存</button>
            <button data-act="tgcancel" class="d">取消</button>
          </div>`
            return `<div class="trow">
          <span>${esc(name)}</span><em>${refCount(g, name) ? refCount(g, name) + ' 条在用' : '没在用'}</em>
          <button data-act="tgren" data-g="${g}" data-n="${esc(name)}">改名</button>
          <button data-act="tgdel" data-g="${g}" data-n="${esc(name)}" class="d">删</button>
        </div>`
          })
          .join('')}
        ${orph.length ? `<div class="tgorph"><span>未收录（旧值）：</span>${orph.map((v) => `<button data-act="tgkeep" data-g="${g}" data-n="${esc(v)}">${esc(v)} ＋</button>`).join('')}</div>` : ''}
        <div class="tgadd"><input id="tg_${g}" placeholder="新增一个${title}"><button data-act="tgadd" data-g="${g}">加</button></div>
      </div>`
    }).join('')}
    <button class="btn" data-act="close" style="margin-top:6px">完成</button>
    <div style="height:8px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function closetStructHTML() {
  const live = ITEMS.filter((x) => x.st !== '已淘汰')
  const ROWS = [
    ['外套', (it) => catOf(it) === '外套'],
    ['上装', (it) => ['T恤', '衬衫', '针织', '吊带'].includes(catOf(it))],
    ['裤装', (it) => catOf(it) === '裤装'],
    ['裙装', (it) => catOf(it) === '裙子'],
    ['配饰包鞋', (it) => ['配饰', '包', '鞋'].includes(catOf(it))],
  ]
  const COLS = [
    ['冬', '冬'],
    ['春秋', '春秋'],
    ['夏', '夏'],
    ['未标', '没标'],
  ]
  const hit = (it, c) => {
    const g = sgArr(it)
    if (c === '未标') return !g.length
    if (c === '春秋') return g.includes('春') || g.includes('秋')
    return g.includes(c)
  }
  const cellItems = (f, c) => live.filter((it) => f(it) && hit(it, c))
  const m = {},
    tot = {}
  ROWS.forEach(([rn, f]) => {
    m[rn] = {}
    const list = live.filter(f)
    tot[rn] = list.length
    COLS.forEach(([c]) => {
      m[rn][c] = cellItems(f, c).length
    })
  })
  const maxCell = Math.max(1, ...ROWS.flatMap(([rn]) => COLS.map(([c]) => m[rn][c])))
  const cur = S.stCell || ''
  const cell = (rn, c, v, f) => {
    const key = rn + '|' + c
    const on = cur === key
    const style = v
      ? ` style="background:rgba(141,156,127,${(0.06 + 0.34 * Math.min(1, v / maxCell)).toFixed(2)})"`
      : ''
    return `<td class="n${v ? '' : ' zero'}${on ? ' sel' : ''}" data-act="stcell" data-c="${rn}" data-s="${c}"${style}>${v || '·'}</td>`
  }
  const w = (rn) => m[rn]['冬'] || 0
  const seasonSum = (c) => ROWS.reduce((t, [rn]) => t + (m[rn][c] || 0), 0)
  const winterN = seasonSum('冬'),
    springN = seasonSum('春秋'),
    summerN = seasonSum('夏')
  const tips = []
  const wUp = w('上装'),
    wPn = w('裤装'),
    wSk = w('裙装'),
    wCoat = w('外套')
  tips.push(
    `能穿在冬天的 ${winterN} 件，春秋 ${springN} 件，夏天 ${summerN} 件${winterN && springN && winterN < springN * 0.7 ? '——冬天最长，可穿的反倒最少' : ''}。`,
  )
  if (wUp && wPn + wSk && wUp >= (wPn + wSk) * 1.5)
    tips.push(
      `冬天上身 <b>${wUp}</b> 件、下身只有 <b>${wPn + wSk}</b> 件（裤 ${wPn} / 裙 ${wSk}），早上容易卡在配下半身。`,
    )
  else if (wPn + wSk && wUp && wPn + wSk >= wUp * 1.5)
    tips.push(`冬天下身 <b>${wPn + wSk}</b> 件、上装只有 <b>${wUp}</b> 件，下面比上面多太多。`)
  if (wPn && wSk && (wPn >= wSk * 3 || wSk >= wPn * 3))
    tips.push(
      wPn >= wSk * 3
        ? `冬天裤装 <b>${wPn}</b> 件、裙装只有 <b>${wSk}</b> 件，想换风格没得换。`
        : `冬天裙装 <b>${wSk}</b> 件、裤装只有 <b>${wPn}</b> 件，通勤天会不够用。`,
    )
  const thin = ROWS.filter(([rn]) => rn !== '配饰包鞋')
    .map(([rn]) => [rn, m[rn]['冬'] || 0])
    .filter(([rn, v]) => v > 0 && v <= 3)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 2)
  if (thin.length)
    tips.push(
      `冬天最薄的是 ${thin.map(([rn, v]) => `<b>${rn} ${v}</b> 件`).join('、')}，到月中就开始循环。`,
    )
  if (tot['配饰包鞋'] && tot['配饰包鞋'] < 12)
    tips.push(`配饰和鞋只录了 <b>${tot['配饰包鞋']}</b> 件，这一块数据不全，搭配里补不上收尾。`)
  const noSg = live.filter((x) => !sgArr(x).length).length
  if (noSg) tips.push(`另有 <b>${noSg}</b> 件没标季节，不进上面任何一格，结构判断会偏。`)

  let pickHTML = ''
  if (cur) {
    const [cr, cs] = cur.split('|')
    const rowDef = ROWS.find(([rn]) => rn === cr)
    if (rowDef) {
      const list = cellItems(rowDef[1], cs)
      const label = (cs === '未标' ? '没标季节' : cs) + ' × ' + cr
      pickHTML =
        `<div class="stcellhead"><b>${label}</b> · ${list.length} 件</div>` +
        (list.length
          ? `<div class="stlist">${list.map((it) => `<div class="si" data-act="item" data-r="${it.i}"><img src="${it.img}" alt=""><b>${esc(it.c)}</b></div>`).join('')}</div>`
          : `<div class="hint">这一格是空的。</div>`)
    }
  }

  return `<div class="struct"><div class="strucwrap"><table class="struc">
    <tr><th class="rl">品类</th>${COLS.map(([, t]) => `<th>${t}</th>`).join('')}<th>合计</th></tr>
    ${ROWS.map(([rn, f]) => `<tr><th class="rl">${rn}</th>${COLS.map(([c]) => cell(rn, c, m[rn][c], f)).join('')}<td class="tot"><b>${tot[rn]}</b></td></tr>`).join('')}
  </table></div>
  <div class="sthint">点任意一格，看这一格具体是哪些衣服。</div>
  ${pickHTML}
  ${tips.length ? `<p class="sinsight">${tips.slice(0, 3).join('<br>')}</p>` : ''}
  </div>`
}

export function renderMe() {
  const { years, bars } = spendBars()
  const max = Math.max(1, ...bars.map((b) => b.amount))
  const inYear =
    S.spendYear === 'ALL'
      ? ITEMS.filter((x) => x.dt)
      : ITEMS.filter((x) => x.dt && x.dt.slice(0, 4) === S.spendYear)
  const sum = inYear.reduce((total, it) => total + (it.p || 0), 0)
  const cnt = inYear.length
  const partial = S.spendYear === 'ALL' ? 0 : inYear.filter((it) => it.dt.length === 4).length
  const noDate = ITEMS.length - ITEMS.filter((x) => x.dt).length
  const list = monthItems()
  const q = quadCount()
  const ann = ITEMS.filter((x) => x.s || x.f).length
  const catCount = {}
  ITEMS.forEach((x) => {
    if (x.k) catCount[x.k] = (catCount[x.k] || 0) + 1
  })
  const maxCat = Math.max(...Object.values(catCount))
  const cats = Object.entries(catCount).sort((a, b) => b[1] - a[1])
  const dead = ITEMS.filter((x) => x.st === '已淘汰')
  const cut = (() => {
    const d = new Date(Date.now() - 90 * 864e5)
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  })()
  const recent = {}
  allChecks()
    .filter((c) => c.d >= cut)
    .forEach((c) =>
      (c.ids || []).forEach((r) => {
        recent[r] = (recent[r] || 0) + 1
      }),
    )
  const byCat = {}
  Object.entries(recent)
    .sort((a, b) => b[1] - a[1])
    .forEach(([r, n]) => {
      const it = itemById(r)
      if (!it) return
      ;(byCat[it.k] = byCat[it.k] || []).push({ it, n })
    })
  const wearCats = Object.keys(byCat).sort(
    (a, b) =>
      byCat[b].reduce((s, x) => s + x.n, 0) - byCat[a].reduce((s, x) => s + x.n, 0) ||
      byCat[b].length - byCat[a].length,
  )
  const wearCat = S.wearCat && byCat[S.wearCat] ? S.wearCat : wearCats[0] || ''
  const recentList = (byCat[wearCat] || []).slice(0, 10)
  const PS = pendState()
  const pend = PS.ids.length + PS.ck + PS.newN + PS.del
  const open = S.open || {}
  const fold = (k, title, meta, body) => `
    <div class="fold${open[k] ? ' open' : ''}" data-act="fold" data-k="${k}"><span class="ft">${title}</span><span class="fm">${meta}</span><i class="fv">›</i></div>
    ${open[k] ? `<div class="foldbody">${body}</div>` : ''}`

  screen.account.value = {
    active: ITEMS.filter(x => !isRet(x)).length,
    loved: ITEMS.filter(x => !isRet(x) && x.s === '喜欢').length,
    days: new Set(allChecks().map(c => c.d)).size,
    version: APP_VER,
    year: S.spendYear,
    month: S.spendSel,
    years,
    bars: bars.map((b) => ({ ...b, summary: b.amount ? fmtMoney(b.amount) : '' })),
    max,
    sum,
    count: cnt,
    partial,
    noDate,
    items: list,
    analysis: `

    <div class="sec-title"><span class="t">衣柜结构</span><span class="m">季节 × 品类</span></div>
    ${closetStructHTML()}
    <div class="sec-title"><span class="t">风格分析</span><span class="m">在库 ${ITEMS.filter((x) => !isRet(x)).length} 件</span></div>
    <div class="foldtitle">最近常穿 · 近 3 个月</div>
    ${
      wearCats.length
        ? `<div class="chips wchips" style="padding:0 0 10px">${wearCats
            .map(
              (c) =>
                `<button class="chip${wearCat === c ? ' on' : ''}" data-act="wcat" data-c="${esc(c)}"><span>${esc(c)} ${byCat[c].length}</span></button>`,
            )
            .join('')}</div>
      <div class="rlist">${recentList.map((x) => `<div class="t5" data-act="item" data-r="${x.it.i}">${pic(x.it, '')}<div class="tx"><b>${esc(x.it.n)}</b><span>${esc(x.it.c)} · ${esc(x.it.b || '—')}</span></div><span class="n">${x.n} 次</span>${x.it.s === '喜欢' ? FAVICON : ''}</div>`).join('')}</div>
      ${byCat[wearCat].length > 10 ? `<div class="hint">这个品类只显示最常穿的前 10 件。</div>` : ''}`
        : `<div class="hint">近 3 个月还没有打卡记录，去「日历」记一套就有了。</div>`
    }
    <div style="height:12px"></div>
    <div class="sec-title"><span class="t">设置</span><span class="m">全局生效</span></div>
    <div class="setrow" data-act="tagsopen"><div><b>标签管理</b><span>品类 · 风格 · 场景，改一次全 App 跟着变</span></div><i>›</i></div>
    ${fold(
      'quad',
      '按标签找 / 看结构',
      '满意度 × 频次 × 季节',
      `
      <div class="fql">满意度</div>
      <div class="chips" style="padding:0 0 12px">${['', '喜欢', '不错', '一般', '后悔']
        .map(
          (v) =>
            `<button class="chip${S.fselS === v ? ' on' : ''}" data-act="fs" data-v="${v}"><span>${v || '全部'}</span></button>`,
        )
        .join('')}</div>
      <div class="fql">频次</div>
      <div class="chips" style="padding:0 0 12px">${[
        ['', '全部'],
        ['A 常穿', 'A 常穿'],
        ['B 偶尔', 'B 偶尔'],
        ['C 很少', 'C 很少'],
        ['D 没穿', 'D 没穿'],
      ]
        .map(
          ([v, t]) =>
            `<button class="chip${S.fselF === v ? ' on' : ''}" data-act="ff" data-v="${v}"><span>${t}</span></button>`,
        )
        .join('')}</div>
      <div class="fql">季节<span class="fqh">可多选</span></div>
      <div class="chips" style="padding:0 0 12px">
        <button class="chip${!seSel().length ? ' on' : ''}" data-act="fse" data-v=""><span>全部</span></button>
        ${['春', '夏', '秋', '冬']
          .map(
            (v) =>
              `<button class="chip${seSel().includes(v) ? ' on' : ''}" data-act="fse" data-v="${v}"><span>${v}</span></button>`,
          )
          .join('')}</div>
      ${(() => {
        const scope = ITEMS.filter((x) => x.st !== '已淘汰' && sgHit(x))
        const list = tagList()
        const sum = list.reduce((t, x) => t + (x.p || 0), 0)
        const worn = list.reduce((t, x) => t + (Number(x.w) || 0), 0)
        const seLbl = seSel().length ? seSel().join('+') : ''
        const ttl = (S.fselS || '全部') + (S.fselF ? ' · ' + S.fselF : '') + (seLbl ? ' · ' + seLbl : '')
        const SS = ['喜欢', '不错', '一般', '后悔']
        const FF = [
          ['A 常穿', '常穿'],
          ['B 偶尔', '偶尔'],
          ['C 很少', '很少'],
          ['D 没穿', '没穿'],
        ]
        const cell = (s, f) => {
          let n = 0,
            p = 0
          scope.forEach((x) => {
            if ((x.s || '未标') === s && (x.f || '未标') === f) {
              n++
              p += x.p || 0
            }
          })
          return { n, p }
        }
        const rows = SS.concat(scope.some((x) => !SS.includes(x.s || '未标')) ? ['未标'] : [])
        const cols = FF.concat(
          scope.some((x) => !FF.some(([v]) => (x.f || '未标') === v)) ? [['未标', '未标']] : [],
        )
        const rowVals = (r) =>
          cols.reduce(
            (t, [c]) => {
              const v = cell(r, c)
              return { n: t.n + v.n, p: t.p + v.p }
            },
            { n: 0, p: 0 },
          )
        let mx = 1
        rows.forEach((r) => {
          const v = rowVals(r)
          if (v.p > mx) mx = v.p
        })
        const heat = (p) =>
          !p
            ? 'background:#F5F3EC'
            : `background:rgba(141,156,127,${(0.08 + 0.5 * Math.min(1, p / mx)).toFixed(2)})`
        const xing = {
          喜欢: '#8D9C7F',
          不错: '#A9B79C',
          一般: '#C9BCA0',
          后悔: '#B98C63',
          未标: '#9AA0A6',
        }
        const scopeSum = scope.reduce((t, x) => t + (x.p || 0), 0)
        const noseason = seSel().length
          ? ITEMS.filter((x) => x.st !== '已淘汰' && !sgArr(x).length).length
          : 0
        return `
        <div class="qhead"><b>${ttl}</b><span>${list.length} 件 · ${money(sum)} · 穿过 ${worn} 次</span></div>
        <div class="mtxcap">结构（${seSel().length ? seSel().join('+') + '季' : '全部季节'} · ${scope.length} 件 · ${money(scopeSum)}）　A 常穿 / B 偶尔 / C 很少 / D 没穿</div>
        <div class="mtxwrap"><table class="mtx">
          <tr><th class="rl">满意 / 频次</th>${cols.map(([, t]) => `<th>${t}</th>`).join('')}<th class="tot">合计</th></tr>
          ${rows
            .map((r) => {
              const rv = rowVals(r)
              return `<tr><th class="rl${S.fselS === r ? ' on' : ''}">${r}</th>
            ${cols
              .map(([c]) => {
                const v = cell(r, c)
                const on = S.fselS === r && S.fselF === c
                return `<td style="${heat(v.p)}" class="c${on ? ' on' : ''}${S.fselS === r ? ' r' : ''}${S.fselF === c ? ' f' : ''}" data-act="mtx" data-s="${r}" data-f="${c}"><div class="mcell"><b>${v.n || '0'}</b><span>${v.n ? money(Math.round(v.p)) : '—'}</span></div></td>`
              })
              .join('')}
            <td class="tot" data-act="mtx" data-s="${r}" data-f=""><div class="mcell"><b>${rv.n}</b><span>${money(Math.round(rv.p))}</span></div></td></tr>`
            })
            .join('')}
        </table></div>
        <div class="mbars">
          ${rows
            .map((r) => {
              const rv = rowVals(r)
              return `<div class="mbar" data-act="mtx" data-s="${r}" data-f=""><span class="lb">${r}</span><span class="tr"><i style="width:${Math.round((rv.p / (scopeSum || 1)) * 100)}%;background:${xing[r]}"></i></span><span class="vl">${rv.n} 件 ${money(Math.round(rv.p))}</span></div>`
            })
            .join('')}
        </div>
        ${S.fselS || S.fselF || seSel().length ? `<div class="qlink"><b>${esc(S.fselS || '全部满意度')}${S.fselF ? ' · ' + esc(S.fselF) : ''}${seSel().length ? ' · ' + esc(seSel().join('+')) : ''}</b><span>${list.length} 件</span><button data-act="fclear">清除</button></div>` : ''}
        <div class="hint" style="margin:8px 0 10px">格子可以直接点，点哪块下面就列哪块的衣服。色块越深＝这块压的钱越多，格子内是件数和合计金额；结构只看季节，已淘汰不计。明细列表按上面三个标签筛，按穿着次数排序。${noseason ? `另有 ${noseason} 件没标季节，选季节时不计。` : ''}</div>
        ${
          list.length
            ? `<div class="rlist">${list.map((x) => `<div class="t5" data-act="item" data-r="${x.i}">${pic(x, '')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.c)} · ${esc(x.f || '未标频次')} · ${esc(x.s || '未标满意度')} · ${money(x.p)}</span></div><span class="n">${x.w || 0} 次</span>${x.s === '喜欢' ? FAVICON : ''}</div>`).join('')}</div>`
            : `<div class="hint">这个组合下没有衣服。</div>`
        }`
      })()}
      <div class="pend" style="margin-top:10px"><div class="ph-row"><div><b>${ann < ITEMS.length ? '还有 ' + (ITEMS.length - ann) + ' 件没标注' : '全部标完了'}</b><span style="display:block;font-size:10.5px;color:#8E9187;margin-top:4px">一件两下</span></div>
      <button class="mini" data-act="annot">开始标注</button></div></div>`,
    )}
    ${fold(
      'dead',
      '已淘汰',
      dead.length + ' 件',
      (() => {
        if (!dead.length) return '<div class="hint">没有淘汰的衣服。</div>'
        const byK = {},
          byF = {}
        dead.forEach((x) => {
          byK[x.k] = (byK[x.k] || 0) + 1
          const f = (x.fa || '未填').trim() || '未填'
          byF[f] = (byF[f] || 0) + 1
        })
        const ks = Object.entries(byK).sort((a, b) => b[1] - a[1])
        const fs = Object.entries(byF).sort((a, b) => b[1] - a[1])
        const sum = dead.reduce((t, x) => t + (x.p || 0), 0)
        const now = Date.now()
        const ms = dead.filter((x) => x.dt).map((x) => (now - new Date(x.dt).getTime()) / (864e5 * 30.4))
        const am = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null
        const worn = dead.reduce((t, x) => t + (x.w || 0), 0)
        const topK = ks[0],
          topF = fs[0]
        const say = `淘汰集中在 ${topK[0]}（${Math.round((topK[1] / dead.length) * 100)}%），主要是${fs
          .slice(0, 2)
          .map(([k, v]) => k + ' ' + v + ' 件')
          .join('、')}。下次买 ${topK[0]}，先想清楚场景和面料。`
        return `
      <div class="dan">
        <div class="ds"><b>${dead.length}</b><span>淘汰件数</span></div>
        <div class="ds"><b>${money(Math.round(sum))}</b><span>花掉的钱</span></div>
        <div class="ds"><b>${money(Math.round(sum / dead.length))}</b><span>均价</span></div>
      </div>
      <div class="dbar">${ks
        .slice(0, 4)
        .map(
          ([k, v]) =>
            `<div class="dl"><span>${esc(k)}</span><i style="width:${Math.round((v / ks[0][1]) * 100)}%"></i><b>${v}</b></div>`,
        )
        .join('')}</div>
      <div class="dline">原因 · ${fs.map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</div>
      <div class="dline">${worn ? `淘汰前一共只穿了 ${worn} 次` : '几乎都是买了没穿过'}${am != null ? ` · 买入到现在平均 ${am} 个月` : ''}</div>
      <p class="dsum">${esc(say)}</p>
      <div class="rhead">明细</div>
      ${dead.map((x) => `<div class="t5" data-act="item" data-r="${x.i}">${pic(x, '')}<div class="tx"><b>${esc(x.n)}</b><span>${esc(x.fa || '—')} · ${money(x.p)}</span></div></div>`).join('')}`
      })(),
    )}

    <div class="note">${cloudMode ? '修改会自动同步到当前账号。其他设备有更新时，点同步提示刷新。' : '数据保存在当前浏览器，换设备前请导出完整备份。'}</div>
    <div style="height:8px"></div>`,
  }
}
export function initAnalysis() {
  QUAD_NAME = { a: '喜欢 · 常穿', b: '还行 · 在穿', c: '后悔 · 常穿', d: '喜欢 · 没穿' }
}
