<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
const clock = ref(''),
  scale = ref(1)
function fit() {
  scale.value = Math.min(1, (innerHeight - 36) / 902, (innerWidth - 40) / 430)
}
function tick() {
  clock.value = new Date().toTimeString().slice(0, 5)
}
let timer: number
onMounted(() => {
  document.body.classList.add('studio')
  fit()
  tick()
  timer = window.setInterval(tick, 10000)
  window.addEventListener('resize', fit)
})
onUnmounted(() => {
  document.body.classList.remove('studio')
  clearInterval(timer)
  window.removeEventListener('resize', fit)
})
</script>
<template>
  <div class="device" :style="{ transform: 'translate(-50%,-50%) scale(' + scale + ')' }">
    <i></i><i></i><i></i>
    <div class="glass">
      <div class="phone-status" aria-hidden="true">
        <time>{{ clock }}</time
        ><span class="island"></span>
        <svg width="76" height="16" viewBox="0 0 76 16" fill="currentColor">
          <path d="M0 14V9h3v5zm5 0V7h3v7zm5 0V4h3v10zm5 0V2h3v12z" />
          <path
            d="M24 5Q32 -2 40 5M27 8Q32 3 37 8M30 11Q32 9 34 11"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
          />
          <circle cx="32" cy="13" r="1.3" />
          <rect x="48" y="2" width="24" height="12" rx="3.5" fill="none" stroke="#666" />
          <rect x="50" y="4" width="19" height="8" rx="2" />
          <path d="M74 6q3 2 0 4z" />
        </svg>
      </div>
      <iframe title="iPhone 17 衣橱预览" src="/"></iframe>
      <div class="home-line"></div>
    </div>
  </div>
</template>
