import { sheetContent } from './sheets.js'
import { setTab } from './actions.js'
import { openPicker, renderPicker } from './picker.js'
import { INSP } from './inspiration.js'
import { ootdList, pool, isFunc, compat, slotOf } from './outfits.js'
import { sheet, mask, closeSheet, openSheet } from './sheets.js'
import { renderCal } from './calendar'
import { lsGet, lsSet, pad, WD, S, todayStr, itemById, checkOn, pic, esc, toast } from './inventory.js'
export let PLAN
export let LOOKS
export let PSTY
export let WX
export let PLAN_BAN
export let SLOTORDER

export const LS_PLAN = 'wardrobe_plan_v1'

export const LS_LOOKS = 'wardrobe_looks_v1'

export function savePlanAll() {
  return lsSet(LS_PLAN, PLAN)
}

export function saveLooks() {
  return lsSet(LS_LOOKS, LOOKS)
}

export function planOf(d) {
  return PLAN[d] || null
}

export function dstrOf(dt) {
  return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate())
}

export function planDates(n) {
  const t = new Date()
  t.setHours(12, 0, 0, 0)
  const a = []
  for (let i = 0; i < n; i++) a.push(dstrOf(new Date(t.getTime() + i * 86400000)))
  return a
}

export function wdOf(ds) {
  return WD[(new Date(ds + 'T12:00:00').getDay() + 6) % 7]
}

export function planSgOf(ds) {
  const m = Number(ds.slice(5, 7))
  return m >= 11 || m <= 2 ? '冬' : m >= 6 && m <= 8 ? '夏' : '春秋'
}

export function planSeasons(ds) {
  const s = planSgOf(ds)
  return s === '春秋' ? ['春', '秋'] : [s]
}

export function wxText(c) {
  if (c == null) return ''
  if (c === 0) return '晴'
  if (c <= 3) return '多云'
  if (c === 45 || c === 48) return '雾'
  if (c >= 51 && c <= 67) return '有雨'
  if (c >= 71 && c <= 77) return '有雪'
  if (c >= 80 && c <= 82) return '阵雨'
  if (c >= 95) return '雷阵雨'
  return '阴'
}

export function coldOf(ds) {
  const w = WX.byDate[ds]
  if (w) return w.max <= 16 || w.min <= 9
  return planSgOf(ds) === '冬'
}
/* 天气取自 open-meteo，免费无需 key。换成你所在城市只要改这三行 */
export const WX_CITY = '上海'

export const WX_LAT = 31.2304

export const WX_LON = 121.4737

export const WX_TZ = 'Asia%2FShanghai'

export function loadWx() {
  if (WX.ready || WX.loading || WX.err) return
  WX.loading = true
  const u =
    'https://api.open-meteo.com/v1/forecast?latitude=' +
    WX_LAT +
    '&longitude=' +
    WX_LON +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&timezone=' +
    WX_TZ +
    '&forecast_days=8'
  fetch(u, { cache: 'no-store' })
    .then((r) => r.json())
    .then((j) => {
      const d = (j && j.daily) || {}
      ;(d.time || []).forEach((t, i) => {
        WX.byDate[t] = {
          max: Math.round(d.temperature_2m_max[i]),
          min: Math.round(d.temperature_2m_min[i]),
          code: d.weather_code[i],
          wind: Math.round(d.wind_speed_10m_max[i] || 0),
        }
      })
      WX.ready = true
      WX.loading = false
      afterWx()
    })
    .catch(() => {
      WX.err = true
      WX.loading = false
      afterWx()
    })
}

export function afterWx() {
  if (S.tab === 'cal') renderCal()
  if (S.planDate && sheet.classList.contains('on')) renderPlan()
}
/* ===== 排期记忆：过去一周穿过什么，用来错开重复 ===== */
export const APP_VER = 'demo · 2026-12'

export const PLAN_LOOKBACK = 7
/* 本次会话已出过的套，避免连点“换一套”来回跳 */
export let PLAN_MEM = null

export function dayGap(a, b) {
  const t1 = new Date(a + 'T00:00:00').getTime(),
    t2 = new Date(b + 'T00:00:00').getTime()
  return Math.round((t1 - t2) / 864e5)
}

