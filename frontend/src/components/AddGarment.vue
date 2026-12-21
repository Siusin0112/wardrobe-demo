<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { add } from '../screen'
import { saveNew, fieldError, mask, sheet } from '../domain/sheets'
import { toast } from '../domain/inventory'
import type { Item } from '../types'
const props = defineProps<{ categories: string[]; category: string; date: string }>()
const category = ref(props.category),
  date = ref(props.date),
  photo = ref(''),
  busy = ref(false)
const name = ref(''),
  brand = ref(''),
  color = ref(''),
  price = ref(''),
  note = ref('')
const nameInput = ref<HTMLInputElement>(),
  priceInput = ref<HTMLInputElement>(),
  dateInput = ref<HTMLInputElement>()
onMounted(() => {
  mask.classList.add('on')
  sheet.classList.add('on')
  sheet.scrollTop = 0
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  mask.classList.remove('on')
  sheet.classList.remove('on')
  document.body.style.overflow = ''
})
async function choose(e: Event) {
  const input = e.target as HTMLInputElement,
    file = input.files?.[0]
  if (!file) return
  const url = URL.createObjectURL(file)
  busy.value = true
  try {
    const im = new Image()
    im.src = url
    await im.decode()
    if (!input.isConnected) return
    const scale = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(im.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(im.naturalHeight * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(im, 0, 0, canvas.width, canvas.height)
    photo.value = canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    if (input.isConnected) toast('无法读取图片，请换一张 JPG 或 PNG 图片', 2200)
  } finally {
    URL.revokeObjectURL(url)
    busy.value = false
    input.value = ''
  }
}
function save() {
  const cost = price.value.trim(),
    k = category.value
  if (!name.value.trim()) return fieldError(nameInput.value, '请填写单品名称')
  if (cost && !/^\d{1,10}(?:\.\d{1,2})?$/.test(cost))
    return fieldError(priceInput.value, '价格须为非负数，最多两位小数')
  if (!dateInput.value?.validity.valid) return fieldError(dateInput.value, '请填写有效日期')
  const item: Item = {
    i: 'local_' + Date.now() + '_' + crypto.randomUUID(),
    n: name.value.trim(),
    c: k,
    k,
    cl: color.value.trim(),
    b: brand.value.trim(),
    p: cost ? Number(cost) : null,
    dt: date.value,
    no: note.value.trim(),
    img: photo.value,
    st: '在库',
    w: 0,
    sg: [],
    se: [],
    m: [],
    f: '',
    s: '',
  }
  saveNew(item)
}
</script>
<template>
  <div class="sh-grab"><i></i></div>
  <div class="sh-body">
    <div class="sec-title" style="margin-top: 2px">
      <span class="t">录入单品</span
      ><span class="m"
        ><button class="mini ghost" data-act="close" @click.stop="add = null">取消</button></span
      >
    </div>
    <div class="addph">
      <label class="phslot">
        <template v-if="photo"
          ><img :src="photo" alt="" /><button
            class="phx"
            type="button"
            data-act="addphclear"
            @click.prevent.stop="photo = ''"
          >
            ×
          </button></template
        >
        <span v-else>＋<em>加图片</em></span>
        <input id="addPhFile" type="file" accept="image/*" :disabled="busy" @change="choose" />
      </label>
    </div>
    <input
      class="fld"
      id="addName"
      ref="nameInput"
      v-model="name"
      placeholder="名称（必填，比如 深绿长风衣）"
    />
    <div class="sec-title"><span class="t">品类</span><span class="m">单选</span></div>
    <div class="chips" style="padding: 0 0 4px">
      <button
        v-for="c in categories"
        :key="c"
        class="chip"
        :class="{ on: category === c }"
        data-act="addcat"
        :data-c="c"
        @click.stop="category = c"
      >
        <span>{{ c }}</span>
      </button>
    </div>
    <div class="frow">
      <input class="fld" id="addCl" v-model="color" placeholder="颜色" /><input
        class="fld"
        id="addB"
        v-model="brand"
        placeholder="品牌"
      />
    </div>
    <div class="frow">
      <input
        class="fld"
        id="addP"
        ref="priceInput"
        v-model="price"
        placeholder="实付价"
        aria-label="实付价"
        inputmode="decimal"
      /><input class="fld" id="addD" ref="dateInput" v-model="date" aria-label="购买日期" type="date" />
    </div>
    <div class="sec-title"><span class="t">一句备注</span><span class="m">可留空 · 也可以说</span></div>
    <textarea id="addNo" v-model="note" placeholder="为什么买、什么场合穿、手感如何"></textarea>
    <button class="vbtn" data-act="voice" data-t="addNo" data-label="语音记一句">
      <span class="vdot"></span>语音记一句
    </button>
    <div style="height: 14px"></div>
    <button class="btn" data-act="addsave" :disabled="busy" @click.stop="save">
      {{ busy ? '处理图片中…' : '存进衣橱' }}
    </button>
    <div class="hint" style="margin-top: 10px">保存后自动同步，可在「我的」查看进度。</div>
    <div style="height: 6px"></div>
  </div>
</template>
