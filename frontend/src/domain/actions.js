import { nextTick } from 'vue'
import * as screen from '../screen'
import { doWearNow, picOfSrc, relatedPics, openLibPlan, renderLib } from './library.js'
import { saveCheck } from './checkins'
import {
  renderDecide,
  renderWishSheet,
  WISH,
  wishLinkInsp,
  openWishAdd,
  openWish,
  saveWishNew,
  saveWishDecision,
  saveWish,
  openDecDetail,
} from './wishlist.js'
import { voiceStart, wNoteVoice, sceneVoice, whyVoice, decideVoice } from './speech.js'
import {
  renderInspSheet,
  openInspDetail,
  INSP,
  saveInspStore,
  openInsp,
  renderInsp,
  openInspMatch,
  inspMatch,
  saveInsp,
  openPhoto,
  openInspMerge,
  splitInsp,
  mergeInsp,
  inspMarkDel,
  filterMerge,
} from './inspiration.js'
import { closeSheet, sheet, openAdd, openSheet } from './sheets.js'
import {
  openItem,
  revOf,
  saveRev,
  SGOVR,
  revKey,
  LS_SG,
  revVoice,
  revSubmit,
  metaOf,
  saveMeta,
  scrollOpt,
} from './details.js'
import {
  openPicker,
  renderPicker,
  openAnnot,
  openDateFix,
  saveDates,
  annFeSave,
  renderAnnot,
} from './picker.js'
import {
  openPlan,
  planUse,
  planSwap,
  openPlanLib,
  planLib,
  renderPlan,
  planAuto,
  planRefill,
  savePlanDay,
  planOf,
  PLAN,
  savePlanAll,
  planLPFired,
  set_planLPFired,
  openPlanItemPick,
  planSwapOne,
  planDropOne,
  LOOKS,
  styleOfItem,
  saveLooks,
  openLookPlan,
} from './plans.js'
import { renderLook, renderToday, buildAround, buildLook, openOotdDetail, ootdList } from './outfits.js'
import { renderWardrobe, SUPPRESS_SUB_CLICK } from './browse.js'
import {
  renderMe,
  sgArr,
  renderTags,
  tagGroup,
  applyRename,
  syncTags,
  refCount,
  scenePool,
} from './analysis.js'
import { renderCal, openRecord, renderRecord } from './calendar'
import {
  S,
  todayStr,
  itemById,
  DEL,
  lsSet,
  LS_DEL,
  updateInventory,
  subNames,
  CATOVR,
  LS_CAT,
  catOf,
  SECOND,
  LS_SECOND,
  SUBDEF,
  LS_SUBDEF,
  pad,
  toast,
  ANNOT,
  LS_AN,
  esc,
  checkOn,
  setStar,
  isStar,
  saveTags,
  TAGS,
  ITEMS,
  allItems,
} from './inventory.js'

export function refreshTab() {
  if (S.tab === 'cal') renderCal()
  else if (S.tab === 'me') renderMe()
  else if (S.tab === 'wardrobe') renderWardrobe()
}

export function setTab(k) {
  S.tab = k
  screen.tab.value = k

  if (k === 'wardrobe') renderWardrobe()
  if (k === 'cal') renderCal()
  if (k === 'look') {
    if (S.looks === undefined) S.looks = null
    renderLook()
  }
  if (k === 'me') renderMe()
  window.scrollTo({ top: 0 })
}

export function a2key(el) {
  return el.dataset.k
}