export function planMemory(ds) {
  const cur = ds || S.planDate || todayStr()
  const sets = [],
    wear = {},
    seenAt = {}
  const add = (ids, d) => {
    const v = (ids || []).filter((i) => itemById(i))
    if (!v.length) return
    /* 只排了一件的日子也算穿过：只进冷却，不当作“一整套” */
    v.forEach((i) => {
      wear[i] = (wear[i] || 0) + 1
      seenAt[i] = Math.max(seenAt[i] || 0, 99 - (dayGap(cur, d) || 0))
    })
    if (v.length >= 2) sets.push(v)
  }
  Object.keys(PLAN || {}).forEach((d) => {
    const g = dayGap(cur, d)
    if (g >= 0 && g <= PLAN_LOOKBACK) add((PLAN[d] || {}).ids, d)
  })
  try {
    ootdList().forEach((o) => {
      const c = o.c || {}
      const d = c.d || c.date || ''
      if (!d) return
      const g = dayGap(cur, d)
      if (g >= 0 && g <= PLAN_LOOKBACK) add(c.ids, d)
    })
  } catch (e) {}
  const hot = {}
  sets.slice(-2).forEach((x) =>
    x.forEach((i) => {
      hot[i] = 1
    }),
  )
  return { sets, wear, hot, cur }
}

export function planMem() {
  if (!PLAN_MEM) PLAN_MEM = planMemory()
  return PLAN_MEM
}

export function planTop(cats, tags, used, anchor, rare, n) {
  const sg = planSeasons(S.planDate || todayStr())
  let cands = pool().filter((x) => cats.includes(x.k) && !isFunc(x) && !(used && used.has(x.i)))
  if (!cands.length) cands = pool().filter((x) => cats.includes(x.k) && !isFunc(x))
  if (!cands.length) cands = pool().filter((x) => cats.includes(x.k))
  if (!cands.length) return []
  const M = planMem()
  const scored = cands
    .map((x) => {
      let sc =
        (x.f === 'A 常穿' ? 3 : 0) +
        (x.f === 'B 偶尔' ? 1 : 0) +
        (x.s === '喜欢' ? 2 : 0) +
        (x.s === '不错' ? 1 : 0)
      sc += (x.sg || []).some((g) => sg.includes(g)) ? 4 : -4
      ;(x.se || []).forEach((g) => {
        if (tags.includes(g)) sc += 2.4
      })
      if (rare) sc += (x.w || 0) <= 1 ? 7 : -5
      sc += compat(x, anchor)
      /* 近一周穿过越多次，越往后排；刚穿过的最不想重复 */
      const wc = M.wear[x.i] || 0
      if (wc) sc -= 5.5 * Math.min(wc, 3)
      if (M.hot[x.i]) sc -= 3.5
      /* 本次点“换一套”已经出过的件也降权，避免连续几套只差一件 */
      let bc = 0
      PLAN_BAN.forEach((g) => {
        if (g.indexOf(x.i) >= 0) bc++
      })
      if (bc) sc -= 4 * Math.min(bc, 3)
      sc += Math.random() * 1.2
      return { x, sc }
    })
    .sort((a, b) => b.sc - a.sc)
  return scored.slice(0, Math.max(1, n || 1)).map((o) => o.x)
}

export function planPick(cats, tags, used, anchor, rare) {
  const t = planTop(cats, tags, used, anchor, rare, 1)
  return t.length ? t[0] : null
}

export function planBuild(style, extra, rare) {
  const conf = PSTY.find((p) => p.k === style) || PSTY[0]
  const used = new Set(extra || [])
  const cold = coldOf(S.planDate || todayStr())
  const out = []
  if (cold) {
    const c = planPick(['外套'], conf.tags, used, null, rare)
    if (c) {
      out.push(c)
      used.add(c.i)
    }
  }
  const up = planPick(['T恤', '衬衫', '针织', '吊带'], conf.tags, used, null, rare)
  if (up) {
    out.push(up)
    used.add(up.i)
  }
  const dn = planPick(['裤装', '裙子'], conf.tags, used, null, rare)
  if (dn) {
    out.push(dn)
    used.add(dn.i)
  }
  return out
}

export function styleOfItem(it) {
  const s = (it && it.se) || []
  if (s.some((x) => ['通勤', '正式'].includes(x))) return '优雅知性'
  if (s.some((x) => ['文艺', '法式', '复古'].includes(x))) return '复古文艺'
  if (s.some((x) => ['休闲', '运动', '街头', '中性'].includes(x))) return '休闲帅气'
  return '优雅知性'
}

