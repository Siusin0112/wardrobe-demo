import { nextTick } from 'vue'
import { renderCal } from './calendar'
import { closeSheet } from './sheets.js'
import { S, LOCAL_CK, todayStr, lsSet, LS_CK } from './inventory.js'

export function saveCheck() {
  if (!S.picked.length && !S.feel) {
    alert('先选几件，或者写一句')
    return
  }
  LOCAL_CK.unshift({
    d: S.recDate || todayStr(),
    sc: S.scene,
    fe: S.feel,
    ids: S.picked.slice(),
    ph: S.recPh || '',
  })
  lsSet(LS_CK, LOCAL_CK)
  S.ym = {
    y: Number((S.recDate || todayStr()).slice(0, 4)),
    m: Number((S.recDate || todayStr()).slice(5, 7)),
  }
  S.sel = S.recDate || todayStr()
  S.picked = []
  S.feel = ''
  S.recPh = ''
  closeSheet()
  renderCal()
  nextTick(() => {
    const dd = document.getElementById('dayDetail')
    if (dd) window.scrollTo({ top: dd.offsetTop - 74, behavior: 'smooth' })
  })
}
