<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Session, Tab } from './types'
import { useSync } from './useSync'
import { configure, tab, updates, add, record } from './screen'
import { start } from './domain/start'
import { setTab, openTrash } from './domain/actions'
import { catCount } from './domain/inventory'
import InventoryView from './views/InventoryView.vue'
import CalendarView from './views/CalendarView.vue'
import LooksView from './views/LooksView.vue'
import AccountView from './views/AccountView.vue'
import RecordForm from './components/RecordForm.vue'
import AddGarment from './components/AddGarment.vue'
const props = defineProps<{ session: Session }>()
const { status, problem, sync, logout, ready, storage } = useSync(props.session)
const started = ref(false)
const tabs: Record<Tab, [string, string, string]> = {
  wardrobe: ['衣橱', '衣橱', ''],
  cal: ['日历', '打卡', '提前排好，早上不用想'],
  look: ['搭配', '搭配', '从库里凑一套'],
  me: ['我的', '我的', ''],
}
const subtitle = computed(() => {
  if (tab.value !== 'wardrobe') return tabs[tab.value][2]
  return started.value && updates.value ? catCount('全部') + ' 件在库' : ''
})
// Keep the form in the sliding sheet until its CSS transform finishes.
function leaveForm(form: Element, done: () => void) {
  form.setAttribute('inert', '')
  const slide = form.parentElement
    ?.getAnimations()
    .find(
      (animation) => 'transitionProperty' in animation && animation.transitionProperty === 'transform',
    )
  if (slide) slide.finished.then(done, done)
  else done()
}
onMounted(() => {
  configure(storage)
  start()
  ready()
  started.value = true
})
</script>
<template>
  <div class="app">
    <header class="topbar">
      <div>
        <span class="tb-title" id="tbTitle">{{ tabs[tab][1] }}</span>
        <span v-if="subtitle" class="tb-sub" id="tbSub">{{ subtitle }}</span>
      </div>
      <div class="tb-right" id="tbRight"></div>
    </header>
    <main>
      <section id="v-wardrobe" class="view" :class="{ on: tab === 'wardrobe' }">
        <InventoryView v-if="started" />
      </section>
      <section id="v-cal" class="view" :class="{ on: tab === 'cal' }"><CalendarView /></section>
      <section id="v-look" class="view" :class="{ on: tab === 'look' }"><LooksView /></section>
      <section id="v-me" class="view" :class="{ on: tab === 'me' }">
        <AccountView
          :uid="session.uid"
          :username="session.username"
          :status="status"
          :problem="problem"
          @sync="sync"
          @trash="openTrash"
          @logout="logout"
        />
      </section>
    </main>
  </div>
  <button v-if="problem && tab !== 'me'" class="sync-alert" role="status" @click="sync">
    {{ status }}
  </button>
  <nav class="tabbar" id="tabbar">
    <button
      v-for="([name], k) in tabs"
      :key="k"
      class="tab"
      :class="{ on: k === tab }"
      data-act="tab"
      :data-k="k"
      @click.stop="setTab(k)"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <template v-if="k === 'wardrobe'">
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </template>
        <template v-if="k === 'cal'">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" />
        </template>
        <template v-if="k === 'look'">
          <path d="M12 3l2.2 4.5 5 .7-3.6 3.5.85 5-4.45-2.35-4.45 2.35.85-5-3.6-3.5 5-.7z" />
        </template>
        <template v-if="k === 'me'">
          <circle cx="12" cy="8" r="3.6" />
          <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
        </template>
      </svg>
      <span>{{ name }}</span>
    </button>
  </nav>
  <div id="mask" class="mask"></div>
  <div id="sheet" class="sheet">
    <div id="sheet-content" style="display: contents"></div>
    <Transition :css="false" @leave="leaveForm">
      <div v-if="record || add" style="display: contents">
        <RecordForm v-if="record" />
        <AddGarment v-else-if="add" v-bind="add" />
      </div>
    </Transition>
  </div>
</template>
