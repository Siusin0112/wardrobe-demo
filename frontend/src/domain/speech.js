import { renderToday } from './outfits.js'
import { renderDecide } from './wishlist.js'
import { S, CATS } from './inventory.js'
export let SR
export let V
export let MOOD_WORDS
/* 把口语里的填充词、重复、口头禅压掉，留下能落表的一句 */
export function tidySpeech(s) {
  let t = ' ' + String(s || '').replace(/\s+/g, ' ') + ' '
  t = t.replace(/[嗯额呃哦噢啊诶呀唉]+/g, ' ')
  t = t.replace(/那个|内个|就是说|你知道吧|对吧|怎么说呢|怎么说|反正吧|反正/g, ' ')
  t = t.replace(/(^|[，。！？、\s])然后(呢)?/g, '$1')
  t = t.replace(/(就是|然后|这个|那个)(就是|然后|这个|那个)+/g, '$1')
  t = t.replace(/(觉得|说|是|好|行|对)吧/g, '$1')
  t = t.replace(/吧(?=[，。！？\s]|$)/g, '')
  t = t.replace(/^\s*(就是|然后|这个|那个)[，,\s]*/, '')
  for (let i = 0; i < 3; i++) {
    t = t.replace(/([^\x00-\x7F])\s+([^\x00-\x7F])/g, '$1$2')
    t = t.replace(/([，。！？、])\s+/g, '$1')
    t = t.replace(/\s+([，。！？、])/g, '$1')
  }
  t = t.replace(/[，、]\s*[，、]+/g, '，')
  t = t.replace(/^[，、\s]+|[，。、\s]+$/g, '')
  t = t.replace(/([^，。！？\s]{2,8})\1+/g, '$1')
  if (t.length > 48) {
    const cut = t.slice(0, 48)
    const p = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('。'))
    t = p > 16 ? cut.slice(0, p) : cut + '…'
  }
  return t
}

export function wNoteVoice(btn) {
  const el = document.getElementById('wNote')
  if (!el) return
  const base = String(el.value || '').trim()
  voiceRun(btn, (fin, tmp, final) => {
    const raw = (fin || '') + (tmp || '')
    if (!raw && !final) return
    const said = String(fin || '').trim()
    if (final && said) {
      const clean = tidySpeech(said) || said
      el.value = base ? (base + '，' + clean).replace(/，{2,}/g, '，') : clean
    } else {
      el.value = base ? base + '，' + raw : raw
    }
    S.wNote = el.value
  })
}

export function voiceStop() {
  try {
    V.recog && V.recog.stop()
  } catch (e) {}
  V.on = false
}

export function vReset(btn) {
  if (!btn) return
  btn.classList.remove('on')
  btn.innerHTML = '<span class="vdot"></span>' + (btn.dataset.label || '说一句')
}

export function voiceRun(btn, onText) {
  if (!SR) {
    alert('当前浏览器不支持网页语音识别。\n点一下输入框，用键盘上那个麦克风说，一样能转成字。')
    return
  }
  if (V.on) {
    voiceStop()
    vReset(document.querySelector('.vbtn.on'))
    return
  }
  let fin = ''
  const r = new SR()
  r.lang = 'zh-CN'
  r.continuous = true
  r.interimResults = true
  r.onresult = (e) => {
    let tmp = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const x = e.results[i]
      if (x.isFinal) fin += x[0].transcript
      else tmp += x[0].transcript
    }
    onText(fin, tmp, false)
  }
  r.onerror = (ev) => {
    V.on = false
    vReset(btn)
    if (ev.error === 'not-allowed') alert('没有麦克风权限。到浏览器设置里允许这个页面用麦克风再试。')
  }
  r.onend = () => {
    V.on = false
    vReset(btn)
    onText(fin, '', true)
  }
  V.recog = r
  V.on = true
  try {
    r.start()
  } catch (e) {
    V.on = false
    return
  }
  if (btn) {
    btn.classList.add('on')
    btn.innerHTML = '<span class="vdot"></span>正在听，说完点一下'
  }
}

