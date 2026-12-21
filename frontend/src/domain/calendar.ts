import { sheetContent } from './sheets.js'
import { calendar } from '../screen'
import type { Item, Check } from '../types'
import { planDates, planOf, wdOf } from './plans'
import { S, todayStr, pad, allChecks, checkOn, itemById, isStar } from './inventory'
import { sheet } from './sheets'
import { record } from '../screen'

function items(ids: string[] = []): Item[] {
  return ids.map((id) => itemById(id)).filter(Boolean)
}
function dateHeading(d: string) {
  return Number(d.slice(5, 7)) + ' 月 ' + Number(d.slice(8)) + ' 日 · 周' + wdOf(d)
}
export function renderCal() {
  const { y, m }: { y: number; m: number } = S.ym
  const today = todayStr()
  const selected: string = S.sel || today
  S.sel = selected
  const prefix = y + '-' + pad(m)
  const month = (allChecks() as Check[]).filter((c) => c.d.slice(0, 7) === prefix)
  const start = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = Array.from({ length: start + new Date(y, m, 0).getDate() }, (_, i) => {
    if (i < start) return null
    const date = prefix + '-' + pad(i - start + 1)
    const checks: Check[] = checkOn(date)
    return { date, count: checks.length, photo: checks[0]?.ph }
  })
  const plan = planOf(today)
  const plans = (planDates(7) as string[]).map((date) => {
    const ids = planOf(date)?.ids || []
    return {
      date,
      label: date === today ? '今天' : '周' + wdOf(date),
      planned: !!ids.length,
      missing: !!ids.length && !checkOn(date).length && date < today,
      photo: itemById(ids[0])?.img,
    }
  })
  calendar.value = {
    year: y,
    month: m,
    today,
    selected,
    days,
    plans,
    dayCount: new Set(month.map((c) => c.d)).size,
    count: month.length,
    ...monthSummary(month),
    todayLabel: dateHeading(today),
    selectedLabel: dateHeading(selected),
    planned: !!plan?.ids?.length,
    style: plan?.sty || '自己选',
    editing: !!S.planEdit,
    worn: !!checkOn(today).length,
    outfit: items(plan?.ids),
    plannedOutfit: items(planOf(selected)?.ids),
    entries: (checkOn(selected) as Check[]).map((c) => ({
      ...c,
      items: items(c.ids),
      starred: isStar(c),
    })),
  }
}

function monthSummary(checks: Check[]) {
  const cats = new Map<string, number>(),
    tags = new Map<string, number>(),
    names = new Map<string, number>(),
    pairs = new Map<string, number>()
  function count(map: Map<string, number>, key: string) {
    map.set(key, (map.get(key) || 0) + 1)
  }
  const top = (map: Map<string, number>) => [...map].sort((a, b) => b[1] - a[1])[0]
  const priority = ['外套', '上装', '下装', '配件']
  function rank(k: string) {
    const n = priority.indexOf(k)
    return n < 0 ? 9 : n
  }
  let wears = 0
  for (const c of checks) {
    const kinds = new Set<string>()
    for (const it of items(c.ids)) {
      wears++
      if (it.k) {
        count(cats, it.k)
        kinds.add(it.k)
      }
      count(names, it.c + ' ' + it.n)
      if (Array.isArray(it.sg)) for (const key of it.sg) count(tags, key)
    }
    if (kinds.size > 1)
      count(
        pairs,
        [...kinds]
          .sort((a, b) => rank(a) - rank(b))
          .slice(0, 2)
          .join('＋'),
      )
  }
  const cat = top(cats),
    item = top(names),
    tag = top(tags),
    pair = top(pairs)
  const lines: string[] = [],
    parts: string[] = []
  if (cat)
    lines.push(
      '本月你穿了 ' +
        cat[1] +
        ' 次' +
        cat[0] +
        (item?.[1] >= 2 ? '，出现最多的是 ' + item[0] : '') +
        '。',
    )
  if (pair?.[1] >= 2) parts.push('搭配多是「' + pair[0] + '」')
  if (tag) parts.push('风格偏' + tag[0])
  if (parts.length) lines.push(parts.join('，') + '。')
  return { wears, lines }
}
export function openRecord(date: string) {
  Object.assign(S, { recDate: date, picked: [], feel: '', scene: '通勤', recPh: '' })
  renderRecord()
}
export function renderRecord() {
  if (!record.value) {
    sheetContent.replaceChildren()
    sheet.scrollTop = 0
  }
  record.value = {
    date: S.recDate || todayStr(),
    picked: items(S.picked),
    scene: S.scene,
    photo: S.recPh,
    feel: S.feel,
  }
}
