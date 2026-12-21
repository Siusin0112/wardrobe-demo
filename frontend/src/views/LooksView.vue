<script setup lang="ts">
import { look, lookRevision } from '../screen'
import Today from '../components/Today.vue'
import InspirationList from '../components/InspirationList.vue'
import Library from '../components/Library.vue'
import Wishlist from '../components/Wishlist.vue'
const sections = { look: '今日搭配', insp: '灵感本', ootd: 'OOTD', lib: '穿搭库', decide: '买不买' }
</script>
<template>
  <div class="subnav">
    <button
      v-for="(title, key) in sections"
      :key="key"
      class="sb"
      :class="{ on: look === key }"
      data-act="lsub"
      :data-s="key"
    >
      <span>{{ title }}</span>
    </button>
  </div>
  <div id="lookBody">
    <template v-if="lookRevision">
      <Today :key="lookRevision" v-if="look === 'look'" />
      <InspirationList :key="lookRevision" v-else-if="look === 'insp'" />
      <Wishlist :key="lookRevision" v-else-if="look === 'decide'" />
      <Library :key="lookRevision" v-else :favorites="look === 'ootd'" />
    </template>
  </div>
</template>