export function voiceStart(id, btn) {
  id = id || 'feel'
  const el = document.getElementById(id)
  const b = btn || document.querySelector('.vbtn[data-t="' + id + '"]')
  if (!SR && el) {
    el.focus()
  }
  const base = el ? String(el.value || '').trim() : ''
  voiceRun(b, (fin, tmp, final) => {
    if (!el) return
    el.value = (base ? base + ' ' : '') + fin + tmp
    el.dispatchEvent(new Event('input'))
  })
}
/* 说一句 → 解析买不买字段 */
export function parseDecide(txt) {
  const t = String(txt || '').replace(/[，,。；;]/g, ' ')
  let times = null,
    price = null
  const tm = t.match(/(\d+)\s*次/)
  if (tm) times = Number(tm[1])
  const pm = t.match(/(\d+(?:\.\d+)?)\s*(?:元|块钱|块|rmb|RMB)/)
  if (pm) price = Number(pm[1])
  if (price == null) {
    const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n !== times)
    if (nums.length) price = Math.max(...nums)
  }
  let name = t
    .replace(/(?:一年|每年|1年)?\s*(?:大概|可能|估计)?\s*穿\s*\d+\s*次/g, ' ')
    .replace(/\d+\s*次/g, ' ')
    .replace(/(\d+(?:\.\d+)?)\s*(?:元|块钱|块|rmb|RMB)/g, ' ')
    .replace(/^(?:买|想买|看中|看上|想入|这件|一个|一条|一双)\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
  name = name
    .replace(/\d+(?:\.\d+)?\s*$/, '')
    .replace(/^(?:一条|一件|一双|一个|一只|一款|一件儿)\s*/, '')
  name = name.replace(/^[的和与、\s]+|[的和与、\s]+$/g, '').replace(/\s{2,}/g, ' ')
  let cat = null
  const alias = {
    外套: ['大衣', '风衣', '夹克', '皮衣', '西装', '羽绒'],
    裤装: ['裤'],
    裙子: ['半裙', '百褶裙', '短裙', '连衣裙', '长裙', '连衣'],
    鞋: ['鞋', '靴', '乐福', '玛丽珍'],
    包: ['包', '托特', '腋下包', '双肩'],
    配饰: ['围巾', '耳环', '项链', '帽', '腰带', '墨镜'],
    针织: ['毛衣', '针织', '开衫', '羊绒'],
    T恤: ['T恤', '短袖', '体恤'],
    衬衫: ['衬衫', '衬衣'],
    吊带: ['吊带', '背心'],
  }
  for (const [k, ws] of Object.entries(alias)) {
    if (ws.some((w) => t.includes(w))) {
      cat = k
      break
    }
  }
  if (!cat)
    for (const c of CATS) {
      if (c !== '全部' && t.includes(c)) {
        cat = c
        break
      }
    }
  if (name.length > 24) name = name.slice(0, 24)
  return { name, price, times, cat }
}

export function decideVoice(btn) {
  voiceRun(btn, (fin, tmp, final) => {
    if (!final) return
    const r = parseDecide(fin)
    if (!r.name && r.price == null) {
      alert('没太听清。可以说「黑色托特包 899 元 一年穿 30 次」这样。')
      return
    }
    if (r.name) S.dName = r.name
    if (r.cat) S.dCat = r.cat
    if (r.price != null) S.dPrice = String(r.price)
    if (r.times != null) S.dTimes = String(r.times)
    renderDecide()
  })
}

export function whyVoice(btn) {
  voiceRun(btn, (fin, tmp, final) => {
    if (!final) return
    const t = fin.trim()
    if (!t) {
      alert('没听清，再说一次。')
      return
    }
    S.anchorWhy = t
    const tags = []
    MOOD_WORDS.forEach(([tag, ws]) => {
      if (ws.some((w) => t.includes(w))) tags.push(tag)
    })
    if (t.includes('显高') || t.includes('高一点') || t.includes('身材')) tags.push('中性')
    S.anchorTags = tags
    renderToday()
  })
}
/* 说一句场合 */
export function sceneVoice(btn) {
  voiceRun(btn, (fin, tmp, final) => {
    if (!final) return
    const t = fin
    const map = [
      ['通勤', ['通勤', '上班', '公司', '办公室']],
      ['约会', ['约会', '约人', '见面']],
      ['居家', ['居家', '在家', '家里', '宅']],
      ['运动', ['运动', '健身', '跑步', '游泳', '瑜伽']],
      ['正式场合', ['正式', '面试', '开会', '婚礼', '年会', '典礼']],
    ]
    for (const [sc, ws] of map) {
      if (ws.some((w) => t.includes(w))) {
        S.scene = sc
        renderToday()
        return
      }
    }
    alert('没听出场合。可以说「今天通勤」或「晚上约会」。')
  })
}
export function initSpeech() {
  SR = window.SpeechRecognition || window.webkitSpeechRecognition

  V = { on: false, recog: null }
  /* 说一句选择理由 */
  MOOD_WORDS = [
    ['法式', ['法式', '优雅', '女人味', '浪漫']],
    ['文艺', ['文艺', '松弛', '复古感', '慵懒']],
    ['街头', ['街头', '酷', '帅', '潮流', '有个性']],
    ['中性', ['中性', '干净', '利落', '极简']],
    ['休闲', ['休闲', '舒服', '随便', '日常']],
    ['运动', ['运动', '活力', '轻']],
    ['度假', ['度假', '海边', '旅行']],
    ['正式', ['正式', '端庄', '见客户']],
  ]
}
