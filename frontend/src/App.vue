<script setup lang="ts">
import { shallowRef, ref, onMounted } from 'vue'
import Desktop from './components/Desktop.vue'
import Login from './components/Login.vue'
import WardrobeApp from './WardrobeApp.vue'
import { forgetCache, loadCloud } from './sync'
import type { Session } from './types'
const desktop = window === window.top && matchMedia('(min-width: 700px) and (pointer: fine)').matches
const session = shallowRef<Session>()
const loading = ref(true)
const error = ref('')
onMounted(async () => {
  if (desktop) return
  try {
    session.value = await loadCloud()
  } catch (code) {
    forgetCache()
    if (code !== 401) error.value = '衣橱加载失败，请刷新重试'
  } finally {
    loading.value = false
  }
})
</script>
<template>
  <Desktop v-if="desktop" />
  <WardrobeApp v-else-if="session" :session="session" />
  <Login v-else :loading="loading" :error="error" />
</template>