export function planAround(anchor, style, extraEx, rare) {
  const conf = PSTY.find((p) => p.k === style) || PSTY[0]
  const used = new Set([anchor.i].concat(extraEx || []))
  const slot = slotOf(anchor.k)
  const cold = coldOf(S.planDate || todayStr())
  const out = [anchor]
  ;['外套', '上装', '下装'].forEach((sl) => {
    if (sl === slot) return
    if (sl === '外套' && !cold) return
    const cats =
      sl === '外套' ? ['外套'] : sl === '上装' ? ['T恤', '衬衫', '针织', '吊带'] : ['裤装', '裙子']
    const x = planPick(cats, conf.tags, used, anchor, !!rare)
    if (x) {
      out.push(x)
      used.add(x.i)
    }
  })
  return out
}

export function planWhy(list, ds) {
  const w = WX.byDate[ds]
  const coat = list.find((x) => x.k === '外套')
  const up = list.find((x) => ['T恤', '衬衫', '针织', '吊带'].includes(x.k))
  const dn = list.find((x) => ['裤装', '裙子'].includes(x.k))
  const seg = []
  if (coat) seg.push('外面 ' + coat.c + ' 挡风')
  if (up && dn) seg.push(up.c + ' 配 ' + dn.c)
  else if (up) seg.push(up.c)
  else if (dn) seg.push(dn.c)
  if (w) seg.push(w.min + '°/ ' + w.max + '°' + (w.code != null ? ' ' + wxText(w.code) : ''))
  return seg.join('，') + '。'
}

export function planLib() {
  const arr = []
  ootdList().forEach((o) => {
    if ((o.c.ids || []).length)
      arr.push({ t: 'OOTD ' + (o.c.d || ''), ids: o.c.ids.slice(), sty: '', src: 'OOTD' })
  })
  LOOKS.slice()
    .reverse()
    .forEach((l) => {
      if ((l.ids || []).length) arr.push(l)
    })
  return arr
}
/* 未来 7 天条 */
export function openPlan(d) {
  S.planDate = d
  const p = planOf(d) || {}
  S.planPickStyle = PSTY.some((c) => c.k === p.sty) ? p.sty : ''
  S.planSel = (p.ids || []).slice()
  S.planMine = (p.ids || []).slice()
  S.planNote = p.note || ''
  S.planCand = {}
  S.planSeen = {}
  loadWx()
  renderPlan()
}

