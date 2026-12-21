<script setup lang="ts">
import type { Item } from '../types'
defineProps<{ item: Item }>()
</script>
<template>
  <img v-if="item.img" :src="item.img" :alt="item.c" />
  <div v-else class="ph">
    <span>{{ item.c }}</span>
  </div>
</template>
