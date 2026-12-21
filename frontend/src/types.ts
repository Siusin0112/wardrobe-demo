export interface Item {
  i: string
  n: string
  c: string
  k: string
  cl?: string
  b?: string
  dt?: string
  p?: number | null
  st?: string
  s?: string
  w?: number
  img?: string
  del?: number
  no?: string
  [key: string]: unknown
}
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export const fields = ['annot', 'cat', 'dates', 'meta', 'rev', 'se', 'second', 'sg'] as const
export type Garment = { item: Item; deleted: boolean } & Partial<Record<(typeof fields)[number], Json>>
export interface Records {
  garments: Record<string, Garment>
  sections: Record<string, Json>
}
export interface Snapshot extends Records {
  uid: number
  username: string
  revision: number
  reset: boolean
}
export type State = Record<string, string>
export interface Session extends Snapshot {
  state: State
}
export type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Tab = 'wardrobe' | 'cal' | 'look' | 'me'
export type Look = 'look' | 'insp' | 'ootd' | 'lib' | 'decide'
export interface Check {
  d: string
  ids?: string[]
  ph?: string
  sc?: string
  fe?: string
}
export interface SavedLook {
  ids: string[]
  t?: string
  sty?: string
  src?: string
}
export interface Inspiration {
  ids?: string[]
  sg?: string[]
  sty?: string
  sty2?: string
  t?: string
  ar?: string
  dt?: string
}
export interface Wish {
  nm?: string
  cat?: string
  cl?: string
  mt?: string
  price?: number
  st?: string
}
export interface Decision {
  nm?: string
  dt?: string
  cost?: number
  sets?: number
  tone?: string
  concl?: string
}
