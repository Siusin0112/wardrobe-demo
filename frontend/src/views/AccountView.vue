<script setup lang="ts">
import AccountSettings from '../components/AccountSettings.vue'
import { ref, computed } from 'vue'
import { account as a } from '../screen'
import { money } from '../domain/inventory'
import Favorite from '../components/Favorite.vue'
const nick = ref(''),
  avatar = ref('')
function profile(n: string, a: string) {
  nick.value = n
  avatar.value = a
}
defineProps<{ uid: number; username: string; status: string; problem: boolean }>()
defineEmits(['sync', 'trash', 'logout'])
function total(v: number) {
  return Math.round(v).toLocaleString('zh-CN')
}
const monthSum = computed(() => total(a.value?.items.reduce((s, it) => s + (it.p || 0), 0) ?? 0))
</script>
<template>
  <section id="account" aria-label="我的账号">
    <div class="identity">
      <img v-if="avatar" class="avatar" :src="'/api/wardrobe/images/' + avatar + '?thumb=true'" alt="" />
      <span v-else class="avatar" aria-hidden="true">{{
        Array.from(nick || username)[0]?.toUpperCase()
      }}</span>
      <div class="identity-name">
        <b id="who" :title="username">{{ nick || username }}</b>
        <button id="sync" aria-live="polite" :class="{ problem }" @click="$emit('sync')">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="M4 10a8 8 0 0 1 14-4l2 3m0-6v6h-6M20 14A8 8 0 0 1 6 18l-2-3m0 6v-6h6" /></svg
          >{{ status }}
        </button>
      </div>
      <button id="trash" @click="$emit('trash')">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          aria-hidden="true"
        >
          <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" /></svg
        >回收站
      </button>
    </div>
    <div v-if="a" class="stats">
      <span
        ><strong>{{ a.active }}</strong
        >在库单品</span
      >
      <span
        ><strong>{{ a.loved }}</strong
        >喜欢的单品</span
      >
      <span
        ><strong>{{ a.days }}</strong
        >打卡天数</span
      >
    </div>
  </section>
  <AccountSettings :uid="uid" :username="username" :status="status" @profile="profile" />
  <template v-if="a">
    <section class="ledger">
      <div class="sec-title">
        <span class="t">花销统计</span><span class="m">{{ a.year === 'ALL' ? '按年' : '按月' }}</span>
      </div>
      <div class="chips" style="padding: 0 0 12px">
        <button
          v-for="y in ['ALL', ...a.years.slice().reverse()]"
          :key="y"
          class="chip"
          :class="{ on: a.year === y }"
          data-act="syear"
          :data-y="y"
        >
          <span>{{ y === 'ALL' ? '全部' : y }}</span>
        </button>
      </div>
      <div class="spendtop">
        <div>
          <span class="big">¥{{ total(a.sum) }}</span>
          <span class="sm"
            >{{ a.count }} 件{{ a.count ? ' · 均价 ¥' + Math.round(a.sum / a.count) : '' }}</span
          >
        </div>
        <span class="yrs">{{ a.year === 'ALL' ? a.years.length + ' 个年份' : a.year + ' 年' }}</span>
      </div>
      <div class="chart">
        <div
          v-for="b in a.bars"
          :key="b.key"
          class="col"
          :class="{ on: a.month === b.key }"
          data-act="sbar"
          :data-k="b.key"
        >
          <span class="vlab"
            >{{ b.summary }}<em>{{ b.count ? b.count + '件' : '' }}</em></span
          >
          <i
            class="bar"
            :style="{ height: Math.max(b.amount ? 6 : 2, Math.round((b.amount / a.max) * 118)) + 'px' }"
          ></i>
        </div>
      </div>
      <div class="xaxis">
        <span v-for="b in a.bars" :key="b.key" :class="{ on: a.month === b.key }">{{ b.label }}</span>
      </div>
      <div v-if="a.year === 'ALL'" class="hint">点年份柱子进到那一年，看每月花了多少。</div>
      <template v-else-if="a.month">
        <div class="mheads">
          <b>{{ a.year }} 年 {{ a.month }} 月</b><span>{{ a.items.length }} 件 · ¥{{ monthSum }}</span>
        </div>
        <div class="olist">
          <div v-for="x in a.items" :key="x.i" class="orow" data-act="item" :data-r="x.i">
            <img v-if="x.img" :src="x.img" :alt="x.c" />
            <div v-else class="ph">
              <span>{{ x.c }}</span>
            </div>
            <div class="ot">
              <b>{{ x.n }}</b><span>{{ x.c }} · {{ x.dt?.slice(5) }}</span>
            </div>
            <span class="op">{{ money(x.p) }}</span><Favorite v-if="x.s === '喜欢'" />
          </div>
        </div>
      </template>
      <div v-else class="hint">点上面任意一个月的柱子，看那个月买了什么。</div>
      <div v-if="a.partial" class="hint">
        其中 {{ a.partial }} 件只记了年份，计入全年总额，不分配到月份。
      </div>
      <div v-if="a.noDate" class="hint">
        另有 {{ a.noDate }} 件没填购买日期，没算进年份里。
        <button class="mini ghost" data-act="datefix">补日期</button>
      </div>
    </section>
    <section class="report" v-html="a.analysis"></section>
    <button id="logout" @click="$emit('logout')">退出登录</button>
    <footer>{{ a.version }}</footer>
  </template>
</template>
<style scoped>
#account {
  background: linear-gradient(125deg, #394d40, #55674f);
  border-radius: 18px;
  padding: 18px 16px;
  color: #fffdf6;
}
#account button,
#logout {
  border: 0;
  font: inherit;
  color: inherit;
  background: none;
  cursor: pointer;
}
.identity,
#sync,
#trash {
  display: flex;
  align-items: center;
  gap: 6px;
}
.identity {
  gap: 12px;
}
.avatar {
  object-fit: cover;
  display: grid;
  place-items: center;
  background: #eee7d6;
  color: #405042;
  border-radius: 50%;
  width: 48px;
  height: 48px;
  font: 700 24px var(--serif);
  flex: none;
}
.identity-name {
  min-width: 0;
  flex: 1;
}
#who {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font: 600 19px var(--sans);
}
#account #sync {
  font-size: 12px;
  color: #e3ebdb;
  padding: 5px 0;
  text-align: left;
}
#account #sync.problem {
  color: #ffe0ad;
  font-weight: 700;
}
#account #trash {
  flex: none;
  font-size: 12px;
  padding: 10px;
  border-radius: 18px;
  background: #ffffff17;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 16px;
  border-top: 1px solid #ffffff30;
  padding-top: 14px;
  text-align: center;
  color: #e2e8de;
  font-size: 11px;
}
.stats strong {
  display: block;
  font: 600 22px var(--serif);
  color: white;
  margin-bottom: 3px;
}
.stats span + span {
  border-left: 1px solid #ffffff30;
}
.ledger,
.report,
#logout {
  margin-top: 14px;
  background: #fffdf9;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 15px 12px;
}
.ledger .sec-title,
.report :deep(.sec-title:first-child) {
  margin-top: 0;
}
.ledger .bar {
  background: #b7c4ae;
}
.ledger .on .bar {
  background: var(--accent);
}
.ledger .chart,
.ledger .xaxis {
  gap: 2px;
}
.ledger .col {
  min-width: 0;
}
#logout {
  width: 100%;
  color: var(--warn);
  font-size: 14px;
}
footer {
  text-align: center;
  color: var(--sub);
  font-size: 11px;
  padding: 14px;
}
</style>
