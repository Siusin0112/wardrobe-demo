import { nextTick } from 'vue'
import * as screen from '../screen'
import { openItem } from './details.js'
import { sgArr } from './analysis.js'
import { S, catCount, subList, SUBORD, lsSet, LS_SUBORD } from './inventory.js'

export function renderWardrobe() {
  if (S.cat !== '全部' && !catCount(S.cat)) {
    S.cat = '全部'
    S.sub = '全部'
  }
  if (!subList(S.cat).some((o) => o.s === S.sub)) S.sub = '全部'
  screen.updates.value++
  nextTick(syncTopH)
}
/* 二级标签：长按后可以拖着换位置 */
export let SUPPRESS_SUB_CLICK = false

export function bindSubDrag() {
  const wrap = document.getElementById('subChips')
  if (!wrap || wrap.dataset.drag) return
  wrap.dataset.drag = '1'
  let st = null
  const chips = () => [...wrap.querySelectorAll('.subchip')].filter((c) => c.dataset.s !== '全部')
  function onMove(e) {
    if (!st) return
    if (!st.active) {
      return
    }
    e.preventDefault()
    st.el.style.transform = `translateX(${e.clientX - st.sx}px)`
    const wr = wrap.getBoundingClientRect()
    if (e.clientX > wr.right - 46) wrap.scrollLeft += 10
    else if (e.clientX < wr.left + 46) wrap.scrollLeft -= 10
  }
  function onUp(e) {
    if (!st) return
    clearTimeout(st.timer)
    const obj = st
    st = null
    document.removeEventListener('pointermove', onMove, true)
    document.removeEventListener('pointerup', onUp, true)
    document.removeEventListener('pointercancel', onUp, true)
    obj.el.classList.remove('sdrag')
    obj.el.style.transform = ''
    wrap.classList.remove('sdraging')
    if (!obj.active) return
    SUPPRESS_SUB_CLICK = true
    setTimeout(() => {
      SUPPRESS_SUB_CLICK = false
    }, 400)
    const cx = e && e.clientX != null ? e.clientX : obj.sx
    const others = chips().filter((c) => c !== obj.el)
    let idx = others.length
    for (let i = 0; i < others.length; i++) {
      const r = others[i].getBoundingClientRect()
      if (cx < r.left + r.width / 2) {
        idx = i
        break
      }
    }
    const names = others.map((c) => c.dataset.s)
    names.splice(idx, 0, obj.el.dataset.s)
    SUBORD[S.cat] = names
    lsSet(LS_SUBORD, SUBORD)
    const y = window.scrollY
    renderWardrobe()
    window.scrollTo({ top: y })
  }
  wrap.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.subchip')
    if (!el || el.dataset.s === '全部') return
    const obj = { el, sx: e.clientX, sy: e.clientY, active: false, timer: null }
    obj.timer = setTimeout(() => {
      if (st !== obj) return
      obj.active = true
      el.classList.add('sdrag')
      wrap.classList.add('sdraging')
      document.addEventListener('pointermove', onMove, true)
      document.addEventListener('pointerup', onUp, true)
      document.addEventListener('pointercancel', onUp, true)
      try {
        navigator.vibrate && navigator.vibrate(8)
      } catch (err) {}
    }, 330)
    st = obj
  })
  wrap.addEventListener('pointermove', (e) => {
    if (!st || st.active) return
    if (Math.abs(e.clientX - st.sx) > 9 || Math.abs(e.clientY - st.sy) > 9) {
      clearTimeout(st.timer)
      st = null
    }
  })
  wrap.addEventListener('pointerup', onUp)
  wrap.addEventListener('pointercancel', onUp)
}

export function syncTopH() {
  const tb = document.querySelector('.topbar')
  if (tb)
    document.documentElement.style.setProperty(
      '--th',
      Math.round(tb.getBoundingClientRect().height) + 'px',
    )
}

export const FAVICON =
  '<span class="fav"><svg viewBox="0 0 24 24"><path d="M12 20.6C6.2 16.7 3.3 13.5 3.3 10c0-2.7 2.1-4.7 4.6-4.7 1.8 0 3.2.9 4.1 2.4 1-1.5 2.4-2.4 4.2-2.4 2.5 0 4.6 2 4.6 4.7 0 3.5-2.9 6.7-8.8 10.6z"/></svg></span>'

export function sgLabel(it) {
  const g = sgArr(it)
  if (!g.length) return ''
  if (g.length >= 4) return '四季'
  const has = (k) => g.indexOf(k) >= 0
  if (has('春') && has('秋') && !has('夏') && !has('冬')) return '春秋'
  const order = ['春', '夏', '秋', '冬']
  return order.filter(has).join('')
}

export function sgMatch(it, key) {
  if (!key || key === '全部') return true
  const g = sgArr(it)
  if (key === '未标') return !g.length
  if (key === '冬') return g.includes('冬')
  if (key === '夏') return g.includes('夏')
  if (key === '春秋') return g.includes('春') || g.includes('秋')
  return true
}
export function initBrowse() {
  window.addEventListener('resize', syncTopH)

  ;(function () {
    let t = null,
      tid = null,
      obj = null
    const clr = () => {
      if (tid) {
        clearTimeout(tid)
        tid = null
      }
      obj = null
    }
    document.addEventListener('pointerdown', (e) => {
      if (S.tab !== 'wardrobe') return
      const card = e.target.closest('#wGrid .ic')
      if (!card) return
      obj = { x: e.clientX, y: e.clientY, rid: card.dataset.r }
      const o = obj
      tid = setTimeout(() => {
        if (obj !== o) return
        obj.done = true
        try {
          navigator.vibrate && navigator.vibrate(8)
        } catch (err) {}
        S.nameEdit = o.rid
        openItem(o.rid)
        SUPPRESS_SUB_CLICK = true
        setTimeout(() => {
          SUPPRESS_SUB_CLICK = false
        }, 400)
      }, 420)
    })
    document.addEventListener('pointermove', (e) => {
      if (!obj || obj.done) return
      if (Math.abs(e.clientX - obj.x) > 9 || Math.abs(e.clientY - obj.y) > 9) clr()
    })
    document.addEventListener('pointerup', () => {
      clr()
    })
    document.addEventListener('pointercancel', () => {
      clr()
    })
  })()
}
