import { sgArr } from './analysis.js'
import { FAVICON } from './browse.js'
import { relatedPics } from './library.js'
import { sheet, openSheet } from './sheets.js'
import { voiceRun } from './speech.js'
import {
  lsGet,
  lsSet,
  pad,
  itemById,
  todayStr,
  ITEMS,
  allChecks,
  S,
  checkOn,
  secondOf,
  esc,
  money,
  catOf,
  subOf,
  L1,
  subNames,
  cloudMode,
  SECOND,
  LS_SECOND,
} from './inventory.js'
export let REV_TAGS
export let REV_LIKE
export let REV
export let REV_AUTO
export let SGOVR
export let META

export const LS_REV = 'wardrobe_rev_v1'

export const revKey = (it) => it.i || 'c:' + it.c

export function revOf(it) {
  const k = revKey(it)
  let r = REV[k]
  if (!r) r = REV[k] = {}
  if (!Array.isArray(r.tags)) r.tags = []
  if (!Array.isArray(r.likes)) r.likes = []
  if (typeof r.txt !== 'string') r.txt = ''
  if (!Array.isArray(r.entries)) r.entries = []
  /* 老数据只有一句话：迁成一条无日期记录 */
  if (!r.entries.length && r.txt && !r._mig) {
    r.entries.push({ d: '', txt: r.txt, wearAt: 0, tags: r.tags.slice() })
    r._mig = 1
  }
  return r
}

export function saveRev() {
  return lsSet(LS_REV, REV)
}
/* 时间线头上的时间：今年省掉年份，同日多条靠时分区分 */
export function revWhen(e) {
  if (!e.d) return '早前'
  const p = String(e.d).split('-')
  const ny = new Date().getFullYear()
  const head = Number(p[0]) === ny ? p[1] + '-' + p[2] : e.d
  if (!e.ts) return head
  const t = new Date(e.ts)
  return head + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes())
}
/* 记下一条点评：追加到时间线，自动识别原因并并进汇总标签 */
export function revSubmit(rid, txt) {
  const it = itemById(rid)
  if (!it) return false
  const t = String(txt || '').trim()
  if (!t) return false
  const r = revOf(it)
  const hits = autoTagsOf(t).filter((k) => !r.tags.includes(k))
  hits.forEach((k) => r.tags.push(k))
  r.entries.push({ d: todayStr(), ts: Date.now(), txt: t, wearAt: wearCnt(it), tags: r.tags.slice() })
  r.txt = t
  r.autoDone = true
  const ok = saveRev()
  if (ok) {
    openItem(rid)
    setTimeout(() => {
      const s0 = document.getElementById('revStat')
      if (s0) {
        s0.textContent =
          '已记下 · 第' +
          r.entries.length +
          '条' +
          (hits.length ? '，我勾了「' + hits.join('、') + '」' : '')
        s0.className = 'revstat ok'
      }
    }, 80)
  }
  return ok
}
/* 语音记点评：说完自动记下 */
export function revVoice(btn, rid) {
  const el = document.getElementById('revTxt')
  if (!el) return
  const base = String(el.value || '').trim()
  voiceRun(btn, (fin, tmp, final) => {
    el.value = (base ? base + ' ' : '') + fin + tmp
    if (final) {
      const t = String(el.value || '').trim()
      if (t) setTimeout(() => revSubmit(rid, t), 320)
    }
  })
}

export function autoTagsOf(txt) {
  const t = String(txt || '')
  return REV_AUTO.filter((r) => r.w.some((w) => t.includes(w))).map((r) => r.k)
}

export const LS_SG = 'wardrobe_sg_v1'

export const LS_META = 'wardrobe_meta_v1'

export function metaOf(rid) {
  if (!META[rid]) META[rid] = { links: [], shots: [] }
  return META[rid]
}

export function saveMeta() {
  try {
    lsSet(LS_META, META)
    return true
  } catch (e) {
    alert('手机本地空间满了，删几张截图再存')
    return false
  }
}

