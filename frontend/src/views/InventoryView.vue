<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import type { Item } from '../types'
import { tab, updates } from '../screen'
import {
  ITEMS,
  S,
  L1,
  catOf,
  catCount,
  isRet,
  subOf,
  subList,
  money,
  RETIRED,
} from '../domain/inventory'
import { sgMatch, sgLabel, bindSubDrag, syncTopH } from '../domain/browse'
import Favorite from '../components/Favorite.vue'
const limit = ref(30),
  query = ref<string>(S.q)
const seasons = [
  ['全部', '全部季节'],
  ['冬', '冬天'],
  ['春秋', '春秋'],
  ['夏', '夏天'],
  ['未标', '没标季节'],
]
const selection = computed(() => {
  const version = updates.value
  const all = ITEMS as Item[]
  const cat: string = S.cat,
    sub: string = S.sub,
    season: string = S.wsg || '全部',
    sort: string = S.sort
  const names = new Set<string>([...L1, ...all.map(catOf)])
  const rail = ['全部', ...[...names].filter((c) => c && c !== RETIRED && c !== '全部' && catCount(c))]
  if (catCount(RETIRED)) rail.push(RETIRED)
  const inCat = all.filter((it) =>
    cat === RETIRED ? isRet(it) : !isRet(it) && (cat === '全部' || catOf(it) === cat),
  )
  const subs: { s: string; n: number }[] =
    cat === '全部' || cat === RETIRED ? [] : [{ s: '全部', n: inCat.length }, ...subList(cat)]
  const candidates = sub === '全部' ? inCat : inCat.filter((it) => subOf(it) === sub)
  return {
    version,
    cat,
    sub,
    season,
    sort,
    rail,
    subs,
    candidates,
    counts: seasons.map(([k, t]) => ({ k, t, n: candidates.filter((it) => sgMatch(it, k)).length })),
  }
})
const matches = computed(() => {
  const { candidates, season, sort } = selection.value
  const q = query.value.trim().toLowerCase()
  return candidates
    .filter(
      (it) =>
        sgMatch(it, season) &&
        (sort !== 'untag' || (!it.s && !it.f)) &&
        (!q || [it.n, it.b, it.c].join('').toLowerCase().includes(q)),
    )
    .sort((a, b) => {
      const idle = Number(a.st === '闲置') - Number(b.st === '闲置')
      if (idle) return idle
      const diff = (b.p || 0) - (a.p || 0)
      if (sort === 'wear') return (b.w || 0) - (a.w || 0) || diff
      if (sort === 'price') return diff
      return (b.dt || '').localeCompare(a.dt || '')
    })
})
watch(updates, () => {
  query.value = S.q
  limit.value = 30
  nextTick(bindSubDrag)
})
watch(
  query,
  (q) => {
    S.q = q
    limit.value = 30
  },
  { flush: 'sync' },
)
function scroll() {
  if (
    tab.value === 'wardrobe' &&
    document.documentElement.scrollHeight - window.scrollY - innerHeight < 700 &&
    limit.value < matches.value.length
  )
    limit.value += 30
}
onMounted(() => {
  syncTopH()
  bindSubDrag()
  window.addEventListener('scroll', scroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', scroll))
</script>
<template>
  <div class="wtop">
    <div class="search">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
        <circle cx="11" cy="11" r="6.4" />
        <path d="M15.8 15.8L20 20" />
      </svg>
      <input id="q" v-model="query" placeholder="搜名字、品牌或编号" />
    </div>
    <button class="additem" data-act="additem" aria-label="录入单品">
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      >
        <path d="M3 10h14M10 3v14" />
      </svg>
    </button>
  </div>
  <div class="wbrowse">
    <aside class="rail">
      <button
        v-for="c in selection.rail"
        :key="c"
        class="railitem"
        :class="{ on: c === selection.cat }"
        data-act="cat"
        :data-c="c"
      >
        <span class="rn">{{ c }}</span><span class="rc">{{ catCount(c) }}</span>
      </button>
    </aside>
    <div class="pane">
      <div class="wfilter" id="wFilter">
        <div class="sgchips">
          <button
            v-for="{ k, t, n } in selection.counts"
            :key="k"
            class="sgchip"
            :class="{ on: k === selection.season }"
            data-act="wsg"
            :data-k="k"
          >
            {{ t }} {{ n }}
          </button>
        </div>
        <div v-if="selection.subs.length" id="subChips" class="subchips" :key="selection.version">
          <button
            v-for="{ s, n } in selection.subs"
            :key="s"
            class="subchip"
            :class="{ on: s === selection.sub }"
            data-act="sub"
            :data-s="s"
          >
            {{ s }} {{ n }}
          </button>
        </div>
      </div>
      <div class="grid" id="wGrid">
        <article
          v-for="it in matches.slice(0, limit)"
          :key="it.i"
          class="ic"
          data-act="item"
          :data-r="it.i"
        >
          <img
            v-if="it.img"
            class="pic"
            :src="it.img + (it.img.startsWith('/api/wardrobe/images/') ? '?thumb=true' : '')"
            :alt="it.c"
          />
          <div v-else class="pic ph">
            <span>{{ it.c }}</span>
          </div>
          <Favorite v-if="it.s === '喜欢'" />
          <div class="meta">
            <span class="code">{{ it.c }}</span><span class="nm">{{ it.n }}</span
            ><span class="px">{{ money(it.p) }}{{ it.w ? ' · 穿' + it.w + '次' : '' }}</span
            ><span v-if="sgLabel(it)" class="sg">{{ sgLabel(it) }}</span>
          </div>
        </article>
        <div v-if="!matches.length" class="empty" style="grid-column: 1/-1">
          <template v-if="ITEMS.length"
            >没有符合条件的单品。<br /><button class="mini ghost" data-act="resetFilters">
              清除筛选
            </button></template
          >
          <template v-else>衣橱还是空的，点右上角 ＋ 添加第一件单品。</template>
        </div>
      </div>
    </div>
  </div>
</template>
