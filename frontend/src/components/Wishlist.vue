<script setup lang="ts">
import { WISH, DEC, wishInspList, wishCover, wishLive, wishDone } from '../domain/wishlist'
import type { Wish, Decision } from '../types'
const groups = [wishLive(), wishDone()].map((group: Wish[]) =>
  group.map((w) => ({ w, index: WISH.indexOf(w), cover: wishCover(w), links: wishInspList(w) })),
)
const decisions = (DEC as Decision[]).slice().sort((x, y) => (y.dt || '').localeCompare(x.dt || ''))
</script>
<template>
  <div class="insp-top">
    <div>
      <span class="t">待购清单</span><span class="m">{{ groups[0].length }} 件想买</span>
    </div>
  </div>
  <div v-if="!groups[0].length" class="empty">
    还没有想买的。<br />在灵感里看到「就差这一件」，<br />点灵感详情里的「这套还缺一件」加进来。
  </div>
  <template v-for="(group, n) in groups" :key="n">
    <component
      :is="n ? 'details' : 'div'"
      v-if="group.length"
      :class="n ? 'dgroup' : ''"
      :style="n ? '' : 'display:contents'"
    >
      <summary v-if="n">
        <span>已了结 {{ group.length }} 件</span><span class="dd">点开看是哪几件</span>
      </summary>
      <div class="wlist">
        <div
          v-for="{ w, index, cover, links } in group"
          :key="index"
          class="wrow"
          data-act="wishopen"
          :data-i="index"
        >
          <div class="wlead">
            <img v-if="cover" :src="cover" alt="" /><span v-else class="wph">{{
              (w.cat || '待').slice(0, 1)
            }}</span>
          </div>
          <div class="wtx">
            <b>{{ w.nm || '未命名' }}</b
            ><span
              >{{ [w.cat, w.cl, n ? '' : w.mt].filter(Boolean).join(' · ') || '—'
              }}{{ !n && w.price ? ' · ¥' + w.price : '' }}</span
            ><span v-if="!n && links.length" class="wfrom"
              >灵感 {{ links.length }} 条：{{ String(links[0].t || '').slice(0, 14) }}</span
            >
          </div>
          <span class="wst" :class="{ mid: w.st === '决策中' }">{{ w.st || '想买' }}</span>
        </div>
      </div></component
    >
  </template>
  <template v-if="decisions.length">
    <div class="sec-title" style="margin-top: 20px">
      <span class="t">已决策</span><span class="m">{{ decisions.length }} 条 · 全部保留</span>
    </div>
    <div class="dlist">
      <div v-for="(d, i) in decisions" :key="i" class="drow2" data-act="decopen" :data-i="i">
        <div class="dtx2">
          <b>{{ d.nm || '未命名' }}</b
          ><span
            >{{ d.dt || '' }}{{ d.cost ? ' · 单次 ¥' + d.cost : ''
            }}{{ d.sets != null ? ' · 能搭 ' + d.sets + ' 套' : '' }}</span
          >
        </div>
        <span class="vb" :class="d.tone || 'mid'">{{ d.concl || '—' }}</span>
      </div>
    </div></template
  >
  <div style="height: 76px"></div>
  <div class="wfab"><button data-act="wishadd">＋ 加一件</button></div>
</template>
