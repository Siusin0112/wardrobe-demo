import * as screen from '../screen'
import { openSheet } from './sheets.js'
import { LOOKS, planDates, wdOf } from './plans.js'
import { openItem } from './details.js'
import { allChecks, todayStr, LOCAL_CK, lsSet, LS_CK, S, itemById, esc } from './inventory.js'
import { INSP } from './inspiration.js'

export function relatedPics(it) {
  const out = []
  ;(INSP || []).forEach((x, idx) => {
    if ((x.ids || []).includes(it.i) && x.ph)
      out.push({
        ph: x.ph,
        kind: '灵感',
        cap: (x.t || '').slice(0, 8),
        src: 'insp',
        idx: idx,
        d: x.d || '',
      })
  })
  allChecks().forEach((c, idx) => {
    if ((c.ids || []).includes(it.i) && c.ph)
      out.push({
        ph: c.ph,
        kind: '实穿',
        cap: (c.d || '').slice(5).replace('-', '/'),
        src: 'chk',
        idx: idx,
        d: c.d || '',
      })
  })
  out.sort((a, b) => (b.d || '').localeCompare(a.d || ''))
  return out
}

export function picOfSrc(src, idx) {
  if (src === 'insp') {
    const x = (INSP || [])[idx]
    return { ph: (x && x.ph) || '', t: (x && x.t) || '灵感', d: (x && x.d) || '' }
  }
  const c = (allChecks() || [])[idx]
  return { ph: (c && c.ph) || '', t: (c && c.f) || '', d: (c && c.d) || '' }
}

export function doWearNow(rid) {
  const d = todayStr()
  const ex = LOCAL_CK.find((c) => c.d === d)
  if (ex) {
    ex.ids = ex.ids || []
    if (!ex.ids.includes(rid)) ex.ids.push(rid)
  } else LOCAL_CK.unshift({ d: d, sc: '', fe: '', ids: [rid], ph: '' })
  lsSet(LS_CK, LOCAL_CK)
  S.wearAsk = null
  openItem(rid)
}
/* ---------- 穿搭库（方案，无实拍图） ---------- */
export function renderLib() {
  screen.showLook('lib')
}
export function openLibPlan(li) {
  const ds = planDates(7)
  const l = LOOKS[li]
  if (!l) return
  openSheet(
    '<div class="sec-title" style="margin-top:2px"><span class="t">排进哪一天</span><span class="m">' +
      (l.ids || []).length +
      ' 件</span></div>' +
      '<div class="chips wrap">' +
      ds
        .map(
          (d) =>
            '<button class="chip" data-act="libplan2" data-d="' +
            d +
            '" data-i="' +
            li +
            '"><span>' +
            d.slice(5) +
            ' 周' +
            wdOf(d) +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      '<p class="hint">排进去之后，在日历那天能看到这套；到那天点「就穿这套」就能打卡。</p>' +
      '<div style="height:6px"></div><button class="btn ghost" data-act="close">取消</button>',
  )
}