export function renderPlan() {
  const d = S.planDate || todayStr()
  PLAN_MEM = null
  const w = WX.byDate[d]
  if (!S.planCand) S.planCand = {}
  if (!S.planSeen) S.planSeen = {}
  const allUsed = []
  PSTY.forEach((conf) => {
    if (!S.planCand[conf.k]) S.planCand[conf.k] = planBuild(conf.k, allUsed.slice(), false)
    ;(S.planCand[conf.k] || []).forEach((x) => {
      if (allUsed.indexOf(x.i) < 0) allUsed.push(x.i)
    })
  })

  const wxHTML =
    '<div class="pwx"><div class="big">' +
    (w ? w.min + '<i>° / ' + w.max + '°</i>' : '—°') +
    '</div>' +
    '<div class="m">' +
    (w
      ? WX_CITY + ' · ' + wxText(w.code) + ' · 风 ' + w.wind + ' km/h'
      : WX.err
        ? '没取到天气，按季节估'
        : '正在取天气…') +
    '</div></div>'

  const selNow = (S.planSel || []).slice()
  const sameSet = (arr) => {
    const a = (arr || [])
      .map((x) => x.i)
      .slice()
      .sort()
      .join(',')
    const b = selNow.slice().sort().join(',')
    return !!a && a === b
  }
  const anyHit = PSTY.some((conf) => sameSet(S.planCand[conf.k]))
  const candHTML = PSTY.map((conf) => {
    const list = S.planCand[conf.k] || []
    const isSel = sameSet(list)
    return (
      '<div class="pcand' +
      (isSel ? ' on' : '') +
      '">' +
      '<div class="top"><b>' +
      conf.k +
      '</b><i>' +
      (isSel ? '就是这套' : conf.hint || (w ? w.min + '° 适合' : '按季节')) +
      '</i></div>' +
      '<div class="row">' +
      list
        .map(
          (x) => '<div class="it"><img src="' + x.img + '" alt=""><span>' + esc(x.c) + '</span></div>',
        )
        .join('') +
      '</div>' +
      '<p class="why">' +
      esc(planWhy(list, d)) +
      '</p>' +
      '<div class="acts"><button class="g" data-act="planuse" data-s="' +
      conf.k +
      '">就它了</button>' +
      '<button class="s" data-act="planswap" data-s="' +
      conf.k +
      '">换一套</button></div></div>'
    )
  }).join('')

  const selList = (S.planSel || []).map((r) => itemById(r)).filter(Boolean)
  const slots = selList
    .map((it) => '<div class="it"><img src="' + it.img + '" alt=""><span>' + esc(it.c) + '</span></div>')
    .join('')
  const MAXSLOT = 6
  const empN = selList.length ? Math.max(0, Math.min(1, MAXSLOT - selList.length)) : 3
  const empties = Array.from({ length: empN })
    .map(
      () =>
        '<div class="it" data-act="planpick"><div style="width:56px;height:70px;border:1px dashed #D8D2C4;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#C3BDAE">＋</div></div>',
    )
    .join('')
  const freeOn = selList.length > 0 && !anyHit
  let freeActs
  if (!selList.length)
    freeActs =
      '<button class="g" data-act="planpick">自己挑</button><button class="s" data-act="planlib">方案库</button>'
  else
    freeActs =
      '<button class="g" data-act="planauto">帮我配成套</button>' +
      '<button class="s" data-act="planrefill">换一套</button>' +
      '<button class="s" data-act="planpick">再加一件</button>'
  const freeWhy =
    selList.length === 0
      ? '想穿什么自己挑；挑一件之后，我可以围绕它补齐。'
      : '你选的不会被动。「帮我配成套」只补缺的层；「换一套」先把我补的那几件换掉，没得换时留你第一件重配。'

  sheetContent.innerHTML =
    '<div class="sh-grab"><i></i></div><div class="sh-body">' +
    '<div class="sec-title" style="margin-top:2px"><span class="t">安排 ' +
    Number(d.slice(5, 7)) +
    ' 月 ' +
    Number(d.slice(8)) +
    ' 日 · 周' +
    wdOf(d) +
    '</span><span class="m">选一套，或者自己挑</span></div>' +
    wxHTML +
    candHTML +
    '<div class="pcand' +
    (freeOn ? ' on' : '') +
    '"><div class="top"><b>方案四 · 自己选</b><i>' +
    (selList.length ? selList.length + ' 件' + (freeOn ? ' · 存这套' : '') : '空着') +
    '</i></div>' +
    '<div class="row">' +
    slots +
    empties +
    '</div>' +
    '<p class="why">' +
    freeWhy +
    '</p><div class="acts">' +
    freeActs +
    '</div></div>' +
    '<div class="sec-title"><span class="t">备注</span><span class="m">早上能看到</span></div>' +
    '<input class="fld" id="planNote" placeholder="见朋友 / 下雨带伞 / 不要太随便" value="' +
    esc(S.planNote || '') +
    '">' +
    '<div style="height:14px"></div>' +
    '<button class="btn" data-act="plansave">存下这天的安排</button><div style="height:6px"></div></div>'
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
  const nb = document.getElementById('planNote')
  if (nb)
    nb.addEventListener('input', (e) => {
      S.planNote = e.target.value
    })
}

export function planSwap(style) {
  const cur = S.planCand[style] || []
  PLAN_MEM = null
  if (!cur.length) {
    S.planCand[style] = planFresh([], style, true)
    renderPlan()
    return
  }
  PLAN_BAN.push(cur.map((x) => x.i)) /* 刚看过的那套算“已出过” */
  if (PLAN_BAN.length > 8) PLAN_BAN.shift()
  /* 换一套 = 保留大部分，只换一件；挑替代品最多的一层来换，才换得动 */
  const catsOf = (k) => {
    const sl = slotOf(k)
    return sl === '外套'
      ? ['外套']
      : sl === '上装'
        ? ['T恤', '衬衫', '针织', '吊带']
        : sl === '下装'
          ? ['裤装', '裙子']
          : ['包', '配饰']
  }
  let tgt = null,
    bestN = -1
  cur.forEach((x) => {
    const n = pool().filter((o) => catsOf(x.k).includes(o.k) && !isFunc(o) && o.i !== x.i).length
    if (n > bestN) {
      bestN = n
      tgt = x
    }
  })
  const keep = tgt ? cur.map((x) => x.i).filter((i) => i !== tgt.i) : cur.map((x) => x.i)
  const next = planFresh(keep, style, true)
  S.planCand[style] = next
  renderPlan()
}

export function planUse(style) {
  S.planPickStyle = style
  S.planSel = (S.planCand[style] || []).map((x) => x.i)
  renderPlan()
}

