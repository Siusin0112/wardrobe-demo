<script setup lang="ts">
import Picture from '../components/Picture.vue'
import { computed } from 'vue'
import { calendar as cal } from '../screen'
const planned = computed(() => cal.value?.plans.filter((p) => p.planned).length || 0)
</script>
<template>
  <template v-if="cal">
    <div class="pstrip">
      <div class="sh">
        <span class="t">未来 7 天</span
        ><span class="m">{{ planned ? '已排 ' + planned + ' 天' : '还没排，点一天开始' }}</span>
      </div>
      <div class="pdays">
        <button
          v-for="p in cal.plans"
          :key="p.date"
          class="pday"
          :class="{ today: p.date === cal.today, miss: p.missing }"
          data-act="planopen"
          :data-d="p.date"
        >
          <span class="dw">{{ p.label }}</span><span class="dn">{{ Number(p.date.slice(8)) }}</span
          ><img v-if="p.photo" :src="p.photo" alt="" /><span v-else class="ph2">＋</span>
        </button>
      </div>
    </div>
    <div class="pcard">
      <template v-if="!cal.planned">
        <div class="ph">
          <b>今天还没安排</b><em>{{ cal.todayLabel }}</em>
        </div>
        <p style="margin: 0; font-size: 11.5px; color: #8c8577; line-height: 1.7">
          早上不想现想，就先排一套；不合适再换。
        </p>
        <div class="pbtns">
          <button class="main" data-act="planopen" :data-d="cal.today">安排今天</button>
        </div>
      </template>
      <template v-else>
        <div class="ph">
          <b>今天穿这套</b><em>{{ cal.style }}{{ cal.worn ? ' · 已打卡' : ' · 还没打卡' }}</em>
        </div>
        <div class="prow">
          <div
            v-for="(it, i) in cal.outfit"
            :key="it.i"
            class="pitem"
            data-act="planitem"
            :data-i="i"
            :data-r="it.i"
          >
            <button v-if="cal.editing" class="del" data-act="plandelshow" :data-i="i">−</button
            ><Picture :item="it" /><span class="c">{{ it.c }}</span>
          </div>
          <button v-if="cal.editing" class="pslot" data-act="planadd">＋</button>
        </div>
        <template v-if="cal.editing"
          ><p class="phint">点左上角 − 去掉一件；长按某一件可以换一件。</p>
          <div class="pmini"><button data-act="planeditdone">好了</button></div></template
        >
        <template v-else
          ><div class="pbtns">
            <button class="main" data-act="planwear" :data-d="cal.today">✓ 就穿这套，打卡</button>
          </div>
          <div class="pmini">
            <button data-act="planopen" :data-d="cal.today">整套重选</button
            ><button data-act="rec" :data-d="cal.today">今天记别的</button>
          </div>
          <p class="phint">长按这套可以改单件</p></template
        >
      </template>
    </div>
    <div class="monbar">
      <button class="navbtn" data-act="prev">‹</button>
      <div class="m">
        {{ cal.year }} 年 {{ cal.month }} 月<em>打卡 {{ cal.dayCount }} 天</em>
      </div>
      <button class="navbtn" data-act="next">›</button>
    </div>
    <div class="wd">
      <span v-for="w in '一二三四五六日'" :key="w">{{ w }}</span>
    </div>
    <div class="cal">
      <template v-for="(d, index) in cal.days" :key="d?.date || index">
        <div
          v-if="d"
          class="cell"
          :class="{
            has: d.count,
            today: d.date === cal.today,
            sel: d.date === cal.selected,
            future: d.date > cal.today,
          }"
          data-act="day"
          :data-d="d.date"
        >
          <span class="dn">{{ Number(d.date.slice(8)) }}</span><img
            v-if="d.photo"
            :src="d.photo"
            loading="lazy"
            alt=""
          /><span v-if="d.count" class="cnt">{{ d.count }}</span>
        </div>
        <div v-else class="cell blank"></div>
      </template>
    </div>
    <div id="dayDetail">
      <div v-if="!cal.entries.length" class="daycard">
        <div class="dh">
          <b>{{ cal.selectedLabel }}</b
          ><em>{{ cal.selected === cal.today ? '今天' : '' }}</em>
        </div>
        <template v-if="cal.plannedOutfit.length"
          ><p style="color: #a45a4a">这天排了一套，但没打卡。</p>
          <div class="dayrow">
            <div v-for="it in cal.plannedOutfit" :key="it.i" class="lk" data-act="item" :data-r="it.i">
              <Picture :item="it" /><span class="c">{{ it.c }}</span>
            </div>
          </div></template
        >
        <p v-else style="color: #9fa298">这天没有记录。</p>
        <div style="height: 12px"></div>
        <button class="recbtn" data-act="rec" :data-d="cal.selected">记录这一天</button>
      </div>
      <template v-else
        ><div v-for="(c, i) in cal.entries" :key="i" class="daycard">
          <div class="dh">
            <b>{{ cal.selectedLabel }}</b
            ><span class="dhr"
              ><em>{{ c.sc || '未填场合' }}</em
              ><button
                class="starmini"
                :class="{ on: c.starred }"
                data-act="ckstar"
                :data-d="cal.selected"
                :data-i="i"
                title="设为 OOTD"
              >
                {{ c.starred ? '★' : '☆' }}
              </button></span
            >
          </div>
          <img v-if="c.ph" class="bigphoto" :src="c.ph" loading="lazy" alt="" />
          <div class="dayrow">
            <div v-for="it in c.items" :key="it.i" class="lk" data-act="item" :data-r="it.i">
              <Picture :item="it" /><span class="c">{{ it.c }}</span>
            </div>
          </div>
          <p v-if="c.fe">{{ c.fe }}</p>
        </div>
        <div style="height: 10px"></div>
        <button class="recbtn" data-act="rec" :data-d="cal.selected">再记录一次</button></template
      >
    </div>
    <div class="sec-title">
      <span class="t">这个月</span><span class="m">{{ cal.count }} 次记录</span>
    </div>
    <div class="mstat">
      <div class="mcard">
        <span class="mv">{{ cal.dayCount }}</span
        ><span class="ml">打卡天数</span>
      </div>
      <div class="mcard">
        <span class="mv">{{ cal.wears }}</span
        ><span class="ml">上身件次</span>
      </div>
    </div>
    <div class="sumcard">
      <p v-for="line in cal.lines" :key="line">{{ line }}</p>
      <p v-if="!cal.lines.length" style="color: #9fa298">这个月还没有穿搭记录。</p>
    </div>
    <div style="height: 16px"></div>
  </template>
</template>
