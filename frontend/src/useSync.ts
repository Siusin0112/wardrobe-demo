import { ref, onUnmounted } from 'vue'
import { pack, uploader, forgetCache, differences } from './sync'
import { request } from './api'
import type { Records, Session, StoragePort } from './types'

export function useSync(session: Session) {
  const { uid, state } = session
  let revision = session.revision
  const status = ref('已同步'),
    problem = ref(false)
  const upload = uploader(uid)
  let pending: { mutation: string; patch: Records; next: Records } | undefined
  let previous: Records | undefined,
    dirty = false,
    saving: Promise<boolean> | undefined,
    conflict = false,
    behind = false,
    timer: number | undefined
  const errors: Record<number, string> = {
    401: '登录已过期',
    409: '版本冲突 · 查看',
    413: '超过容量上限',
    422: '图片或数据无效',
  }
  function message(text: string, warn = false) {
    status.value = text
    problem.value = warn
  }
  function change() {
    if (!previous) return
    dirty = true
    if (conflict) return
    message('同步中…')
    clearTimeout(timer)
    timer = window.setTimeout(flush, 180)
  }
  const storage: StoragePort = {
    getItem: (key) => state[key] ?? null,
    setItem(key, value) {
      if (state[key] !== value) {
        state[key] = value
        change()
      }
    },
    removeItem(key) {
      delete state[key]
      change()
    },
  }
  // Initialization may normalize defaults without changing a user's saved wardrobe.
  function ready() {
    previous = pack(state)
  }
  async function save() {
    while (previous && dirty && !conflict) {
      if (behind) {
        conflict = true
        message(errors[409], true)
        return false
      }
      dirty = false
      message('同步中…')
      try {
        const next = pending?.next ?? pack(state),
          patch = pending?.patch ?? differences(previous, next)
        if (patch) {
          const payload = await upload(patch)
          const retrying = !!pending
          pending ??= { mutation: crypto.randomUUID(), patch, next }
          const result = await request<{ revision: number; behind: boolean }>(
            'wardrobe/sync',
            { uid, revision, mutation: pending.mutation, ...payload },
            'PATCH',
          )
          pending = undefined
          if (retrying) dirty = !!differences(next, pack(state))
          behind = result.behind
          revision = result.revision
        }
        previous = next
        if (!dirty) message(behind ? '有更新 · 刷新' : '已同步', behind)
      } catch (code) {
        if (Number(code) >= 400 && Number(code) < 500) pending = undefined
        dirty = true
        conflict = code === 409
        message(errors[Number(code)] || '未同步 · 重试', true)
        return false
      }
    }
    return !dirty
  }
  function flush() {
    return (saving ??= save().finally(() => {
      saving = undefined
    }))
  }
  async function refresh() {
    if (await flush()) location.reload()
  }
  async function sync() {
    if (conflict) {
      if (confirm('账号或云端内容已变化，本页修改未上传。确定放弃本页修改并加载最新版本？')) {
        dirty = false
        location.reload()
      }
    } else if (dirty) await flush()
    else await refresh()
  }
  async function logout() {
    if (!(await flush()) && !confirm('仍有未同步的修改，退出将丢弃这些修改。继续？')) return
    try {
      await request('auth/logout', {})
      forgetCache()
      dirty = false
      location.reload()
    } catch {
      alert('退出失败，请检查连接')
    }
  }
  async function check() {
    if (document.hidden || dirty || saving) return
    try {
      const current = await request<{ uid: number; revision: number }>('wardrobe/sync?version_only=true')
      if (dirty || saving) return
      if (current.uid !== uid) return location.reload()
      if (current.revision > revision || behind) message('有更新 · 刷新', true)
    } catch (code) {
      if (code === 401 && !dirty && !saving) location.reload()
    }
  }
  const events = new AbortController(),
    { signal } = events
  window.addEventListener(
    'beforeunload',
    (e) => {
      if (dirty || saving) {
        e.preventDefault()
        e.returnValue = ''
      }
    },
    { signal },
  )
  window.addEventListener(
    'pageshow',
    (e) => {
      if (e.persisted) location.reload()
    },
    { signal },
  )
  window.addEventListener('online', flush, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && dirty) void flush()
    },
    { signal },
  )
  const poll = window.setInterval(check, 15000)
  window.addEventListener('focus', check, { signal })
  onUnmounted(() => {
    clearInterval(poll)
    clearTimeout(timer)
    events.abort()
  })
  return { status, problem, sync, logout, ready, storage, refresh }
}