export function planFill(keepIds, style, rare, withAcc) {
  const conf = PSTY.find((p) => p.k === style) || PSTY[0]
  const keep = (keepIds || []).map(itemById).filter(Boolean)
  const used = new Set(keep.map((x) => x.i))
  const have = new Set(keep.map((x) => slotOf(x.k)))
  const cold = coldOf(S.planDate || todayStr())
  const out = keep.slice()
  const addSlot = (sl, cats) => {
    if (have.has(sl)) return
    if (sl === '外套' && !cold) return
    const x = planPick(cats, conf.tags, used, keep[0], !!rare)
    if (x) {
      out.push(x)
      used.add(x.i)
      have.add(sl)
    }
  }
  addSlot('外套', ['外套'])
  addSlot('上装', ['T恤', '衬衫', '针织', '吊带'])
  addSlot('下装', ['裤装', '裙子'])
  if (withAcc) addSlot('配件', ['配饰'])
  out.sort((a, b) => (SLOTORDER[slotOf(a.k)] ?? 9) - (SLOTORDER[slotOf(b.k)] ?? 9))
  return out
}
/* 灵感本里“挂成一套”的组合，可以直接拿来当搭配 */
export function inspSets() {
  try {
    return (INSP || [])
      .filter((x) => (x.ids || []).length >= 2)
      .map((x) => ({ ids: (x.ids || []).filter((i) => itemById(i)), t: (x.t || '').slice(0, 18) }))
      .filter((s) => s.ids.length >= 2)
  } catch (e) {
    return []
  }
}

export function ovCount(a, b) {
  const t = new Set(b)
  return a.filter((i) => t.has(i)).length
}

export function planFromInsp(keepIds, style) {
  const M = planMem()
  const keep = keepIds || []
  const all = M.sets.concat(PLAN_BAN)
  const cands = inspSets()
    .filter((s) => keep.every((k) => s.ids.indexOf(k) >= 0))
    .filter((s) => !all.some((g) => ovCount(g, s.ids) >= s.ids.length - 1))
    .sort((a, b) => {
      const sa = all.reduce((m, g) => m + ovCount(g, a.ids), 0),
        sb = all.reduce((m, g) => m + ovCount(g, b.ids), 0)
      return sa - sb
    })
  if (!cands.length) return null
  const pick = cands[0]
  let out = pick.ids.map((r) => itemById(r)).filter(Boolean)
  if (out.length < 3)
    out = planFill(
      out.map((x) => x.i),
      style,
      false,
    )
  out.sort((a, b) => (SLOTORDER[slotOf(a.k)] ?? 9) - (SLOTORDER[slotOf(b.k)] ?? 9))
  PLAN_BAN.push(out.map((x) => x.i))
  if (PLAN_BAN.length > 8) PLAN_BAN.shift()
  return out
}
/* 生成一套，再跟过去一周逐套比对：重合越低分越高，只换用户没手选的那几件 */
export function planFresh(keepIds, style, wantNew, withAcc) {
  const conf = PSTY.find((p) => p.k === style) || PSTY[0]
  const keep = (keepIds || []).slice()
  const M = planMem()
  const hist = () => M.sets.concat(PLAN_BAN)
  const score = (ids) =>
    hist().reduce((s, g) => {
      const ov = ovCount(g, ids)
      if (ov >= Math.max(2, ids.length - 1)) return s + (ov === ids.length ? 12 : 6)
      if (ov >= 2) return s + 1
      return s
    }, 0)
  let best = planFill(keep, style, wantNew, withAcc)
  let bestIds = best.map((x) => x.i)
  let bestSc = score(bestIds)
  let pass = 0
  while (bestSc > 0 && pass++ < 4) {
    let improved = false
    const sw = best
      .filter((x) => keep.indexOf(x.i) < 0)
      .sort((a, b) => (M.wear[b.i] || 0) - (M.wear[a.i] || 0))
    for (const t of sw) {
      const sl = slotOf(t.k)
      const cats =
        sl === '外套'
          ? ['外套']
          : sl === '上装'
            ? ['T恤', '衬衫', '针织', '吊带']
            : sl === '下装'
              ? ['裤装', '裙子']
              : ['包', '配饰']
      const used = new Set(bestIds)
      const cands = planTop(cats, conf.tags, used, keep.length ? itemById(keep[0]) : null, true, 5)
      for (const c of cands) {
        const trial = bestIds.map((i) => (i === t.i ? c.i : i))
        const sc = score(trial)
        if (sc < bestSc) {
          best = best.map((x) => (x.i === t.i ? c : x))
          bestIds = trial
          bestSc = sc
          improved = true
          break
        }
      }
      if (improved) break
    }
    if (!improved) break
  }
  best.sort((a, b) => (SLOTORDER[slotOf(a.k)] ?? 9) - (SLOTORDER[slotOf(b.k)] ?? 9))
  PLAN_BAN.push(best.map((x) => x.i))
  if (PLAN_BAN.length > 8) PLAN_BAN.shift()
  return best
}

