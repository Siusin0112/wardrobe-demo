import { ref, shallowRef } from 'vue'
import type { Tab, Look, Item, StoragePort, Check } from './types'
export const tab = ref<Tab>('wardrobe')
export const look = ref<Look>('look')
export const updates = ref(0)
export const add = shallowRef<{ categories: string[]; category: string; date: string } | null>(null)
export const calendar = shallowRef<{
  year: number
  month: number
  today: string
  selected: string
  days: (null | { date: string; count: number; photo?: string })[]
  plans: { date: string; label: string; photo?: string; planned: boolean; missing: boolean }[]
  todayLabel: string
  selectedLabel: string
  planned: boolean
  style: string
  editing: boolean
  worn: boolean
  outfit: Item[]
  plannedOutfit: Item[]
  entries: (Check & { items: Item[]; starred: boolean })[]
  lines: string[]
  wears: number
  dayCount: number
  count: number
}>()
export const account = shallowRef<{
  active: number
  loved: number
  days: number
  version: string
  year: string
  month: number | null
  years: string[]
  bars: { key: number | string; amount: number; count: number; label: string; summary: string }[]
  max: number
  sum: number
  count: number
  partial: number
  noDate: number
  items: Item[]
  analysis: string
}>()
export let storage: StoragePort
export function configure(port: StoragePort) {
  storage = port
}
export const lookRevision = ref(0)
export function showLook(key: Look) {
  look.value = key
  lookRevision.value++
}

export const record = shallowRef<{
  date: string
  picked: Item[]
  scene: string
  feel: string
  photo: string
} | null>(null)
