import { sheetContent } from './sheets.js'
import { refreshTab } from './actions.js'
import { sheet, mask, openSheet, fieldError, closeSheet } from './sheets.js'
import { INSP } from './inspiration.js'
import {
  S,
  ITEMS,
  isRet,
  itemById,
  esc,
  CATS,
  pic,
  money,
  pad,
  DATEOV,
  lsSet,
  LS_DT,
  toast,
  set_DATEOV,
  ANNOT,
  LS_AN,
} from './inventory.js'

export function openPicker(back) {
  S.pickerBack = back || 'record'
  S.pickerCat = '全部'
  S.pickerQ = ''
  S.pickerSort = 'wear'
  S.pickerSel = (
    S.pickerBack === 'insp'
      ? S.inspIds
      : S.pickerBack === 'inspd' && INSP[S.pickerInspI]
        ? INSP[S.pickerInspI].ids || []
        : S.pickerBack === 'plan'
          ? S.planSel || []
          : S.picked
  ).slice()
  renderPicker()
}

export function pickerList() {
  const q = (S.pickerQ || '').trim().toLowerCase()
  let list = ITEMS.filter((x) => x.st !== '已淘汰' && !isRet(x))
  if (S.pickerCat !== '全部') list = list.filter((x) => x.k === S.pickerCat)
  if (q)
    list = list.filter((x) =>
      ((x.n || '') + ' ' + (x.b || '') + ' ' + (x.c || '') + ' ' + (x.cl || '') + ' ' + (x.k || ''))
        .toLowerCase()
        .includes(q),
    )
  if (S.pickerSort === 'wear') list.sort((a, b) => (b.w || 0) - (a.w || 0) || (a.c > b.c ? 1 : -1))
  else if (S.pickerSort === 'new') list.sort((a, b) => (b.dt || '').localeCompare(a.dt || ''))
  else list.sort((a, b) => (a.c > b.c ? 1 : -1))
  return list
}