export function planAuto(giveNew) {
  const ids = (S.planSel || []).slice()
  if (!ids.length) {
    openPicker('plan')
    return
  }
  const anchor = itemById(ids[0])
  if (!anchor) return
  const style = S.planPickStyle || styleOfItem(anchor)
  S.planPickStyle = style
  if (!S.planMine || !S.planMine.length) S.planMine = ids.slice()
  PLAN_MEM = null
  /* 先看灵感本里有没有现成的成套，且这一套最近没穿过 */
  let built = giveNew ? planFromInsp(ids, style) : null
  if (!built || !built.length) built = planFresh(ids, style, !!giveNew, true)
  /* 基础层已经齐了，就补一件配饰；连配饰也补不上，说明这套没有可加的层 */
  if (built.length <= ids.length) {
    const more = planFill(ids, style, true, true)
    if (more.length > built.length) built = more
  }
  if (built.length <= ids.length) {
    S.planSel = built.map((x) => x.i)
    toast('这套的基础层已经齐了，试试「重新配」换一套')
    renderPlan()
    return
  }
  S.planSel = built.map((x) => x.i)
  renderPlan()
}
/* 重新配：留你选的第一件当锚点，其余整层重搭 */
export function planRefill() {
  const mine = S.planMine && S.planMine.length ? S.planMine.slice() : (S.planSel || []).slice()
  if (!mine.length) {
    openPicker('plan')
    return
  }
  const style = S.planPickStyle || styleOfItem(itemById(mine[0]) || {})
  S.planPickStyle = style
  PLAN_MEM = null
  const cur = (S.planSel || []).slice()
  const autoAdded = cur.filter((i) => mine.indexOf(i) < 0) /* 我补的那些 */
  if (!autoAdded.length) {
    /* 这套全是你自己选的：先只补一层（不动你的），再点才是整层重配 */
    const more = planFill(cur, style, true, true)
    if (more.length > cur.length) {
      S.planSel = more.map((x) => x.i)
      toast('你的都没动，先补了一件；再点「换一套」就整套重配')
      renderPlan()
      return
    }
  }
  const keep = autoAdded.length ? mine.slice() : mine.slice(0, 1)
  const sig = (a) => a.slice().sort().join(',')
  let built = null
  for (let k = 0; k < 5; k++) {
    if (cur.length) {
      PLAN_BAN.push(cur)
      if (PLAN_BAN.length > 8) PLAN_BAN.shift()
    }
    built = planFresh(keep, style, true, true)
    if (sig(built.map((x) => x.i)) !== sig(cur)) break
  }
  S.planSel = built.map((x) => x.i)
  renderPlan()
}

export function planAutoOld(giveNew) {
  const ids = (S.planSel || []).slice()
  if (!ids.length) {
    openPicker('plan')
    return
  }
  const anchor = itemById(ids[0])
  if (!anchor) return
  const style = S.planPickStyle || styleOfItem(anchor)
  S.planPickStyle = style
  const key = (arr) => arr.map((x) => x.i).join(',')
  let built
  if (!giveNew) {
    built = planAround(anchor, style, [])
    S.planHist = [key(built)]
  } else {
    /* 换一套：优先保留你选的那件，换掉其余；配上来的组合如果已经出现过，才整体重配 */
    const hist = (S.planHist = S.planHist || [])
    built = planAround(anchor, style, ids.slice(1), true)
    let k2 = key(built)
    if (k2 === key(ids) || hist.indexOf(k2) >= 0) {
      const alt = planBuild(style, ids, true)
      if (alt.length >= 2) {
        built = alt
        k2 = key(built)
      }
    }
    hist.push(k2)
    if (hist.length > 6) hist.shift()
  }
  S.planSel = built.map((x) => x.i)
  renderPlan()
}

