import { mergeRecords, recordDelta, type Changes } from './records'
import {
  fields,
  type Records,
  type Session,
  type Snapshot,
  type State,
  type Garment,
  type Item,
  type Json,
} from './types'
import { request } from './api'
const storageKey = (field: string) => 'wardrobe_' + field + '_v1'
const cacheKey = 'cloud-cursor-v2'
export function unpack(doc: Records): State {
  const data: Record<string, unknown> = { ...doc.sections }
  const list: Item[] = [],
    deleted: string[] = []
  data.wardrobe_new_v1 = list
  data.wardrobe_del_v1 = deleted
  for (const [id, record] of Object.entries(doc.garments).reverse()) {
    list.push(record.item)
    if (record.deleted) deleted.push(id)
    for (const field of fields) {
      if (field in record) {
        const attrs = (data[storageKey(field)] ??= {}) as Record<string, unknown>
        attrs[id] = record[field]
      }
    }
  }
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, JSON.stringify(v)]))
}
export function pack(state: State): Records {
  const sections: Records['sections'] = Object.fromEntries(
    Object.entries(state).map(([k, v]) => [k, JSON.parse(v)]),
  )
  const garments: Records['garments'] = Object.create(null)
  const deleted = new Set((sections.wardrobe_del_v1 || []) as string[])
  for (const item of (sections.wardrobe_new_v1 || []) as unknown as Item[]) {
    const row: Garment = { item, deleted: deleted.has(item.i) }
    for (const field of fields) {
      const attrs = sections[storageKey(field)] as Record<string, Json> | undefined
      if (attrs && Object.hasOwn(attrs, item.i)) row[field] = attrs[item.i]
    }
    garments[item.i] = row
  }
  for (const key of [...fields, 'new', 'del']) delete sections[storageKey(key)]
  return { garments, sections }
}
export async function loadCloud(): Promise<Session> {
  let cached: Snapshot | undefined
  try {
    cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null')
  } catch {}
  const query = '?protocol=2' + (cached ? '&uid=' + cached.uid + '&since=' + cached.revision : '')
  const doc = await request<Snapshot & { records?: Changes }>('wardrobe/sync' + query)
  if (!doc.reset && cached && cached.uid === doc.uid) {
    doc.garments = { ...cached.garments, ...doc.garments }
    doc.sections = { ...cached.sections, ...doc.sections }
  }
  if (doc.records) {
    mergeRecords(doc, doc.records)
    delete doc.records
  }
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(doc))
  } catch {}
  return { ...doc, state: unpack(doc) }
}
export function forgetCache() {
  try {
    sessionStorage.removeItem(cacheKey)
    sessionStorage.removeItem('cloud-cursor-v1')
  } catch {}
}
export function uploader(uid: number) {
  const refs = new Map<string, string>()
  async function replace(value: unknown): Promise<unknown> {
    if (typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(value)) {
      if (!refs.has(value)) {
        const bytes = Uint8Array.from(atob(value.split(',')[1]), (c) => c.charCodeAt(0))
        const r = await fetch('/api/wardrobe/images?uid=' + uid, { method: 'POST', body: bytes })
        if (!r.ok) throw r.status
        refs.set(value, (await r.json()).url)
      }
      return refs.get(value)
    }
    if (value && typeof value === 'object') {
      const target = value as Record<string, unknown>
      for (const k of Object.keys(target)) target[k] = await replace(target[k])
    }
    return value
  }
  return async (patch: Records) => (await replace(structuredClone(patch))) as Records
}
function changed<T>(old: Record<string, T>, next: Record<string, T>) {
  return Object.fromEntries(
    Object.entries(next).filter(([k, v]) => JSON.stringify(old[k]) !== JSON.stringify(v)),
  )
}
export function differences(old: Records, next: Records) {
  const garments = changed(old.garments, next.garments),
    sections = changed(old.sections, next.sections)
  const records = recordDelta(old, sections)
  return Object.keys(garments).length || Object.keys(sections).length || Object.keys(records).length
    ? { garments, sections, records }
    : null
}
