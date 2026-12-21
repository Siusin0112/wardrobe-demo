import * as screen from '../screen'
import { setTab, refreshTab } from './actions.js'
import {
  S,
  CATS,
  todayStr,
  toast,
  lsSet,
  LS_NEW,
  cloudMode,
  lsGet,
  NEW_ITEMS,
  allItems,
  ITEMS,
} from './inventory.js'
export let mask
export let sheet
export let sheetContent

export function openAdd() {
  sheetContent.replaceChildren()
  screen.add.value = {
    category: S.addCat || 'T恤',
    categories: CATS.filter((c) => c !== '全部'),
    date: todayStr(),
  }
}

export function fieldError(el, message) {
  el.focus()
  el.scrollIntoView({ block: 'center' })
  toast(message, 3000)
}

export function saveNew(it) {
  S.addCat = it.k

  // ITEMS also contains derived fields. Do not resubmit them when adding one garment.
  if (!lsSet(LS_NEW, [it, ...(cloudMode ? lsGet(LS_NEW, []) : NEW_ITEMS)])) {
    toast('保存失败，请先备份或释放浏览器空间')
    return
  }
  NEW_ITEMS.unshift(it)
  allItems.unshift(it)
  ITEMS.unshift(it)
  screen.add.value = null
  S.sort = 'new'
  S.cat = '全部'
  S.q = ''
  S.wsg = '全部'
  S.sub = '全部'
  setTab('wardrobe')
  setTimeout(() => {
    if (!S.q && S.cat === '全部') window.scrollTo({ top: 0 })
  }, 60)
}

export function openSheet(html) {
  sheetContent.innerHTML = `<div class="sh-grab"><i></i></div><div class="sh-body">${html}</div>`
  mask.classList.add('on')
  sheet.classList.add('on')
  document.body.style.overflow = 'hidden'
  sheet.scrollTop = 0
}

export function closeSheet() {
  screen.record.value = null
  const wasItem = sheet.querySelector('.sh-name,.nm-edit')
  mask.classList.remove('on')
  sheet.classList.remove('on')
  document.body.style.overflow = ''
  S.askDel = null
  S.nameEdit = null
  S.curItem = null
  if (wasItem) refreshTab()
  return !!wasItem
}
export function initSheets() {
  /* ---------- 弹层 ---------- */
  mask = document.getElementById('mask')

  sheet = document.getElementById('sheet')
  sheetContent = document.getElementById('sheet-content')

  mask.addEventListener('click', () => {
    if (screen.add.value) screen.add.value = null
    else closeSheet()
  })
}