export function savePlanDay() {
  const d = S.planDate || todayStr()
  let ids = (S.planSel || []).slice()
  if (!ids.length && S.planPickStyle && S.planCand[S.planPickStyle])
    ids = S.planCand[S.planPickStyle].map((x) => x.i)
  if (!ids.length) {
    toast('先挑一套，或者自己选几件')
    return
  }
  const hitSty = PSTY.find((c) => {
    const a = (S.planCand[c.k] || [])
      .map((x) => x.i)
      .slice()
      .sort()
      .join(',')
    return a && a === ids.slice().sort().join(',')
  })
  const sty = hitSty ? hitSty.k : '自己选'
  PLAN[d] = { ids: ids.slice(), sty: sty, note: (S.planNote || '').trim(), t: Date.now() }
  if (!savePlanAll()) {
    toast('没存进去：手机本地空间满了，先删掉几张旧的实穿照片再存')
    return
  }
  const key = ids
    .slice()
    .map((x) => x)
    .sort()
    .join(',')
  if (!LOOKS.some((l) => (l.ids || []).slice().sort().join(',') === key)) {
    LOOKS.push({ t: d.slice(5) + ' ' + sty, ids: ids.slice(), sty: sty, src: '排期' })
    saveLooks()
  }
  closeSheet()
  S.sel = d
  S.tab = 'cal'
  setTab('cal')
  toast('已存「' + sty + '」' + ids.length + ' 件 · ' + Number(d.slice(5, 7)) + '/' + Number(d.slice(8)))
}

export function openPlanLib() {
  const lib = planLib()
  const html = lib.length
    ? lib
        .map((l, i) => {
          const its = (l.ids || []).map((r) => itemById(r)).filter(Boolean)
          return (
            '<div class="plib"><div class="th">' +
            its
              .slice(0, 3)
              .map((x) => '<img src="' + x.img + '" alt="">')
              .join('') +
            '</div>' +
            '<div class="nm"><b>' +
            esc(l.t || '这套') +
            '</b>' +
            esc(l.sty || l.src || '') +
            ' · ' +
            its.length +
            ' 件</div>' +
            '<button class="mini" data-act="planlibuse" data-i="' +
            i +
            '">用这套</button></div>'
          )
        })
        .join('')
    : '<p class="hint">还没有存过的方案。打卡标成 OOTD 之后，会自动出现在这里。</p>'
  openSheet(
    '<div class="sec-title" style="margin-top:2px"><span class="t">我的方案库</span><span class="m">' +
      lib.length +
      ' 套</span></div>' +
      html +
      '<button class="btn ghost" data-act="planpick" style="margin-top:6px">还是自己挑</button><div style="height:6px"></div>',
  )
}

export function openLookPlan(n) {
  const lk = (S.looks || [])[n]
  if (!lk) return
  const ds = planDates(7),
    td = todayStr()
  openSheet(
    '<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">这套 ' +
      lk.length +
      ' 件</span></div>' +
      '<div class="chips wrap">' +
      ds
        .map((d) => {
          const p = planOf(d)
          const c = p ? (p.ids || []).length : 0
          const lab = d === td ? '今天' : '周' + wdOf(d)
          return (
            '<button class="chip' +
            (c ? ' busy' : '') +
            '" data-act="lookplan2day" data-d="' +
            d +
            '" data-n="' +
            n +
            '"><span>' +
            d.slice(5) +
            ' ' +
            lab +
            '</span>' +
            (c ? '<em>已排 ' + c + ' 件</em>' : '') +
            '</button>'
          )
        })
        .join('') +
      '</div>' +
      '<p class="hint">点下去会把这 ' +
      lk.length +
      ' 件整套放进去，原来那天的安排会被替换。</p>' +
      '<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>',
  )
}

