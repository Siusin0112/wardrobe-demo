<script setup lang="ts">
import { S, itemById } from '../domain/inventory'
import { curSeason, LSTY } from '../domain/outfits'
import { lookDiffNote, lookWhy, partWhy } from '../domain/wishlist'
import type { Item } from '../types'
import Favorite from './Favorite.vue'
import Picture from './Picture.vue'
const anchor: Item | undefined = S.anchor ? itemById(S.anchor) : undefined
const byItem = S.lookMode === 'item',
  season = S.lSg || curSeason()
const styles: string[] = S.lSty || [],
  flags = { layer: '要层次', rare: '穿得少的', newbuy: '最近买的' }
const prefs = Object.entries(flags)
  .filter(([k]) => S.lFlags?.[k])
  .map(([, v]) => v)
  .join(' ')
const looks: (Item & { label: string })[][] | null = S.looks
const note = looks?.length ? lookDiffNote(looks) : ''
function toggle(event: Event) {
  S.lFoldOpen = (event.target as HTMLDetailsElement).open
}
</script>
<template>
  <div class="seg">
    <button class="segbtn" :class="{ on: !byItem }" data-act="lmode" data-s="scene">按风格配</button>
    <button class="segbtn" :class="{ on: byItem }" data-act="lmode" data-s="item">按单品配</button>
  </div>
  <template v-if="byItem">
    <div class="sec-title" style="margin-top: 2px">
      <span class="t">想穿的是哪件</span><span class="m">围绕它配</span>
    </div>
    <div v-if="anchor" class="anchor">
      <Picture :item="anchor" />
      <div class="an">
        <b>{{ anchor.n }}</b
        ><span>{{ anchor.c }} · {{ anchor.k }} · {{ anchor.cl || '—' }}</span>
      </div>
      <button class="mini" data-act="anchor">换一件</button>
    </div>
    <button v-else class="btn ghost" data-act="anchor" style="padding: 17px; font-size: 13.5px">
      ＋ 选一件想穿的
    </button>
    <div style="height: 10px"></div>
  </template>
  <details class="lfold" :open="S.lFoldOpen" @toggle="toggle">
    <summary>
      <span>风格 · 季节 · 偏好</span
      ><span class="dd"
        >{{ styles.join('/') || '没选风格' }} · {{ season }}{{ prefs ? ' · ' + prefs : '' }}</span
      >
    </summary>
    <div class="fb">
      <div class="sec-title"><span class="t">今天想要什么</span><span class="m">可多选</span></div>
      <div class="chips wrap" style="padding-top: 0">
        <button
          v-for="k in LSTY"
          :key="k"
          class="chip"
          :class="{ on: styles.includes(k) }"
          data-act="lsty"
          :data-s="k"
        >
          <span>{{ k }}</span>
        </button>
      </div>
      <div class="sec-title" style="margin-top: 14px">
        <span class="t">什么季节</span><span class="m">默认当月</span>
      </div>
      <div class="chips" style="padding-top: 0">
        <button
          v-for="k in ['冬', '春秋', '夏']"
          :key="k"
          class="chip"
          :class="{ on: season === k }"
          data-act="lsg"
          :data-s="k"
        >
          <span>{{ k }}</span>
        </button>
      </div>
      <div class="sec-title" style="margin-top: 14px">
        <span class="t">今天去哪 / 一句话</span><span class="m">可不填</span>
      </div>
      <input id="lkEv" class="inspScIn" placeholder="比如 去迪士尼、想拍照、见客户" v-model="S.lEv" />
      <div class="sec-title" style="margin-top: 14px">
        <span class="t">额外偏好</span><span class="m">可开可关</span>
      </div>
      <div class="chips" style="padding-top: 0">
        <button
          v-for="(label, k) in flags"
          :key="k"
          class="chip"
          :class="{ on: S.lFlags?.[k] }"
          data-act="lflag"
          :data-k="k"
        >
          <span>{{ label }}</span>
        </button>
      </div>
      <div style="height: 6px"></div>
    </div>
  </details>
  <div style="height: 12px"></div>
  <button class="btn" data-act="gen">
    {{ byItem ? (anchor ? '围绕它配三套' : '先选一件单品') : '给我配三套' }}
  </button>
  <div id="looks" style="margin-top: 16px">
    <div v-if="!looks" class="empty">
      <template v-if="!byItem">先选风格和季节，<br />点上面按钮会出三套可替换的组合</template
      ><template v-else-if="anchor"
        >挑好风格和季节，点上面按钮<br />会围绕这件把上下装和配件补齐</template
      ><template v-else>先挑一件想穿的主角，<br />再点上面按钮补齐其它</template>
    </div>
    <div v-else-if="!looks.length" class="empty">这个品类组合还凑不齐，换一个场合试试</div>
    <div v-if="note" class="lnote">{{ note }}</div>
    <div v-for="(lk, i) in looks" :key="i" class="look">
      <div class="lt">
        <b>方案 {{ ['一', '二', '三'][i] }}</b
        ><em>{{ lk.length }} 件 · {{ styles.slice(0, 2).join('＋') || '基础' }} · {{ season }}</em>
      </div>
      <div class="lookrow">
        <div v-for="p in lk" :key="p.i" class="lk" data-act="item" :data-r="p.i">
          <Picture :item="p" /><Favorite v-if="p.s === '喜欢'" /><span
            class="c"
            :style="p.i === S.anchor ? 'color:#A78A5C;font-weight:600' : ''"
            >{{ p.c }}{{ p.i === S.anchor ? ' 主角' : '' }}</span
          >
        </div>
      </div>
      <p class="lwhy">{{ lookWhy(lk) }}</p>
      <div v-if="byItem" class="lookacts">
        <button class="mini ghost libsave" data-act="savelook" :data-n="i">存进穿搭库</button
        ><button class="mini ghost" data-act="lookplanday" :data-n="i">排进这周</button>
      </div>
      <div class="lpl">
        <div v-for="p in lk" :key="p.i" class="lprow">
          <b>{{ p.label }}</b
          ><span>{{ p.c }} · {{ (p.n || '').slice(0, 12) }}</span
          ><em>{{ partWhy(p, lk) }}</em>
        </div>
      </div>
    </div>
  </div>
  <div style="height: 10px"></div>
</template>
