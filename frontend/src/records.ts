import type { Json, Records } from './types'
const lists = ['wardrobe_checks_v2', 'wardrobe_looks_v1', 'wardrobe_wish_v1', 'wardrobe_insp_v1']
const plans = 'wardrobe_plan_v1'
type Row = Record<string, Json>
export type Changes = Record<string, Record<string, [number, Row] | null>>

// Allocate once on the domain object, before serializing it to local state.
export function identify(name: string, value: unknown) {
  if (lists.includes(name) && Array.isArray(value)) {
    const seen = new Set()
    for (const row of value) {
      if (!row._rid || seen.has(row._rid)) row._rid = crypto.randomUUID()
      seen.add(row._rid)
    }
  }
}
export function mergeRecords(doc: Records, changes: Changes) {
  for (const [name, delta] of Object.entries(changes)) {
    if (name === plans) {
      const map = (doc.sections[name] ??= {}) as Row
      for (const [key, pair] of Object.entries(delta)) {
        if (pair) map[key] = pair[1]
        else delete map[key]
      }
    } else {
      const rows = new Map(((doc.sections[name] || []) as Row[]).map((r) => [String(r._rid), r]))
      for (const [key, pair] of Object.entries(delta)) {
        if (pair) rows.set(key, { ...pair[1], _rid: key, _pos: pair[0] })
        else rows.delete(key)
      }
      doc.sections[name] = Array.from(rows.values()).sort((a, b) => Number(a._pos) - Number(b._pos))
    }
  }
}
function index(name: string, value: Json) {
  if (name === plans) return (value || {}) as Row
  return Object.fromEntries(
    ((value || []) as Row[]).map(({ _rid, _pos, ...rest }) => [String(_rid), rest]),
  ) as Row
}
export function recordDelta(old: Records, sections: Records['sections']) {
  const records: Record<string, Row> = {}
  for (const name of [...lists, plans]) {
    if (!(name in sections)) continue
    const before = index(name, old.sections[name]),
      after = index(name, sections[name])
    delete sections[name]
    const diff: Row = {}
    for (const key of new Set([...Object.keys(after), ...Object.keys(before)])) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) diff[key] = after[key] ?? null
    }
    if (Object.keys(diff).length) records[name] = diff
  }
  return records
}