export function openPlanItemPick(rid) {
  const ds = planDates(7)
  const td = todayStr()
  openSheet(
    '<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">只放这一件</span></div>' +
      '<div class="chips wrap">' +
      ds
        .map((d) => {
          const p = planOf(d)
          const n = p && (p.ids || []).length
          const lab = d === td ? '今天' : '周' + wdOf(d)
          return (
            '<button class="chip' +
            (n ? ' busy' : '') +
            (S.planItemDay === d ? ' on' : '') +
            '" data-act="planitem2day" data-d="' +
            d +
            '" data-r="' +
            rid +
            '"><span>' +
            d.slice(5) +
            ' ' +
            lab +
            '</span>' +
            (n ? '<em>已排 ' + n + ' 件</em>' : '') +
            '</button>'
          )
        })
        .join('') +
      '</div>' +
      '<p class="hint">带颜色的是那天已经有安排，点进去会占掉原来的一件位置。</p>' +
      '<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>',
  )
}
/* 长按：卡片进编辑态 / 单件出菜单 */
export function openPlanItemMenu(idx) {
  const p = planOf(todayStr())
  if (!p) return
  const rid = (p.ids || [])[idx]
  const it = itemById(rid)
  if (!it) return
  S.planMenu = { idx: idx, rid: rid }
  openSheet(
    '<div class="sec-title" style="margin-top:2px"><span class="t">' +
      esc(it.c + ' ' + (it.n || '')) +
      '</span><span class="m">' +
      esc(it.k || '') +
      '</span></div>' +
      '<button class="btn ghost" data-act="planswapone" style="margin-bottom:8px">换一件<span style="font-size:11px;color:#9A9C92;margin-left:6px">只给同类</span></button>' +
      '<button class="btn ghost" data-act="plandropone" style="margin-bottom:8px">今天没穿这件</button>' +
      '<button class="btn ghost" data-act="planitemview" style="margin-bottom:8px">看一眼它的详情</button>' +
      '<button class="btn ghost" data-act="close">取消</button><div style="height:6px"></div>',
  )
}

export function planSwapOne() {
  const m = S.planMenu
  if (!m) return
  const it = itemById(m.rid)
  if (!it) return
  S.swapIdx = m.idx
  S.swapOld = it.i
  openPicker('swap')
  S.pickerCat = it.k
  S.pickerSel = [it.i]
  renderPicker()
}

export function planDropOne(idx) {
  const d = todayStr()
  const p = planOf(d)
  if (!p) return
  const it = itemById((p.ids || [])[idx])
  p.ids.splice(idx, 1)
  if (!p.ids.length) delete PLAN[d]
  else PLAN[d] = p
  savePlanAll()
  closeSheet()
  renderCal()
  toast(it ? '今天不穿 ' + it.c : '已去掉')
}

export let planLP = null

export let planLPFired = false

export let lpStart = null

export function lpClear() {
  document.querySelectorAll('.pressing').forEach((x) => x.classList.remove('pressing'))
}
export function set_planLPFired(value) {
  planLPFired = value
}
export function initPlans() {
  PLAN = lsGet(LS_PLAN, {})

  LOOKS = lsGet(LS_LOOKS, [])

  PSTY = [
    { k: '优雅知性', tags: ['通勤', '正式'], hint: '日常常穿 · 最稳' },
    { k: '复古文艺', tags: ['文艺', '法式', '复古'], hint: '' },
    { k: '休闲帅气', tags: ['休闲', '运动', '街头', '中性'], hint: '' },
  ]

  WX = { ready: false, loading: false, err: false, byDate: {} }

  PLAN_BAN = []

  SLOTORDER = { 外套: 0, 上装: 1, 下装: 2, 配件: 3 }

  document.addEventListener(
    'pointerdown',
    (e) => {
      const item = e.target.closest('.pitem')
      const card = e.target.closest('.pcard')
      if (!item && !card) return
      if (e.target.closest('.del') || e.target.closest('button:not(.pitem)')) return
      planLPFired = false
      lpStart = { x: e.clientX, y: e.clientY }
      const lpEl = item || card
      if (planLP) clearTimeout(planLP)
      lpEl.classList.add('pressing')
      planLP = setTimeout(() => {
        planLPFired = true
        lpEl.classList.remove('pressing')
        lpEl.classList.add('lpact')
        setTimeout(() => lpEl.classList.remove('lpact'), 520)
        if (item && item.dataset.act === 'planitem') {
          openPlanItemMenu(Number(item.dataset.i))
        } else if (card) {
          S.planEdit = true
          renderCal()
        }
      }, 520)
    },
    { passive: true },
  )

  document.addEventListener(
    'pointerup',
    () => {
      if (planLP) clearTimeout(planLP)
      planLP = null
      lpClear()
      if (planLPFired)
        setTimeout(() => {
          planLPFired = false
        }, 500)
    },
    { passive: true },
  )

  document.addEventListener(
    'pointercancel',
    () => {
      if (planLP) clearTimeout(planLP)
      planLP = null
      lpClear()
    },
    { passive: true },
  )

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!planLP || !lpStart) return
      if (Math.abs(e.clientX - lpStart.x) > 9 || Math.abs(e.clientY - lpStart.y) > 9) {
        clearTimeout(planLP)
        planLP = null
        lpClear()
      }
    },
    { passive: true },
  )

  document.addEventListener(
    'pointercancel',
    () => {
      if (planLP) clearTimeout(planLP)
      planLP = null
    },
    { passive: true },
  )
}