export function openTrash() {
  const rows = allItems
    .filter((x) => x.del)
    .map((x) => `<button class="btn ghost" data-act="item" data-r="${esc(x.i)}">${esc(x.n)}</button>`)
  openSheet(
    '<h2>回收站</h2><p>选择单品后，可在详情底部恢复。</p>' + (rows.join('') || '<p>回收站为空</p>'),
  )
}
export function initActions() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]')
    if (!el) return
    const a = el.dataset.act
    if (a === 'tab') setTab(el.dataset.k)
    else if (a === 'planopen') {
      openPlan(el.dataset.d)
    } else if (a === 'planuse') {
      planUse(el.dataset.s)
    } else if (a === 'planswap') {
      planSwap(el.dataset.s)
    } else if (a === 'planpick') {
      openPicker('plan')
    } else if (a === 'planlib') {
      openPlanLib()
    } else if (a === 'planlibuse') {
      const l = planLib()[Number(el.dataset.i)]
      if (!l) return
      S.planSel = (l.ids || []).slice()
      S.planMine = (l.ids || []).slice()
      if (l.sty) S.planPickStyle = l.sty
      renderPlan()
    } else if (a === 'planauto') {
      planAuto(el.dataset.new === '1')
    } else if (a === 'planrefill') {
      planRefill()
    } else if (a === 'plansave') {
      savePlanDay()
    } else if (a === 'planwear') {
      const d = el.dataset.d
      openRecord(d)
      S.picked = ((planOf(d) || {}).ids || []).slice()
      renderRecord()
    } else if (a === 'planadd') {
      S.planEdit = false
      openPlan(todayStr())
    } else if (a === 'plandelshow') {
      const td0 = todayStr()
      const p0 = planOf(td0)
      if (!p0) return
      const idx0 = Number(el.dataset.i)
      const it0 = itemById((p0.ids || [])[idx0])
      if (!it0) return
      if (!confirm('把 ' + it0.c + ' 从今天这套里去掉？')) return
      p0.ids.splice(idx0, 1)
      if (!p0.ids.length) {
        delete PLAN[td0]
        S.planEdit = false
      } else PLAN[td0] = p0
      savePlanAll()
      renderCal()
    } else if (a === 'planeditdone') {
      S.planEdit = false
      renderCal()
    } else if (a === 'planitem') {
      if (planLPFired) {
        set_planLPFired(false)
        return
      }
      if (S.planEdit) return
      openItem(el.dataset.r)
    } else if (a === 'planitempick') {
      openPlanItemPick(el.dataset.r)
    } else if (a === 'planitem2day') {
      const d = el.dataset.d,
        r = el.dataset.r
      const cur = PLAN[d] || { ids: [] }
      const ids = (cur.ids || []).slice()
      if (ids.indexOf(r) < 0) ids.push(r)
      PLAN[d] = Object.assign({}, cur, { ids: ids })
      savePlanAll()
      closeSheet()
      S.sel = d
      setTab('cal')
    } else if (a === 'planswapone') {
      planSwapOne()
    } else if (a === 'plandropone') {
      const m0 = S.planMenu
      if (m0) planDropOne(m0.idx)
    } else if (a === 'planitemview') {
      const m1 = S.planMenu
      closeSheet()
      if (m1) setTimeout(() => openItem(m1.rid), 90)
    } else if (a === 'revltag') {
      const it0 = itemById(el.dataset.r)
      if (it0) {
        const rv0 = revOf(it0)
        if (!rv0.likes) rv0.likes = []
        const t = el.dataset.t,
          p = rv0.likes.indexOf(t)
        if (p >= 0) rv0.likes.splice(p, 1)
        else rv0.likes.push(t)
        el.classList.toggle('on', rv0.likes.includes(t))
        saveRev()
      }
    } else if (a === 'revtag') {
      const it0 = itemById(el.dataset.r)
      if (it0) {
        const rv0 = revOf(it0)
        const t = el.dataset.t,
          p = rv0.tags.indexOf(t)
        if (p >= 0) rv0.tags.splice(p, 1)
        else rv0.tags.push(t)
        el.classList.toggle('on', rv0.tags.includes(t))
        saveRev()
      }
    } else if (a === 'item') openItem(el.dataset.r)
    else if (a === 'askdel') {
      S.askDel = el.dataset.r
      openItem(el.dataset.r)
    } else if (a === 'canceldel') {
      const r = el.dataset.r || S.askDel
      S.askDel = null
      if (r) openItem(r)
    } else if (a === 'delitem') {
      const r = el.dataset.r
      const it = itemById(r)
      if (!it) return
      if (DEL.indexOf(r) < 0) DEL.push(r)
      lsSet(LS_DEL, DEL)
      it.del = 1
      S.askDel = null
      updateInventory()
      openItem(r)
      refreshTab()
    } else if (a === 'undel') {
      const r = el.dataset.r
      const it = itemById(r)
      if (!it) return
      const ix = DEL.indexOf(r)
      if (ix >= 0) DEL.splice(ix, 1)
      lsSet(LS_DEL, DEL)
      delete it.del
      updateInventory()
      openItem(r)
      refreshTab()
    } else if (a === 'close') {
      if (!closeSheet()) refreshTab()
    } else if (a === 'setsg') {
      const r = el.dataset.r,
        v = el.dataset.v
      const it = itemById(r)
      if (!it) return
      const cur = sgArr(it).slice()
      const i = cur.indexOf(v)
      if (i >= 0) cur.splice(i, 1)
      else cur.push(v)
      const ORDER = ['春', '夏', '秋', '冬']
      cur.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y))
      it.sg = cur
      SGOVR[revKey(it)] = cur
      lsSet(LS_SG, SGOVR)
      openItem(r)
    } else if (a === 'setk') {
      const r = el.dataset.r,
        v = el.dataset.v
      const it = itemById(r)
      const names = subNames(v)
      const o = CATOVR[r] || {}
      const keep = o.sub && names.indexOf(o.sub) >= 0 ? o.sub : ''
      const nv = Object.assign({}, o, { k: v })
      if (keep) nv.sub = keep
      else delete nv.sub
      CATOVR[r] = nv
      lsSet(LS_CAT, CATOVR)
      openItem(r)
    } else if (a === 'setsub') {
      const r = el.dataset.r,
        v = el.dataset.v
      const it = itemById(r)
      CATOVR[r] = Object.assign({}, CATOVR[r] || {}, { k: catOf(it), sub: v })
      lsSet(LS_CAT, CATOVR)
      openItem(r)
    } else if (a === 'delsecd') {
      const r = el.dataset.r,
        i = +el.dataset.i
      const local = SECOND[r] || []
      const base = ((itemById(r) || {}).s2 || []).length
      if (i >= base) {
        local.splice(i - base, 1)
        SECOND[r] = local
        lsSet(LS_SECOND, SECOND)
      }
      openItem(r)
    } else if (a === 'addsub') {
      const r = el.dataset.r
      const inp = document.getElementById('subNew')
      const v = ((inp && inp.value) || '').trim()
      if (!v) return
      const k = catOf(itemById(r))
      SUBDEF[k] = (SUBDEF[k] || []).concat((SUBDEF[k] || []).indexOf(v) >= 0 ? [] : [v])
      lsSet(LS_SUBDEF, SUBDEF)
      CATOVR[r] = Object.assign({}, CATOVR[r] || {}, { k: k, sub: v })
      lsSet(LS_CAT, CATOVR)
      openItem(r)
    } else if (a === 'cat') {
      S.cat = el.dataset.c
      S.sub = '全部'
      S.limit = 30
      renderWardrobe()
    } else if (a === 'sort') {
      S.sort = el.dataset.s
      renderWardrobe()
    } else if (a === 'sub') {
      if (SUPPRESS_SUB_CLICK) return
      S.sub = el.dataset.s
      renderWardrobe()
    } else if (a === 'prev' || a === 'next') {
      let { y, m } = S.ym
      m += a === 'next' ? 1 : -1
      if (m > 12) {
        m = 1
        y++
      }
      if (m < 1) {
        m = 12
        y--
      }
      S.ym = { y, m }
      S.sel = `${y}-${pad(m)}-01`
      renderCal()
    } else if (a === 'day') {
      S.sel = el.dataset.d
      renderCal()
    } else if (a === 'rec') {
      openRecord(el.dataset.d)
    } else if (a === 'picker') openPicker()
    else if (a === 'pcat') {
      S.pickerCat = el.dataset.c
      renderPicker()
    } else if (a === 'psort') {
      S.pickerSort = el.dataset.s
      renderPicker()
    } else if (a === 'punpick') {
      S.pickerSel = S.pickerSel.filter((x) => x !== el.dataset.r)
      renderPicker()
    } else if (a === 'ptoggle') {
      const r = el.dataset.r
      if (S.pickerBack === 'anchor') {
        S.pickerSel = S.pickerSel[0] === r ? [] : [r]
        renderPicker()
        return
      }
      if (S.pickerBack === 'swap') {
        /* 换一件是单选：点新的一件就顶替原来的，再点一次取消 */
        S.pickerSel = S.pickerSel[0] === r ? [] : [r]
        sheet
          .querySelectorAll('.pg')
          .forEach((g) => g.classList.toggle('sel', S.pickerSel.indexOf(g.dataset.r) >= 0))
      } else {
        const i = S.pickerSel.indexOf(r)
        if (i >= 0) S.pickerSel.splice(i, 1)
        else S.pickerSel.push(r)
        el.classList.toggle('sel')
      }
      const cnt = sheet.querySelector('.sec-title .m')
      if (cnt) cnt.textContent = S.pickerSel.length ? '已选 ' + S.pickerSel.length + ' 件' : '还没选'
      const dn = sheet.querySelector('[data-act="pdone"]')
      if (dn) dn.textContent = '完成' + (S.pickerSel.length ? ' · ' + S.pickerSel.length : '')
    } else if (a === 'cancelpick') {
      if (S.pickerBack === 'insp') renderInspSheet()
      else if (S.pickerBack === 'inspd') {
        openInspDetail(S.pickerInspI)
      } else if (S.pickerBack === 'anchor') {
        closeSheet()
        renderToday()
      } else if (S.pickerBack === 'plan' || S.pickerBack === 'swap') {
        renderPlan()
      } else renderRecord()
    } else if (a === 'pdone') {
      if (S.pickerBack === 'insp') {
        S.inspIds = S.pickerSel.slice()
        renderInspSheet()
      } else if (S.pickerBack === 'inspd') {
        const i = S.pickerInspI,
          x = INSP[i]
        if (x) {
          x.ids = S.pickerSel.slice()
          x.udt = todayStr()
          saveInspStore()
        }
        openInspDetail(i)
      } else if (S.pickerBack === 'anchor') {
        if (S.pickerSel[0]) S.anchor = S.pickerSel[0]
        S.looks = null
        closeSheet()
        renderToday()
      } else if (S.pickerBack === 'plan') {
        S.planSel = S.pickerSel.slice()
        S.planMine = S.pickerSel.slice()
        renderPlan()
      } else if (S.pickerBack === 'swap') {
        const d0 = todayStr()
        const p0 = planOf(d0)
        const rid0 = S.pickerSel[0]
        if (!rid0) {
          toast('还没选要换成的那件')
          return
        }
        let ok0 = false
        if (p0 && p0.ids[S.swapIdx] !== undefined) {
          p0.ids[S.swapIdx] = rid0
          PLAN[d0] = p0
          savePlanAll()
          ok0 = true
        }
        S.planMenu = null
        closeSheet()
        renderCal()
        const n0 = itemById(rid0)
        toast(ok0 ? '已换成 ' + (n0 ? n0.c + ' ' + (n0.n || '') : '新的一件') : '没换成，再试一次')
      } else {
        S.picked = S.pickerSel.slice()
        renderRecord()
      }
    } else if (a === 'unpick') {
      S.picked = S.picked.filter((x) => x !== el.dataset.r)
      renderRecord()
    } else if (a === 'voice') {
      voiceStart(el.dataset.t || 'feel', el)
    } else if (a === 'revvoice') {
      revVoice(el, el.dataset.r)
    } else if (a === 'wnotevoice') {
      wNoteVoice(el)
    } else if (a === 'revadd') {
      const box = document.getElementById('revTxt')
      const txt = box ? box.value : ''
      if (!String(txt).trim()) {
        alert('先写一句，再说记下')
        return
      }
      revSubmit(el.dataset.r, txt)
    } else if (a === 'lvoice') {
      sceneVoice(el)
    } else if (a === 'wvoice') {
      whyVoice(el)
    } else if (a === 'whyclear') {
      S.anchorWhy = ''
      S.anchorTags = []
      renderToday()
    } else if (a === 'dvoice') {
      decideVoice(el)
    } else if (a === 'dphclear') {
      S.dPh = ''
      renderDecide()
    } else if (a === 'additem') {
      openAdd()
    } else if (a === 'scene') {
      S.scene = el.dataset.s
      document
        .querySelectorAll('.sheet .chip')
        .forEach((c) => c.classList.toggle('on', c.dataset.s === S.scene))
    } else if (a === 'save') saveCheck()
    else if (a === 'lsty') {
      const k = el.dataset.s,
        arr = (S.lSty || []).slice(),
        p = arr.indexOf(k)
      if (p >= 0) arr.splice(p, 1)
      else arr.push(k)
      S.lSty = arr
      S.looks = null
      renderToday()
    } else if (a === 'lsg') {
      S.lSg = el.dataset.s
      S.looks = null
      renderToday()
    } else if (a === 'lflag') {
      const k = el.dataset.k
      S.lFlags[k] = !S.lFlags[k]
      S.looks = null
      renderToday()
    } else if (a === 'gen') {
      if (S.lookMode === 'item' && !S.anchor) {
        openPicker('anchor')
        return
      }
      const used = new Set()
      const out = []
      for (let i = 0; i < 6 && out.length < 3; i++) {
        const l =
          S.lookMode === 'item' && S.anchor ? buildAround(itemById(S.anchor), used) : buildLook(used)
        if (l.length >= 3) {
          out.push(l)
          l.forEach((x) => used.add(x.i))
        }
      }
      S.looks = out
      S.lFoldOpen = false
      renderToday()
      /* 生成完把结果带到眼前，不用自己往下找 */
      nextTick(() =>
        document.getElementById('looks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      )
    } else if (a === 'lmode') {
      S.lookMode = el.dataset.s
      S.looks = null
      renderToday()
    } else if (a === 'anchor') {
      openPicker('anchor')
    } else if (a === 'savelink') {
      const rid = el.dataset.r,
        inp = document.getElementById('linkInput')
      const v = ((inp && inp.value) || '').trim()
      if (!v) return
      const url = /^https?:\/\//i.test(v) ? v : 'https://' + v
      metaOf(rid).links.push(url)
      saveMeta()
      openItem(rid)
    } else if (a === 'dellink') {
      const m = metaOf(el.dataset.r)
      m.links.splice(Number(el.dataset.i), 1)
      saveMeta()
      openItem(el.dataset.r)
    } else if (a === 'delshot') {
      const m = metaOf(el.dataset.r)
      m.shots.splice(Number(el.dataset.i), 1)
      saveMeta()
      openItem(el.dataset.r)
    } else if (a === 'shotview') {
      const m = metaOf(el.dataset.r)
      const img = m.shots[Number(el.dataset.i)]
      openSheet(`<img src="${img}" style="width:100%;border-radius:13px;display:block;background:#fff">
      <div class="sh-actions" style="margin-top:14px"><button class="btn ghost" data-act="backitem" data-r="${el.dataset.r}">返回</button>
      <button class="btn ghost" data-act="delshot" data-r="${el.dataset.r}" data-i="${el.dataset.i}" style="color:#A45A4A">删除</button></div><div style="height:6px"></div>`)
    } else if (a === 'backitem') {
      openItem(el.dataset.r)
    } else if (a === 'editf') {
      openItem(el.dataset.r, 'f')
      scrollOpt()
    } else if (a === 'edits') {
      openItem(el.dataset.r, 's')
      scrollOpt()
    } else if (a === 'setf' || a === 'sets') {
      const rid = el.dataset.r,
        v = el.dataset.v,
        it = itemById(rid)
      ANNOT[rid] = ANNOT[rid] || {}
      if (a === 'setf') {
        it.f = v
        ANNOT[rid].f = v
      } else {
        it.s = v
        ANNOT[rid].s = v
      }
      lsSet(LS_AN, ANNOT)
      openItem(rid)
    } else if (a === 'around') {
      closeSheet()
      S.lookMode = 'item'
      S.anchor = el.dataset.r
      S.looks = null
      setTab('look')
      renderToday()
    } else if (a === 'wear') {
      closeSheet()
      openRecord(todayStr())
      S.picked = [el.dataset.r]
      renderRecord()
    } else if (a === 'folds') {
      const k = el.dataset.k
      S.itemFold[k] = !S.itemFold[k]
      openItem(S.curItem)
    } else if (a === 'wearask') {
      S.wearAsk = el.dataset.r
      openItem(el.dataset.r)
    } else if (a === 'wearcancel') {
      S.wearAsk = null
      openItem(el.dataset.r)
    } else if (a === 'wearok') {
      doWearNow(el.dataset.r)
    } else if (a === 'picview') {
      const o = picOfSrc(el.dataset.s, +el.dataset.i)
      if (o.ph)
        openSheet(
          '<div class="sh-hero" style="border-radius:0"><img src="' +
            o.ph +
            '" alt=""></div><div class="ishmeta"><span>' +
            esc(o.d || '') +
            '</span><span>' +
            esc(el.dataset.s === 'insp' ? '灵感' : '实穿') +
            '</span></div><div style="height:10px"></div><button class="btn ghost" data-act="backitem" data-r="' +
            S.curItem +
            '">返回</button>',
        )
    } else if (a === 'backitem') {
      openItem(el.dataset.r)
    } else if (a === 'picall') {
      const it = itemById(el.dataset.r)
      const rel = relatedPics(it)
      openSheet(
        '<div class="sec-title" style="margin-top:2px"><span class="t">全部照片</span><span class="m">' +
          rel.length +
          ' 张</span></div><div class="relgrid all">' +
          rel
            .map(
              (r) =>
                '<div class="relcard" data-act="picview" data-s="' +
                r.src +
                '" data-i="' +
                r.idx +
                '"><img src="' +
                r.ph +
                '" alt=""><span>' +
                r.kind +
                (r.cap ? ' · ' + esc(r.cap) : '') +
                '</span></div>',
            )
            .join('') +
          '</div><div style="height:10px"></div><button class="btn ghost" data-act="backitem" data-r="' +
          el.dataset.r +
          '">返回</button>',
      )
    } else if (a === 'savelook') {
      const i = +el.dataset.n,
        lk = (S.looks || [])[i]
      if (!lk) return
      const ids = lk.map((p) => p.i)
      const key = ids.slice().sort().join(',')
      if (LOOKS.some((l) => (l.ids || []).slice().sort().join(',') === key)) {
        el.textContent = '穿搭库里已有'
        return
      }
      const an = itemById(S.anchor) || {}
      LOOKS.push({
        t: todayStr().slice(5) + ' 为 ' + (an.c || '这件') + ' 搭的',
        ids: ids,
        sty: styleOfItem(an),
        src: '手搭',
      })
      saveLooks()
      el.textContent = '已存入 ✓'
    } else if (a === 'resetFilters') {
      S.q = ''
      S.cat = S.sub = S.wsg = '全部'
      renderWardrobe()
    } else if (a === 'wsg') {
      S.wsg = el.dataset.k
      renderWardrobe()
    } else if (a === 'stcell') {
      const k = el.dataset.c + '|' + el.dataset.s
      S.stCell = S.stCell === k ? '' : k
      renderMe()
    } else if (a === 'lookplanday') {
      openLookPlan(+el.dataset.n)
    } else if (a === 'lookplan2day') {
      const n = +el.dataset.n,
        d = el.dataset.d,
        lk = (S.looks || [])[n]
      if (!lk) return
      const ids = lk.map((p) => p.i)
      const an = itemById(S.anchor) || {}
      PLAN[d] = { ids: ids.slice(), sty: styleOfItem(an), note: '', t: Date.now() }
      savePlanAll()
      const key = ids.slice().sort().join(',')
      if (!LOOKS.some((l) => (l.ids || []).slice().sort().join(',') === key)) {
        LOOKS.push({
          t: d.slice(5) + ' 为 ' + (an.c || '这件') + ' 搭的',
          ids: ids.slice(),
          sty: styleOfItem(an),
          src: '手搭',
        })
        saveLooks()
      }
      closeSheet()
      toast('已排进 ' + d.slice(5) + '，日历里能看到这套')
      setTab('look')
    } else if (a === 'libplan') {
      openLibPlan(+el.dataset.i)
    } else if (a === 'libplan2') {
      const li = +el.dataset.i,
        d = el.dataset.d,
        l = LOOKS[li]
      if (!l) return
      PLAN[d] = { ids: (l.ids || []).slice(), sty: l.sty || '', note: '', t: Date.now() }
      savePlanAll()
      closeSheet()
      openSheet(
        '<div class="sec-title" style="margin-top:2px"><span class="t">已排进 ' +
          d.slice(5) +
          '</span></div><p class="hint">那天在日历里能看到这套。</p><button class="btn ghost" data-act="close">好</button>',
      )
    } else if (a === 'libdel') {
      const li = +el.dataset.i
      LOOKS.splice(li, 1)
      saveLooks()
      renderLib()
    } else if (a === 'annot') openAnnot()
    else if (a === 'datefix') openDateFix()
    else if (a === 'datesave') saveDates()
    else if (a === 'as' || a === 'af') {
      annFeSave()
      const it = S.annList[S.annIdx]
      if (a === 'as') it.s = el.dataset.v
      else it.f = el.dataset.v
      ANNOT[it.i] = ANNOT[it.i] || {}
      if (it.s) ANNOT[it.i].s = it.s
      if (it.f) ANNOT[it.i].f = it.f
      lsSet(LS_AN, ANNOT)
      if (it.s && it.f) {
        S.annIdx++
      }
      renderAnnot()
    } else if (a === 'ast') {
      const it = S.annList[S.annIdx]
      const v = el.dataset.v
      it.st = v
      ANNOT[it.i] = ANNOT[it.i] || {}
      ANNOT[it.i].st = v
      lsSet(LS_AN, ANNOT)
      if (v === '已淘汰') {
        annFeSave()
        S.annIdx++
      }
      renderAnnot()
    } else if (a === 'editst') {
      openItem(el.dataset.r, 'st')
      scrollOpt()
    } else if (a === 'namedit') {
      S.nameEdit = el.dataset.r
      openItem(el.dataset.r)
    } else if (a === 'namecancel') {
      S.nameEdit = null
      openItem(el.dataset.r)
    } else if (a === 'namesave') {
      const rid = el.dataset.r
      const it = itemById(rid)
      const box = document.getElementById('nameBox')
      const v = ((box && box.value) || '').trim()
      if (!v) {
        alert('名字不能空着')
        return
      }
      it.n = v
      ANNOT[rid] = ANNOT[rid] || {}
      ANNOT[rid].n = v
      lsSet(LS_AN, ANNOT)
      S.nameEdit = null
      openItem(rid)
    } else if (a === 'setst') {
      const it = itemById(el.dataset.r)
      it.st = el.dataset.v
      ANNOT[it.i] = ANNOT[it.i] || {}
      ANNOT[it.i].st = it.st
      lsSet(LS_AN, ANNOT)
      openItem(it.i, 'st')
    } else if (a === 'askip') {
      annFeSave()
      S.annIdx++
      renderAnnot()
    } else if (a === 'anext') {
      annFeSave()
      S.annIdx++
      renderAnnot()
    } else if (a === 'lsub') {
      S.lsub = el.dataset.s
      renderLook()
    } else if (a === 'ckstar') {
      const d = el.dataset.d,
        i = +el.dataset.i,
        cs = checkOn(d)
      const c = cs[i]
      if (!c) return
      setStar(c, !isStar(c))
      renderCal()
    } else if (a === 'ootdopen') {
      openOotdDetail(+el.dataset.n)
    } else if (a === 'ootddel') {
      const d = el.dataset.n
      const o = ootdList()[+d]
      if (!o) return
      setStar(o.c, false)
      closeSheet()
      renderLook()
    } else if (a === 'gotocal') {
      S.lsub = 'look'
      S.sel = todayStr()
      setTab('cal')
    } else if (a === 'wcat') {
      S.wearCat = el.dataset.c
      renderMe()
    } else if (a === 'syear') {
      S.spendYear = el.dataset.y
      S.spendSel = null
      renderMe()
    } else if (a === 'sbar') {
      if (S.spendYear === 'ALL') {
        S.spendYear = el.dataset.k
        S.spendSel = null
        renderMe()
      } else {
        S.spendSel = Number(el.dataset.k)
        renderMe()
        nextTick(() => {
          const mh = document.querySelector('.mheads')
          if (mh) window.scrollTo({ top: mh.offsetTop - 80, behavior: 'smooth' })
        })
      }
    } else if (a === 'fs') {
      S.fselS = el.dataset.v
      renderMe()
    } else if (a === 'ff') {
      S.fselF = el.dataset.v
      renderMe()
    } else if (a === 'fse') {
      const v = el.dataset.v
      let arr = (S.fselSes || []).slice()
      if (!v) arr = []
      else {
        const p = arr.indexOf(v)
        p >= 0 ? arr.splice(p, 1) : arr.push(v)
      }
      S.fselSes = arr
      renderMe()
    } else if (a === 'mtx') {
      S.fselS = el.dataset.s || ''
      S.fselF = el.dataset.f || ''
      S.open = { ...(S.open || {}), quad: true }
      renderMe()
      const tgt = document.querySelector('#v-me .qlink') || document.querySelector('#v-me .rlist')
      if (tgt) setTimeout(() => tgt.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } else if (a === 'fclear') {
      S.fselS = ''
      S.fselF = ''
      S.fselSes = []
      S.open = { ...(S.open || {}), quad: true }
      renderMe()
      const t = document.querySelector('#v-me .mtxwrap')
      if (t) setTimeout(() => t.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } else if (a === 'fold') {
      S.open[a2key(el)] = !S.open[a2key(el)]
      renderMe()
    } else if (a === 'wswap') {
      const n = (S.wNm || '').trim(),
        y = (S.wWhy || '').trim()
      S.wNm = y
      S.wWhy = n
      renderWishSheet(!!S.wNew)
    } else if (a === 'tagsopen') renderTags()
    else if (a === 'tgren') {
      S.tgEdit = { g: el.dataset.g, n: el.dataset.n }
      renderTags()
      const inp = document.getElementById('tgEditIn')
      if (inp) {
        inp.focus()
        inp.select()
      }
    } else if (a === 'tgcancel') {
      S.tgEdit = null
      renderTags()
    } else if (a === 'tgsave') {
      const g = el.dataset.g,
        n = el.dataset.n,
        inp = document.getElementById('tgEditIn')
      const nv = ((inp && inp.value) || '').trim()
      if (!nv) {
        alert('名字不能为空')
        return
      }
      if (nv === n) {
        S.tgEdit = null
        renderTags()
        return
      }
      if (tagGroup(g).includes(nv)) {
        alert('已经有同名标签了')
        return
      }
      applyRename(g, n, nv)
      saveTags()
      syncTags()
      S.tgEdit = null
      renderTags()
    } else if (a === 'tgdel') {
      const g = el.dataset.g,
        n = el.dataset.n,
        c = refCount(g, n)
      if (
        !confirm(
          c
            ? `「${n}」还有 ${c} 条在用，删掉只是不再出现在词表里，条目会显示成未收录。继续？`
            : `从词表里删掉「${n}」？`,
        )
      )
        return
      if (g === 'scenes') {
        TAGS.scenes = scenePool().filter((v) => v !== n)
      } else if (g === 'cats') {
        TAGS.cats = TAGS.cats.filter((v) => v !== n)
        if (S.wCat === n) S.wCat = ''
      } else {
        TAGS.styles = TAGS.styles.filter((v) => v !== n)
        if (S.iSty === n) S.iSty = '全部'
      }
      saveTags()
      syncTags()
      renderTags()
    } else if (a === 'tgadd') {
      const g = el.dataset.g,
        inp = document.getElementById('tg_' + g)
      const v = ((inp && inp.value) || '').trim()
      if (!v) return
      if (tagGroup(g).includes(v)) {
        alert('已经有这个标签了')
        return
      }
      if (g === 'scenes') TAGS.scenes = scenePool().concat([v])
      else if (g === 'cats') TAGS.cats = TAGS.cats.concat([v])
      else TAGS.styles = TAGS.styles.concat([v])
      saveTags()
      syncTags()
      renderTags()
    } else if (a === 'tgkeep') {
      const g = el.dataset.g,
        n = el.dataset.n
      if (g === 'scenes') TAGS.scenes = scenePool().concat([n])
      else if (g === 'cats') TAGS.cats = TAGS.cats.concat([n])
      else TAGS.styles = TAGS.styles.concat([n])
      saveTags()
      syncTags()
      renderTags()
    } else if (a === 'inspadd') openInsp()
    else if (a === 'inspopen') openInspDetail(Number(el.dataset.i))
    else if (a === 'inspfromitem') {
      const r = el.dataset.r
      openInsp()
      S.inspIds = [r]
      renderInspSheet()
    } else if (a === 'inspedit') {
      const i = Number(el.dataset.i)
      closeSheet()
      setTimeout(() => openInsp(i), 230)
    } else if (a === 'iarch') {
      const i = Number(el.dataset.i)
      const x = INSP[i]
      if (x) {
        x.ar = el.dataset.ar || '已收起'
        saveInspStore()
        closeSheet()
        renderInsp()
      }
    } else if (a === 'iunarch') {
      const i = Number(el.dataset.i)
      const x = INSP[i]
      if (x) {
        delete x.ar
        saveInspStore()
        closeSheet()
        renderInsp()
      }
    } else if (a === 'ipicker') openPicker('insp')
    else if (a === 'ipickerd') {
      S.pickerInspI = Number(el.dataset.i)
      openPicker('inspd')
    } else if (a === 'imatch') {
      openInspMatch(Number(el.dataset.i))
    } else if (a === 'imatchclose') {
      openInspDetail(Number(el.dataset.i))
    } else if (a === 'imatchuse') {
      const i = Number(el.dataset.i),
        x = INSP[i]
      if (x) {
        const r = inspMatch(x)
        const ids = []
        r.groups.forEach((g) => {
          if (!g.empty && g.list[0] && g.list[0].sc >= 8) ids.push(g.list[0].it.i)
        })
        if (ids.length) {
          x.ids = ids
          x.udt = todayStr()
          saveInspStore()
        }
      }
      openInspDetail(i)
    } else if (a === 'iunpick') {
      S.inspIds = S.inspIds.filter((x) => x !== el.dataset.r)
      renderInspSheet()
    } else if (a === 'isg') {
      const k = el.dataset.s
      const arr = (S.inspSg || []).slice()
      const p = arr.indexOf(k)
      if (p >= 0) arr.splice(p, 1)
      else arr.push(k)
      S.inspSg = arr
      renderInspSheet()
    } else if (a === 'isty') {
      S.inspSty = S.inspSty === el.dataset.s ? '' : el.dataset.s
      if (S.inspSty2 === S.inspSty) S.inspSty2 = ''
      renderInspSheet()
    } else if (a === 'isty2') {
      const k = el.dataset.s
      if (k === S.inspSty) return
      S.inspSty2 = S.inspSty2 === k ? '' : k
      renderInspSheet()
    } else if (a === 'ifilter') {
      const t = el.dataset.t,
        v = el.dataset.v
      if (t === 'sg') S.iSg = v
      else if (t === 'sty') S.iSty = v
      else S.iLink = v === '1'
      renderInsp()
    } else if (a === 'inssave') saveInsp()
    else if (a === 'inspbig') {
      openPhoto(Number(el.dataset.i), Number(el.dataset.k))
    } else if (a === 'inspmerge') {
      openInspMerge(Number(el.dataset.i))
    } else if (a === 'inssplit') {
      const i = Number(el.dataset.i),
        k = Number(el.dataset.k)
      if (confirm('把这张单独拆成一条新灵感？原来的那组会少一张。')) {
        if (splitInsp(i, k)) {
          closeSheet()
          renderInsp()
          openInspDetail(0)
        }
      }
    } else if (a === 'inspmergego') {
      const f = Number(el.dataset.f),
        t = Number(el.dataset.t)
      const src = INSP[f],
        dst = INSP[t]
      if (!src || !dst || f === t) return
      /* 第一次点：这一行变成“再点一次就并进”，避免误触；第二次点才真并 */
      if (el.dataset.armed !== '1') {
        document.querySelectorAll('#sheet .wrow[data-armed="1"]').forEach((r) => {
          r.dataset.armed = ''
          r.classList.remove('armed')
          const s0 = r.querySelector('.wtx span')
          if (s0 && s0.dataset.orig) s0.textContent = s0.dataset.orig
        })
        el.dataset.armed = '1'
        el.classList.add('armed')
        const sp = el.querySelector('.wtx span')
        if (sp) {
          if (!sp.dataset.orig) sp.dataset.orig = sp.textContent
          sp.textContent = '再点一下，并进这一套'
        }
        return
      }
      if (mergeInsp(f, t)) {
        const ni = t - (f < t ? 1 : 0)
        closeSheet()
        renderInsp()
        toast('已并成一套，多出来的图可以在详情里「拆出」')
        if (INSP[ni]) setTimeout(() => openInspDetail(ni), 240)
      } else {
        toast('没并上：本地空间可能满了，先删几条旧灵感')
      }
    } else if (a === 'iphdel') {
      const k = Number(el.dataset.k)
      S.inspPhs = (S.inspPhs || []).filter((_, j) => j !== k)
      S.inspPh = S.inspPhs[0] || ''
      renderInspSheet()
    } else if (a === 'iphplus') {
      S.inspRep = -1
      const inp = document.getElementById('inspFile2')
      if (inp) inp.click()
    } else if (a === 'pvclose') {
      const v = document.getElementById('pv')
      if (v) v.classList.remove('on')
      document.body.style.overflow = ''
    } else if (a === 'inspdel') {
      if (confirm('删掉这条灵感？')) {
        const ii = Number(el.dataset.i)
        inspMarkDel(INSP[ii])
        INSP.splice(ii, 1)
        saveInspStore()
        closeSheet()
        renderInsp()
      }
    } else if (a === 'dcat') {
      const n = document.getElementById('dName'),
        pr = document.getElementById('dPrice'),
        tm = document.getElementById('dTimes')
      if (n) S.dName = n.value
      if (pr) S.dPrice = pr.value
      if (tm) S.dTimes = tm.value
      S.dCat = el.dataset.c
      renderDecide()
    } else if (a === 'wlink') {
      const i = Number(el.dataset.i),
        w = WISH[i]
      if (w && S.wInsp) {
        const ok = wishLinkInsp(w, { t: S.wInsp.t, ph: S.wInsp.ph })
        S.lsub = 'insp'
        closeSheet()
        renderLook()
        if (!ok) alert('这条灵感已经挂在这件上了')
      }
    } else if (a === 'wishadd') {
      openWishAdd()
    } else if (a === 'wishfrominsp') {
      openWishAdd(+el.dataset.i)
    } else if (a === 'wishopen') {
      openWish(+el.dataset.i)
    } else if (a === 'wcatx') {
      S.wCat = el.dataset.c
      renderWishSheet(!!S.wNew)
    } else if (a === 'wconcl') {
      S.wConcl = S.wConcl === el.dataset.s ? '' : el.dataset.s
      renderWishSheet(!!S.wNew)
    } else if (a === 'wishsave') {
      saveWishNew()
    } else if (a === 'wsave') {
      saveWishDecision()
    } else if (a === 'wdrop') {
      const i = +el.dataset.i
      if (WISH[i]) {
        WISH[i].st = '放弃'
        saveWish()
      }
      closeSheet()
      renderDecide()
    } else if (a === 'decopen') {
      openDecDetail(+el.dataset.i)
    }
  })

  updateInventory()

  S.fselS = ''

  S.fselF = ''

  S.fselSes = []

  S.spendYear = (() => {
    const ys = [...new Set(ITEMS.filter((x) => x.dt).map((x) => x.dt.slice(0, 4)))]
    const ty = String(new Date().getFullYear())
    return ys.includes(ty) ? ty : 'ALL'
  })()

  setTab('wardrobe')

  document.addEventListener('input', (e) => {
    if (e.target.id === 'imq') filterMerge(e.target.value)
  })
}
