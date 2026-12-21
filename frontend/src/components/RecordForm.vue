<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { record } from '../screen'
import { mask, sheet } from '../domain/sheets'
import { S, SCENES, toast } from '../domain/inventory'
import { saveCheck } from '../domain/checkins'
import { openPicker } from '../domain/picker'
import Picture from './Picture.vue'
const busy = ref(false)
onMounted(() => {
  sheet.classList.add('on')
  mask.classList.add('on')
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  if (!record.value) {
    sheet.classList.remove('on')
    mask.classList.remove('on')
    document.body.style.overflow = ''
  }
})
function feel(event: Event) {
  S.feel = (event.target as HTMLTextAreaElement).value
}
async function photo(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const initial = record.value,
    url = URL.createObjectURL(file)
  busy.value = true
  try {
    const im = new Image()
    im.src = url
    await im.decode()
    if (!initial || initial !== record.value) return
    const cv = document.createElement('canvas')
    cv.width = Math.min(760, im.width)
    cv.height = Math.round((im.height * cv.width) / im.width)
    cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height)
    S.recPh = cv.toDataURL('image/jpeg', 0.66)
    record.value = { ...initial, photo: S.recPh }
  } catch {
    toast('无法读取图片，请换一张图片', 2200)
  } finally {
    busy.value = false
    URL.revokeObjectURL(url)
  }
}
function pick() {
  record.value = null
  nextTick(() => openPicker('record'))
}
import { nextTick } from 'vue'
</script>
<template>
  <template v-if="record">
    <div class="sh-grab"><i></i></div>
    <div class="sh-body">
      <div class="sec-title" style="margin-top: 2px">
        <span class="t"
          >记录 {{ Number(record.date.slice(5, 7)) }} 月 {{ Number(record.date.slice(8)) }} 日</span
        ><span class="m">{{
          record.picked.length ? '已选 ' + record.picked.length + ' 件' : '还没选'
        }}</span>
      </div>
      <label class="recph"
        ><template v-if="record.photo"
          ><img :src="record.photo" alt="" /><span class="rph">换一张</span></template
        ><span v-else class="rphi">＋ 拍一张 / 传今天的全身照<em>不穿这身也能只记穿搭</em></span>
        <input type="file" accept="image/*" id="recPhFile" :disabled="busy" @change="photo"
      /></label>
      <div class="picked">
        <div v-for="it in record.picked" :key="it.i" class="pk">
          <Picture :item="it" /><button class="x" data-act="unpick" :data-r="it.i">×</button
          ><span class="lb">{{ it.c }}</span>
        </div>
        <button class="addbtn" data-act="picker" :disabled="busy" @click.stop="pick">
          <span style="font-size: 18px; line-height: 1">+</span><span>选单品</span>
        </button>
      </div>
      <div class="sec-title"><span class="t">场合</span><span class="m">单选</span></div>
      <div class="chips" style="padding-top: 0">
        <button
          v-for="scene in SCENES"
          :key="scene"
          class="chip"
          :class="{ on: S.scene === scene }"
          data-act="scene"
          :data-s="scene"
        >
          <span>{{ scene }}</span>
        </button>
      </div>
      <div class="sec-title">
        <span class="t">一句感受</span><span class="m">可留空 · 也可以说</span>
      </div>
      <textarea id="feel" placeholder="好穿吗？为什么穿这套？" :value="S.feel" @input="feel"></textarea>
      <button class="vbtn" data-act="voice" data-t="feel" data-label="语音记一句">
        <span class="vdot"></span>语音记一句
      </button>
      <div style="height: 14px"></div>
      <button class="btn" data-act="save" :disabled="busy" @click.stop="saveCheck">存下这条</button>
      <div style="height: 6px"></div>
    </div>
  </template>
</template>