export function renderPicker() {
  const list = pickerList()
  const selNames = S.pickerSel
    .map((r) => {
      const it = itemById(r)
      return it ? `<b data-act="punpick" data-r="${r}">${esc(it.c)}<i>×</i></b>` : ''
    })
    .join('')
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div class="sec-title" style="margin-top:2px"><span class="t">${S.pickerBack === 'anchor' ? '选主角' : '选单品'}</span><span class="m">${S.pickerBack === 'anchor' ? (S.pickerSel.length ? '已选 1 件' : '选一件') : '已选 ' + S.pickerSel.length + ' 件'}</span></div>
    <div class="pksearch">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="width:15px;height:15px;color:#A9ABA2"><circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20 20"/></svg>
      <input id="pkQ" placeholder="搜编号、名字、品牌或颜色" value="${esc(S.pickerQ || '')}" autocomplete="off">
    </div>
    <div class="pk-tabs">${CATS.map((c) => `<button class="chip${S.pickerCat === c ? ' on' : ''}" data-act="pcat" data-c="${c}"><span>${c}</span></button>`).join('')}</div>
    <div class="pkbar">
      ${[
        ['wear', '常穿优先'],
        ['new', '最近买'],
        ['no', '按编号'],
      ]
        .map(
          ([k, t]) =>
            `<button class="s${S.pickerSort === k ? ' on' : ''}" data-act="psort" data-s="${k}">${t}</button>`,
        )
        .join('')}
      <span style="margin-left:auto;font-size:11px;color:#A9ABA2;align-self:center">${list.length} 件</span>
    </div>
    ${selNames ? `<div class="pksel">${selNames}</div>` : ''}
    <div class="pk-grid" id="pkGrid">${list.map((it) => `<div class="pg${S.pickerSel.includes(it.i) ? ' sel' : ''}" data-act="ptoggle" data-r="${it.i}">${pic(it, '')}<span class="tick">✓</span><span class="cn">${esc(it.c)}</span></div>`).join('')}</div>
    <div class="sh-actions pkactions"><button class="btn ghost" data-act="cancelpick">返回</button><button class="btn" data-act="pdone">完成${S.pickerSel.length ? ' · ' + S.pickerSel.length : ''}</button></div>
    <div style="height:6px"></div></div>`
  const q = document.getElementById('pkQ')
  if (q)
    q.addEventListener('input', (e) => {
      S.pickerQ = e.target.value
      const list2 = pickerList()
      const g = document.getElementById('pkGrid')
      if (g)
        g.innerHTML = list2
          .map(
            (it) =>
              `<div class="pg${S.pickerSel.includes(it.i) ? ' sel' : ''}" data-act="ptoggle" data-r="${it.i}">${pic(it, '')}<span class="tick">✓</span><span class="cn">${esc(it.c)}</span></div>`,
          )
          .join('')
    })
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function openDateFix() {
  const un = ITEMS.filter((x) => !x.dt).sort((a, b) => (b.p || 0) - (a.p || 0))
  if (!un.length) {
    openSheet(
      `<div class="empty">${ITEMS.length} 件都有购买日期了</div><div class="sh-actions"><button class="btn" data-act="close">好</button></div>`,
    )
    return
  }
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 4px">
      <span style="font-size:13px;font-weight:600">补购买日期</span>
      <button style="border:0;background:transparent;color:#A78A5C;font-size:11.5px" data-act="close">退出</button></div>
    <div class="hint" style="margin-bottom:10px">${un.length} 件没日期。记得哪天填 2021-10-02，只记得月份填 2021-10，不填就保持空白。</div>
    <div class="dfix">
      ${un
        .map(
          (
            x,
          ) => `<div class="drow">${pic(x, 'dthumb')}<div class="dtx"><b>${esc(x.n)}</b><span>${esc(x.b || '—')} · ${money(x.p)}</span></div>
        <input class="dinput" id="dt_${esc(x.i)}" placeholder="2021-10" value="" autocomplete="off"></div>`,
        )
        .join('')}
    </div>
    <div class="sh-actions"><button class="btn ghost" data-act="close" style="font-size:13px;padding:11px">以后再说</button>
      <button class="btn" data-act="datesave" style="font-size:13px;padding:11px">保存</button></div>
    <div style="height:6px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}

export function saveDates() {
  const pending = []
  for (const x of ITEMS.filter((it) => !it.dt)) {
    const el = document.getElementById('dt_' + x.i)
    if (!el || !el.value.trim()) continue
    const raw = el.value
      .trim()
      .replace(/[.\/]/g, '-')
      .replace(/^(20\d{2})(\d{2})(\d{2})$/, '$1-$2-$3')
    const m = /^(20\d{2})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(raw)
    const month = m && Number(m[2] ?? 1),
      day = m && Number(m[3] ?? 1)
    if (!m || month < 1 || month > 12 || day < 1 || day > new Date(+m[1], month, 0).getDate()) {
      return fieldError(el, '日期无效，请检查年月日')
    }
    pending.push([x, m[1] + (m[2] ? '-' + pad(month) : '') + (m[3] ? '-' + pad(day) : '')])
  }
  const next = { ...DATEOV }
  for (const [it, date] of pending) next[it.i] = date
  if (pending.length && !lsSet(LS_DT, next)) return toast('日期保存失败，请重试')
  set_DATEOV(next)
  for (const [it, date] of pending) it.dt = date
  closeSheet()
  refreshTab()
  if (pending.length) toast('已补 ' + pending.length + ' 件的购买日期')
}

export function openAnnot() {
  const un = ITEMS.filter((x) => !x.s && !x.f && x.st !== '已淘汰')
  if (!un.length) {
    openSheet(
      `<div class="empty">247 件都标完了<br>四象限已经是最新的</div><div class="sh-actions"><button class="btn" data-act="close">好</button></div>`,
    )
    return
  }
  S.annIdx = 0
  S.annList = un.slice(0, 300)
  renderAnnot()
}

export function annFeSave() {
  const it = S.annList[S.annIdx]
  if (!it) return
  const el = document.getElementById('annFe')
  if (!el) return
  const v = el.value.trim()
  ANNOT[it.i] = ANNOT[it.i] || {}
  ANNOT[it.i].fe = v
  it.fe = v
  lsSet(LS_AN, ANNOT)
}

export function renderAnnot() {
  const it = S.annList[S.annIdx]
  if (!it) {
    closeSheet()
    refreshTab()
    return
  }
  const done = ITEMS.length - ITEMS.filter((x) => !x.s && !x.f && x.st !== '已淘汰').length
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 6px">
      <span style="font-size:11px;color:#75786E">${esc(it.c)} · 第 ${done + 1} / ${ITEMS.length} 件</span>
      <button style="border:0;background:transparent;color:#A78A5C;font-size:11.5px" data-act="close">退出</button></div>
    <div class="ann-prog"><i style="width:${Math.round((done / ITEMS.length) * 100)}%"></i></div>
    ${it.img ? `<img class="ann-img" src="${it.img}" alt="${esc(it.c)}">` : `<div class="ann-img ph" style="height:38vh;display:flex;align-items:center;justify-content:center;color:#A9ABA2">${esc(it.c)}</div>`}
    <h2 class="ann-name">${esc(it.n)}</h2>
    <span class="sh-brand">${esc(it.b || '—')} · ${money(it.p)} · ${esc(it.dt || '日期未记')}</span>
    <div style="height:16px"></div>
    <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">
      ${['喜欢', '不错', '一般', '后悔'].map((v) => `<button class="opt${it.s === v ? ' on' : ''}" data-act="as" data-v="${v}" style="font-size:12px;padding:11px 2px"><span>${v}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">
      ${['A 常穿', 'B 偶尔', 'C 很少', 'D 没穿'].map((v) => `<button class="opt${it.f === v ? ' on' : ''}" data-act="af" data-v="${v}" style="font-size:11.5px"><span>${v.replace(' ', '')}</span></button>`).join('')}</div></div>
    <div class="opt-row"><div class="or-l">还在穿吗<span style="font-size:10.5px;color:#8E9187;font-weight:400">　淘汰的点一下就跳下一件</span></div><div class="ops">
      ${['在穿', '已淘汰'].map((v) => `<button class="opt${(it.st || '在穿') === v ? ' on' : ''}" data-act="ast" data-v="${v}" style="font-size:12.5px"><span>${v}</span></button>`).join('')}</div></div>
    <button class="vbtn" data-act="voice" data-t="annFe" data-label="说一句感受"><span class="vdot"></span>说一句感受</button>
    <textarea id="annFe" style="min-height:58px;margin-top:8px;font-size:13px" placeholder="喜欢它哪一点？哪里不够好？不写也行">${esc(it.fe || '')}</textarea>
    <div style="height:10px"></div>
    <div class="sh-actions"><button class="btn ghost" data-act="askip" style="font-size:13px;padding:11px">这件跳过</button><button class="btn" data-act="anext" style="font-size:13px;padding:11px">下一件</button></div>
    <div style="height:6px"></div></div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
}
