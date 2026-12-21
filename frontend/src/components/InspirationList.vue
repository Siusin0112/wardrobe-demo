<script setup lang="ts">
import { INSP, ISG, ISTY, inspPhs } from '../domain/inspiration'
import { S } from '../domain/inventory'
import type { Inspiration } from '../types'
const rows = (INSP as Inspiration[]).map((x, i) => ({ x, i, photos: inspPhs(x) as string[] }))
const archive = rows.filter((o) => o.x.ar)
const current = rows.filter(
  ({ x }) =>
    !x.ar &&
    (S.iSg === '全部' || x.sg?.includes(S.iSg)) &&
    (S.iSty === '全部' || x.sty === S.iSty || x.sty2 === S.iSty) &&
    (!S.iLink || x.ids?.length),
)
const total = rows.length - archive.length
const groups = [
  { label: '季节', values: ['全部', ...ISG], type: 'sg', active: S.iSg },
  { label: '风格', values: ['全部', ...ISTY], type: 'sty', active: S.iSty },
]
</script>
<template>
  <div class="insp-top">
    <div>
      <span class="t">灵感本</span
      ><span class="m">{{ current.length === total ? total : current.length + ' / ' + total }} 条</span>
    </div>
    <div style="display: flex; gap: 8px; align-items: center">
      <button class="mini" data-act="tagsopen">标签</button
      ><button class="insp-add" data-act="inspadd">＋ 记一条</button>
    </div>
  </div>
  <div class="ifbar">
    <div v-for="g in groups" :key="g.type" class="ifrow">
      <span class="ifl">{{ g.label }}</span
      ><button
        v-for="k in g.values"
        :key="k"
        class="ichip"
        :class="{ on: k === g.active }"
        data-act="ifilter"
        :data-t="g.type"
        :data-v="k"
      >
        {{ k }}
      </button>
    </div>
    <div class="ifrow">
      <span class="ifl">能搭吗</span
      ><button
        class="ichip"
        :class="{ on: S.iLink }"
        data-act="ifilter"
        data-t="link"
        :data-v="S.iLink ? 0 : 1"
      >
        只看衣柜能搭的
      </button>
    </div>
  </div>
  <div v-if="!current.length" class="empty">
    <template v-if="S.iLink && !rows.some((o) => o.x.ids?.length)"
      >还没有任何灵感关联到衣柜单品。<br />点开一条，把衣柜里对得上的那几件挂上就能筛出来。<br /><br /></template
    >这个组合下暂时没有灵感。<br />换个筛选条件，或者点右上角记一条。
  </div>
  <template v-for="(group, index) in [current, archive]" :key="index">
    <component
      :is="index ? 'details' : 'div'"
      v-if="group.length"
      :class="index ? 'dgroup' : ''"
      :style="index ? 'margin-top:12px' : 'display:contents'"
    >
      <summary v-if="index">
        <span>已收起 {{ group.length }} 条</span><span class="dd">买过的 / 不感兴趣了</span>
      </summary>
      <div class="inspgrid" :class="{ arch: index }">
        <button v-for="{ i, x, photos } in group" :key="i" class="icard" data-act="inspopen" :data-i="i">
          <img v-if="photos.length" :src="photos[0]" alt="" />
          <div v-else class="noimg">{{ (x.t || '一条灵感').slice(0, 16) }}</div>
          <span v-if="photos.length > 1" class="cnt n2">{{ photos.length }} 张</span
          ><span v-if="x.ids?.length" class="cnt">配 {{ x.ids.length }} 件</span>
          <div class="cap">
            <p>{{ x.t || '（只有一套搭配，没写字）' }}</p>
            <span class="k"
              >{{ x.dt || '' }}{{ x.sty ? ' · ' + x.sty : ''
              }}{{ x.sg?.length ? ' · ' + x.sg.join('/') : '' }}{{ x.ar ? ' · ' + x.ar : '' }}</span
            >
          </div>
        </button>
      </div>
    </component>
  </template>
</template>
