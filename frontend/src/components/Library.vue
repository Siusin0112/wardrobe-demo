<script setup lang="ts">
import { LOOKS } from '../domain/plans'
import { itemById } from '../domain/inventory'
import { ootdList } from '../domain/outfits'
import type { Check, SavedLook, Item } from '../types'
defineProps<{ favorites: boolean }>()
const stars = (ootdList() as { c: Check }[]).map(({ c }) => ({
  ...c,
  caption:
    c.fe ||
    (c.ids || [])
      .map((id) => itemById(id)?.c)
      .filter(Boolean)
      .slice(0, 4)
      .join(' · ') ||
    '这套没写感受',
}))
const library = (LOOKS as SavedLook[])
  .map((l, index) => ({
    ...l,
    index,
    items: (l.ids || []).map((id) => itemById(id)).filter(Boolean) as Item[],
  }))
  .reverse()
</script>
<template>
  <template v-if="favorites">
    <div class="insp-top">
      <div>
        <span class="t">OOTD</span><span class="m">{{ stars.length }} 套</span>
      </div>
      <button class="insp-add" data-act="gotocal">去打卡本挑</button>
    </div>
    <div v-if="stars.length" class="inspgrid">
      <button v-for="(c, n) in stars" :key="n" class="icard ocard" data-act="ootdopen" :data-n="n">
        <img v-if="c.ph" :src="c.ph" alt="" />
        <div v-else class="noimg">这套没留照片</div>
        <span v-if="c.ids?.length" class="cnt">配 {{ c.ids.length }} 件</span>
        <div class="cap">
          <p>{{ c.caption }}</p>
          <span class="k">{{ c.d }}{{ c.sc ? ' · ' + c.sc : '' }}</span>
        </div>
      </button>
    </div>
    <div v-else class="empty">
      还没有 OOTD。<br />先照常在日历里记录一天，<br />再在当天卡片上点一下 ☆ ，这套就收进这里。
    </div>
  </template>
  <template v-else>
    <div class="insp-top">
      <div>
        <span class="t">穿搭库</span><span class="m">{{ library.length }} 套</span>
      </div>
    </div>
    <p class="libintro">搭好还没穿的方案都在这里。要看成片和心得，去 OOTD。</p>
    <div v-for="l in library" :key="l.index" class="libcard">
      <div class="librow">
        <div v-for="it in l.items" :key="it.i" class="lk" data-act="item" :data-r="it.i">
          <img v-if="it.img" :src="it.img" alt="" />
          <div v-else class="ph"></div>
          <span>{{ it.c }}</span>
        </div>
      </div>
      <div class="libmeta">
        <b>{{ l.t || '这套' }}</b
        ><span
          >{{ l.items.length }} 件{{ l.sty ? ' · ' + l.sty : '' }}{{ l.src ? ' · ' + l.src : '' }}</span
        >
      </div>
      <div class="libacts">
        <button class="mini" data-act="libplan" :data-i="l.index">排进某天</button
        ><button class="mini ghost" data-act="libdel" :data-i="l.index">删掉</button>
      </div>
    </div>
    <div v-if="!library.length" class="empty">
      还没有存下来的方案。<br />在单品详情页点「围绕它搭一套」，<br />搭好之后可以存进这里。
    </div>
  </template>
</template>