export function recentWears(rid) {
  return allChecks()
    .filter((c) => (c.ids || []).includes(rid))
    .sort((a, b) => b.d.localeCompare(a.d))
}

export function wearCnt(it) {
  const byCheck = recentWears(it.i).length
  return Math.max(Number(it.w) || 0, byCheck)
}

export function wearCost(it) {
  const n = wearCnt(it),
    p = Number(it.p) || 0
  if (!p) return null
  return n ? Math.round((p / n) * 10) / 10 : p
}

export function shortUrl(u) {
  try {
    const x = new URL(u)
    return (
      x.hostname.replace(/^www\./, '') + (x.pathname.length > 1 ? x.pathname.slice(0, 18) + '…' : '')
    )
  } catch (e) {
    return u.slice(0, 28)
  }
}

export function scrollOpt() {
  const o = sheet.querySelector('.opt-row')
  if (o) setTimeout(() => o.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60)
}

export function openItem(rid, edit) {
  const it = itemById(rid)
  if (!it) return
  /* 同一件详情已经开着（点打标按钮会重绘），重绘后保持原滚动位置，不跳回主图 */
  const keepSc = S.curItem === rid && sheet.classList.contains('on') ? sheet.scrollTop || 0 : 0
  S.curItem = rid
  if (S.itemFor !== rid) {
    S.itemFor = rid
    S.itemFold = { rev: false, tag: false, arch: false }
    S.wearAsk = null
  }
  if (edit) S.itemFold = Object.assign({}, S.itemFold, { tag: true })
  const F = S.itemFold
  const rv = revOf(it)
  const rvtags = (rv.tags || []).concat(rv.likes || [])
  const rel = relatedPics(it)
  const m = metaOf(it.i)
  const link0 = (m.links || [])[0]
  const recent = recentWears(it.i)
  const lastWear = recent.length ? recent[0].d.slice(5).replace('-', '/') : '—'
  const wornToday = checkOn(todayStr()).some((c) => (c.ids || []).includes(it.i))
  const archBits = [link0 ? '商品页' : '']
    .concat(m.shots.length ? [m.shots.length + ' 张订单截图'] : [])
    .concat(it.no ? ['有备注'] : [])
    .filter(Boolean)
  openSheet(`
    <div class="sh-hero">${(() => {
      const hs = [it.img].concat(secondOf(it.i)).filter(Boolean)
      return hs.length
        ? `<div class="herowrap" id="heroWrap">${hs.map((u) => `<img src="${u}" alt="${esc(it.c)}">`).join('')}</div>${hs.length > 1 ? `<div class="sh-dots" id="heroDots">${hs.map((_, j) => `<i class="${j ? '' : 'on'}"></i>`).join('')}</div>` : ''}`
        : `<div class="ph"><span>${esc(it.c)} 暂无图</span></div>`
    })()}${it.s === '喜欢' ? FAVICON : ''}</div>
    <div class="sh-code"><span class="cc">${esc(it.c)}</span>
      <span class="badge">${esc(it.st || '在穿')}</span>
      ${it.f === 'D 没穿' ? `<span class="badge warn">没穿</span>` : ''}
    </div>
    ${
      S.nameEdit === it.i
        ? `<div class="nm-edit"><input id="nameBox" class="nmin" value="${esc(it.n)}" placeholder="商品名"><div class="nm-btns"><button class="mini ghost" data-act="namecancel" data-r="${it.i}">取消</button><button class="mini" data-act="namesave" data-r="${it.i}">保存</button></div></div>`
        : `<h2 class="sh-name" data-act="namedit" data-r="${it.i}">${esc(it.n)}<span class="nmpen">改名</span></h2>`
    }
    <span class="sh-brand">${esc(it.b || '品牌未记')} · ${esc(it.k)} · ${esc(it.cl || '颜色未记')}${link0 ? ` · <a href="${esc(link0)}" target="_blank" rel="noopener">商品页 ↗</a>` : ''}</span>
    <div class="sh-price"><b>${money(it.p)}</b><span>${it.dt ? esc(it.dt) : '日期未记'}</span></div>
    <div class="cells cells4">
      <div class="cell2"><span class="cv">${wearCnt(it)}</span><span class="cl">穿过</span></div>
      <div class="cell2"><span class="cv">${wearCost(it) ? money(wearCost(it)) : '—'}</span><span class="cl">单次成本</span></div>
      <div class="cell2"><span class="cv" style="font-size:12.5px">${esc(it.s || '未标')}</span><span class="cl">满意度</span></div>
      <div class="cell2"><span class="cv" style="font-size:12.5px">${lastWear}</span><span class="cl">最近一次</span></div>
    </div>

    <button class="foldrow" data-act="folds" data-k="rev">
      <span class="fl">点评</span>
      <span class="fv">${
        rv.entries.length
          ? `<b class="revcnt">${rv.entries.length} 条</b><em>“${esc(rv.entries[rv.entries.length - 1].txt.slice(0, 22))}”</em>`
          : '<em class="dim">还没写，点开记一条</em>'
      }</span>
      <span class="fch">${F.rev ? '收' : '›'}</span>
    </button>
    ${
      F.rev
        ? `<div class="foldbody">
      ${
        rv.entries.length
          ? `<div class="revtl">${rv.entries
              .slice()
              .reverse()
              .map(
                (e, ei) => `
        <div class="revitem">
          <div class="revmeta"><span>${revWhen(e)}</span>${e.wearAt ? `<span>第 ${e.wearAt + 1} 次穿之后</span>` : ''}${ei === 0 ? `<b>最新</b>` : ''}</div>
          <p class="revline">${esc(e.txt)}</p>
          ${e.tags && e.tags.length ? `<div class="revchips">${e.tags.map((t) => `<i>${esc(t)}</i>`).join('')}</div>` : ''}
        </div>`,
              )
              .join('')}</div>`
          : ''
      }
      <div class="revlab" style="margin-top:${rv.entries.length ? '14px' : '0'}">${rv.entries.length ? '再记一条' : '说说这件'}</div>
      <textarea id="revTxt" class="revtxt" placeholder="现在穿得怎么样？比如：领口扎脖子，穿一天脖子痒，但颜色是真的好看"></textarea>
      <button class="vbtn" data-act="revvoice" data-r="${it.i}"><span class="vdot"></span>说一句，说完自动记下</button>
      <div class="ops" style="margin-top:9px"><button class="btn" data-act="revadd" data-r="${it.i}" style="height:40px;font-size:13px">记下这条</button></div>
      <p class="revhint"><span id="revStat" class="revstat${rv.entries.length ? ' ok' : ''}">${rv.entries.length ? '已记 ' + rv.entries.length + ' 条' : '还没有记录'}</span> · 只存在这台手机上，导出时一起带走</p>
      <div class="revlab" style="margin-top:18px">买了不穿 / 后悔的原因<em class="sumtip">汇总，买不买判断看这里</em></div>
      <div class="ops" style="margin-top:6px">${REV_TAGS.map((t) => `<button class="opt${rv.tags.includes(t) ? ' on' : ''}" data-act="revtag" data-t="${t}" data-r="${it.i}">${t}</button>`).join('')}</div>
      <div class="revlab" style="margin-top:12px">喜欢 / 常穿的原因</div>
      <div class="ops" style="margin-top:6px">${REV_LIKE.map((t) => `<button class="opt${(rv.likes || []).includes(t) ? ' on' : ''}" data-act="revltag" data-t="${t}" data-r="${it.i}">${t}</button>`).join('')}</div>
    </div>`
        : ''
    }

    <div class="sh-sec" style="margin-top:13px">
      <span class="st">这件怎么穿过 <em style="font-style:normal;color:#A9ABA2;font-size:10.5px">${rel.length ? rel.length + ' 张' : '还没有'}</em></span>
      ${
        rel.length
          ? `<div class="relgrid">${rel
              .slice(0, 3)
              .map(
                (r, ri) =>
                  `<div class="relcard" data-act="picview" data-s="${r.src}" data-i="${r.idx}">${ri === 2 && rel.length > 3 ? `<b class="relplus" data-act="picall" data-r="${it.i}">+${rel.length - 3}</b>` : ''}<img src="${r.ph}" alt=""><span>${r.kind}${r.cap ? ' · ' + esc(r.cap) : ''}</span></div>`,
              )
              .join('')}</div>`
          : `<p class="relnone">还没有和这件有关的照片或灵感。传一张实拍，或记一条灵感试试。</p>`
      }
      <div class="relacts">
        <label class="filebtn small" style="margin:0"><input type="file" accept="image/*" id="secdFile">＋ 传实穿图</label>
        <button class="mini ghost" data-act="inspfromitem" data-r="${it.i}">＋ 记一条灵感</button>
      </div>
    </div>

    <button class="foldrow" data-act="folds" data-k="tag">
      <span class="fl">打标</span>
      <span class="fv"><i>${esc(it.f || '未标频率')}</i><i>${esc(it.s || '未标')}</i>${sgArr(it)
        .map((g) => `<i>${esc(g)}</i>`)
        .join('')}<i>${esc(catOf(it))}${subOf(it) ? '·' + esc(subOf(it)) : ''}</i></span>
      <span class="fch">${F.tag ? '收' : '›'}</span>
    </button>
    ${
      F.tag
        ? `<div class="foldbody">
      <div class="opt-row"><div class="or-l">穿的频率</div><div class="ops">${['A 常穿', 'B 偶尔', 'C 很少', 'D 没穿'].map((v) => `<button class="opt${it.f === v ? ' on' : ''}" data-act="setf" data-v="${v}" data-r="${it.i}" style="font-size:11.5px">${v.replace(' ', '')}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">喜欢程度</div><div class="ops">${['喜欢', '不错', '一般', '后悔'].map((v) => `<button class="opt${it.s === v ? ' on' : ''}" data-act="sets" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">还在穿吗</div><div class="ops">${['在穿', '闲置', '已淘汰'].map((v) => `<button class="opt${it.st === v ? ' on' : ''}" data-act="setst" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">季节</div><div class="ops">${['春', '夏', '秋', '冬'].map((v) => `<button class="opt${sgArr(it).includes(v) ? ' on' : ''}" data-act="setsg" data-v="${v}" data-r="${it.i}">${v}</button>`).join('')}</div></div>
      <div class="opt-row"><div class="or-l">品类</div><div class="ops">${L1.map((k) => `<button class="opt${k === catOf(it) ? ' on' : ''}" data-act="setk" data-v="${k}" data-r="${it.i}">${k}</button>`).join('')}</div></div>
      ${
        subNames(catOf(it)).length
          ? `<div class="opt-row"><div class="or-l">子类</div><div class="ops">${subNames(catOf(it))
              .map(
                (v) =>
                  `<button class="opt${v === subOf(it) ? ' on' : ''}" data-act="setsub" data-v="${v}" data-r="${it.i}">${v}</button>`,
              )
              .join('')}</div></div>`
          : ''
      }
      <div class="addrow" style="margin-top:8px"><input id="subNew" placeholder="新子类，比如「机车皮衣」"><button class="mini" data-act="addsub" data-r="${it.i}">加上</button></div>
      <p class="revhint">${
        recent.length
          ? '最近穿过：' +
            recent
              .slice(0, 4)
              .map((c) => c.d.slice(5).replace('-', '/'))
              .join('、') +
            (recent.length > 4 ? ' 等 ' + recent.length + ' 次' : '')
          : '打卡记录里还没出现过这件。'
      }</p>
    </div>`
        : ''
    }

    <button class="foldrow" data-act="folds" data-k="arch">
      <span class="fl">档案</span>
      <span class="fv"><em class="dim">${archBits.length ? archBits.join(' · ') : '空'}</em></span>
      <span class="fch">${F.arch ? '收' : '›'}</span>
    </button>
    ${
      F.arch
        ? `<div class="foldbody">
      <div class="revlab">商品链接</div>
      ${(m.links || []).map((l, i) => `<div class="linkrow"><a href="${esc(l)}" target="_blank" rel="noopener">${esc(shortUrl(l))}</a><button class="lx" data-act="dellink" data-r="${it.i}" data-i="${i}">×</button></div>`).join('')}
      <div class="addrow"><input id="linkInput" type="url" placeholder="粘贴商品链接" inputmode="url"><button class="mini" data-act="savelink" data-r="${it.i}">保存</button></div>
      <div class="revlab" style="margin-top:14px">订单截图 ${m.shots.length ? '· ' + m.shots.length + ' 张' : ''}</div>
      <div class="shots">${m.shots.map((sp, i) => `<div class="shot"><img src="${sp}" data-act="shotview" data-r="${it.i}" data-i="${i}" alt=""><button class="sx" data-act="delshot" data-r="${it.i}" data-i="${i}">×</button></div>`).join('')}</div>
      <label class="filebtn small"><input type="file" accept="image/*" id="shotFile">＋ 传订单截图</label>
      <div class="revlab" style="margin-top:14px">我的记录</div>
      ${it.fe ? `<p class="archp">穿着感受：${esc(it.fe)}</p>` : ''}
      ${it.no ? `<p class="archp">备注：${esc(it.no)}</p>` : ''}
      ${it.fa ? `<p class="archp">淘汰原因：${esc(it.fa)}</p>` : ''}
      ${!it.fe && !it.no && !it.fa ? `<p class="archp dim">还没有文字记录</p>` : ''}
    </div>`
        : ''
    }

    <div class="sh-actions" style="margin-top:16px">
      <button class="btn ghost" data-act="close">关闭</button>
      <button class="btn" data-act="${wornToday ? '' : 'wearask'}" data-r="${it.i}">${wornToday ? '✓ 今天已记' : '今天穿了这件'}</button>
    </div>
    ${S.wearAsk === it.i ? `<div class="wearask"><span>今天穿这件？会记一次打卡</span><div><button class="mini ghost" data-act="wearcancel" data-r="${it.i}">算了</button><button class="mini" data-act="wearok" data-r="${it.i}">确认</button></div></div>` : ''}
    <div class="twobtn">
      <button class="btn ghost" data-act="around" data-r="${it.i}">围绕它搭一套</button>
      <button class="btn ghost" data-act="planitempick" data-r="${it.i}">排进这周</button>
    </div>
    <div class="moreops">
      ${it.del ? `<button data-act="undel" data-r="${it.i}">恢复在库</button>` : `<button data-act="askdel" data-r="${it.i}" style="color:#A45A4A">从衣橱删除</button>`}
    </div>
    ${
      S.askDel === it.i
        ? `<div class="sh-sec" style="margin-top:12px"><span class="st">确定从衣橱里删掉这件？</span><p style="color:#8E9187">${cloudMode ? '所有设备都会隐藏这件单品，可在回收站恢复。' : '只在本页隐藏，表格里的记录不动，随时可以恢复。'}</p>
       <div class="sh-actions"><button class="btn ghost" data-act="canceldel" data-r="${it.i}">算了</button><button class="btn" data-act="delitem" data-r="${it.i}">确认删除</button></div></div>`
        : ''
    }
    <div style="height:6px"></div>`)
  if (keepSc) sheet.scrollTop = keepSc
  const rt = document.getElementById('revTxt')
  if (rt) {
    const rid0 = rid
    let tm2 = null
    rt.addEventListener('input', (e) => {
      const txt = String(e.target.value || '').trim()
      clearTimeout(tm2)
      tm2 = setTimeout(() => {
        const s0 = document.getElementById('revStat')
        if (!s0) return
        if (!txt) {
          s0.textContent = '还没有记录'
          s0.className = 'revstat'
          return
        }
        const it0 = itemById(rid0)
        const hits = it0 ? autoTagsOf(txt).filter((k) => !revOf(it0).tags.includes(k)) : []
        s0.textContent = hits.length
          ? '记下后会勾「' + hits.join('、') + '」'
          : '还没记下，点「记下这条」'
        s0.className = 'revstat'
      }, 320)
    })
  }
  const sf = document.getElementById('shotFile')
  if (sf)
    sf.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]
      if (!f) return
      const fr = new FileReader()
      fr.onload = (ev) => {
        const im = new Image()
        im.onload = () => {
          const w = Math.min(760, im.width),
            h = Math.round((im.height * w) / im.width)
          const cv = document.createElement('canvas')
          cv.width = w
          cv.height = h
          cv.getContext('2d').drawImage(im, 0, 0, w, h)
          metaOf(rid).shots.push(cv.toDataURL('image/jpeg', 0.62))
          saveMeta()
          openItem(rid)
        }
        im.src = ev.target.result
      }
      fr.readAsDataURL(f)
    })
  const nb = document.getElementById('nameBox')
  if (nb) {
    setTimeout(() => {
      nb.focus()
      nb.setSelectionRange(nb.value.length, nb.value.length)
    }, 60)
    nb.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        const sv = document.querySelector('[data-act=namesave]')
        if (sv) sv.click()
      }
    })
  }
  const sd = document.getElementById('secdFile')
  if (sd)
    sd.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]
      if (!f) return
      const fr = new FileReader()
      fr.onload = (ev) => {
        const im = new Image()
        im.onload = () => {
          const w = Math.min(700, im.width),
            h = Math.round((im.height * w) / im.width)
          const cv = document.createElement('canvas')
          cv.width = w
          cv.height = h
          cv.getContext('2d').drawImage(im, 0, 0, w, h)
          ;(SECOND[rid] = SECOND[rid] || []).push(cv.toDataURL('image/jpeg', 0.6))
          lsSet(LS_SECOND, SECOND)
          openItem(rid)
        }
        im.src = ev.target.result
      }
      fr.readAsDataURL(f)
    })
  const hw = document.getElementById('heroWrap')
  if (hw && !hw.__bound) {
    hw.__bound = 1
    hw.addEventListener(
      'scroll',
      () => {
        const i = Math.round(hw.scrollLeft / Math.max(1, hw.clientWidth))
        document.querySelectorAll('#heroDots i').forEach((d, j) => d.classList.toggle('on', j === i))
      },
      { passive: true },
    )
  }
}
export function initDetails() {
  REV_TAGS = ['材质差', '没有场景', '不知道怎么搭配', '穿着不太舒服', '穿着不出彩', '难打理']

  REV_LIKE = ['品质好', '实穿性强', '穿着舒服', '容易打理']

  REV = lsGet(LS_REV, {}) || {}
  /* ---------- 点评：从一句话里识别原因 ---------- */
  REV_AUTO = [
    { k: '穿着不太舒服', w: ['扎', '痒', '勒', '磨', '卡脖子', '闷', '紧绷', '硌', '刺'] },
    { k: '材质差', w: ['起球', '掉色', '褪色', '变形', '勾丝', '扎人', '有味道', '太透', '静电'] },
    { k: '没有场景', w: ['没场合', '没机会穿', '穿不出去', '没地方穿', '上班不能穿', '太隆重'] },
    { k: '不知道怎么搭配', w: ['不会搭', '配不上', '难配', '搭不了', '没有能搭的'] },
    { k: '穿着不出彩', w: ['显胖', '显矮', '显壮', '显黑', '老气', '土气', '没气质'] },
    { k: '难打理', w: ['难洗', '要干洗', '不能机洗', '要熨', '粘毛', '容易皱'] },
  ]

  SGOVR = lsGet(LS_SG, {}) || {}

  ITEMS.forEach((it) => {
    const o = SGOVR[revKey(it)]
    if (Array.isArray(o)) it.sg = o.slice()
  })

  META = lsGet(LS_META, {})
}
