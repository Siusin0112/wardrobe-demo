<script setup lang="ts">
import { ref, watch } from 'vue'
import { request } from '../api'
import { forgetCache } from '../sync'
import { tab } from '../screen'
type Account = {
  nickname: string | null
  avatar: string | null
  email: string | null
  mail: boolean
  recovery: boolean
  devices: { id: string; device: string | null; current: boolean; expires: number }[]
}
const props = defineProps<{ username: string; uid: number; status: string }>()
const emit = defineEmits<{ profile: [string, string] }>()
const dialog = ref<HTMLDialogElement>(),
  info = ref<Account>(),
  busy = ref(false)
const titles = {
  profile: '个人资料',
  password: '修改密码',
  devices: '登录设备',
  recovery: '生成恢复码',
  email: '绑定邮箱',
  verify: '验证邮箱',
  export: '导出个人数据',
  delete: '注销账号',
}
type Mode = keyof typeof titles
const modes: Mode[] = ['profile', 'password', 'devices', 'recovery', 'email', 'export', 'delete']
const mode = ref<Mode>(),
  message = ref(''),
  nickname = ref(''),
  avatar = ref(''),
  password = ref(''),
  next = ref(''),
  email = ref(''),
  code = ref(''),
  confirmName = ref(''),
  secret = ref(''),
  file = ref<File>()
function reset(value?: Mode) {
  mode.value = value
  password.value =
    next.value =
    message.value =
    secret.value =
    code.value =
    confirmName.value =
    email.value =
      ''
  file.value = undefined
  nickname.value = info.value?.nickname || ''
  avatar.value = info.value?.avatar || ''
}
async function refresh() {
  const data = await request<Account>('auth/account')
  info.value = data
  emit('profile', data.nickname || '', data.avatar || '')
}
watch(tab, (v) => {
  if (v === 'me')
    refresh().catch(() => {
      info.value = undefined
    })
})
function open() {
  reset()
  dialog.value?.showModal()
  refresh().catch(() => (message.value = '加载失败，请关闭后重试'))
}
const errors: Record<number, string> = {
  400: '验证码或用户名不正确',
  401: '请重新登录',
  403: '当前密码不正确',
  409: '邮箱不可用',
  413: '图片太大或空间不足',
  422: '请检查输入格式或图片类型',
  429: '请求过多，请稍后再试',
  503: '邮件服务暂不可用',
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    await fn()
  } catch (e) {
    message.value = errors[Number(e)] || '操作未完成，请重试'
  } finally {
    busy.value = false
  }
}
function revoke(id: string) {
  run(async () => {
    await request('auth/devices/' + id, {})
    await refresh()
    message.value = '已下线'
  })
}
async function save() {
  const action = mode.value
  if (!action) return
  const proof = { password: password.value }
  if (action === 'profile') {
    if (file.value) {
      const res = await fetch('/api/wardrobe/images?uid=' + props.uid, {
        method: 'POST',
        body: file.value,
      })
      if (!res.ok) throw res.status
      avatar.value = (await res.json()).url.split('/').pop()
    }
    await request('auth/profile', { nickname: nickname.value, avatar: avatar.value || null })
  } else if (action === 'email') {
    await request('auth/email', { ...proof, email: email.value })
    reset('verify')
    message.value = '请查收邮箱中的验证码，10 分钟内有效'
    return
  } else if (action === 'verify') {
    await request('auth/verify', { code: code.value })
  } else if (action === 'recovery') {
    const result = await request<{ code: string }>('auth/recovery', proof)
    password.value = ''
    secret.value = result.code
    await refresh()
    return
  } else {
    if (props.status !== '已同步') {
      message.value = '请先完成衣橱同步'
      return
    }
    if (action === 'export') {
      const res = await fetch('/api/auth/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proof),
      })
      if (!res.ok) throw res.status
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await res.blob())
      link.download = 'wardrobe.zip'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    } else {
      if (
        action === 'delete' &&
        (confirmName.value !== props.username ||
          !confirm('确认永久注销账号并删除衣橱和照片？此操作无法撤销。'))
      )
        return
      await request(
        'auth/' + action,
        action === 'password'
          ? { ...proof, new_password: next.value }
          : { ...proof, username: confirmName.value },
      )
      forgetCache()
      location.reload()
      return
    }
  }
  await refresh()
  reset()
  message.value = action === 'export' ? '已生成导出文件' : '已保存'
}
</script>
<template>
  <button class="settings" @click="open">账号与安全 <span>个人资料 · 登录设备　›</span></button>
  <dialog ref="dialog" @close="reset()" @cancel="busy && $event.preventDefault()">
    <header>
      <strong>{{ mode ? titles[mode] : '账号与安全' }}</strong
      ><button :disabled="busy" @click="mode ? reset() : dialog?.close()">
        {{ mode ? '返回' : '关闭' }}
      </button>
    </header>
    <template v-if="info">
      <template v-if="!mode">
        <p>{{ username }} · {{ info.email || '未绑定邮箱' }}</p>
        <button
          v-for="m in modes"
          :key="m"
          :disabled="m === 'email' && !info.mail"
          class="line"
          :class="{ danger: m === 'delete' }"
          @click="reset(m)"
        >
          {{ titles[m]
          }}<span>{{
            m === 'email' && !info.mail
              ? '邮件服务未配置'
              : m === 'devices'
                ? info.devices.length + ' 台'
                : m === 'recovery' && info.recovery
                  ? '已设置'
                  : '›'
          }}</span>
        </button>
      </template>
      <template v-else-if="mode === 'devices'">
        <article v-for="d in info.devices" :key="d.id">
          <b>{{ d.current ? '当前设备' : '其他设备' }}</b>
          <p>
            {{ d.device || '旧版会话' }}<br />有效期至
            {{ new Date(d.expires * 1000).toLocaleDateString() }}
          </p>
          <button v-if="!d.current" :disabled="busy" @click="revoke(d.id)">下线</button>
        </article>
        <button
          v-if="info.devices.length > 1"
          class="primary"
          :disabled="busy"
          @click="revoke('others')"
        >
          下线其他所有设备
        </button>
      </template>
      <template v-else-if="secret"
        ><p>请立即保存以下一次性恢复码。离开后无法再次查看，旧恢复码已失效。</p>
        <code>{{ secret }}</code></template
      >
      <form v-else @submit.prevent="run(save)">
        <template v-if="mode === 'profile'">
          <label>昵称<input v-model="nickname" maxlength="40" :placeholder="username" /></label>
          <label
            >头像<input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              @change="file = ($event.target as HTMLInputElement).files?.[0]"
          /></label>
          <button v-if="avatar && !file" type="button" @click="avatar = ''">移除头像</button>
        </template>
        <label v-else-if="mode === 'verify'"
          >邮箱验证码<input v-model.trim="code" required autocomplete="one-time-code"
        /></label>
        <template v-else>
          <p v-if="mode === 'delete'" class="danger">将永久删除账号、衣橱和图片。请先导出需要的数据。</p>
          <p v-if="mode === 'export'">下载包含个人资料、衣橱记录和照片的 ZIP 文件。</p>
          <p v-if="mode === 'recovery'">忘记密码时可用恢复码重设密码。生成后旧码立即失效。</p>
          <p v-if="mode === 'password'">修改后所有设备需重新登录，旧恢复码失效。</p>
          <label
            >当前密码<input v-model="password" type="password" required autocomplete="current-password"
          /></label>
          <label v-if="mode === 'password'"
            >新密码<input
              v-model="next"
              type="password"
              minlength="8"
              maxlength="128"
              required
              autocomplete="new-password"
              placeholder="至少 8 位"
          /></label>
          <label v-if="mode === 'email'">邮箱<input v-model.trim="email" type="email" required /></label>
          <label v-if="mode === 'delete'"
            >输入 {{ username }} 确认注销<input v-model="confirmName" required
          /></label>
        </template>
        <button class="primary" :disabled="busy || (mode === 'delete' && confirmName !== username)">
          {{ mode === 'profile' ? '保存资料' : titles[mode] }}
        </button>
      </form>
    </template>
    <output role="status">{{ busy ? '处理中…' : message }}</output>
  </dialog>
</template>
<style scoped>
.settings,
dialog {
  background: #fffdf9;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 16px;
  color: var(--ink);
  font: 14px var(--sans);
}
.settings,
.line,
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.settings {
  margin: 12px 0 0;
}
dialog {
  width: min(92vw, 410px);
  max-height: 85dvh;
  overflow: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
}
dialog::backdrop {
  background: #151e1880;
}
dialog button {
  background: none;
  color: var(--accent);
  border: none;
  font: inherit;
  padding: 12px 0;
}
header {
  font-size: 16px;
}
.line,
article {
  border-top: 1px solid var(--line);
  padding: 15px 0;
}
p,
span {
  color: var(--sub);
  font-size: 12px;
  line-height: 1.65;
}
input,
.primary {
  display: block;
  width: 100%;
  margin: 8px 0 16px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: white;
  font-size: 16px;
}
.primary {
  background: var(--accent);
  color: white;
  margin: 16px 0 0;
}
.danger {
  color: var(--warn);
}
output {
  display: block;
  margin-top: 10px;
  color: var(--accent);
}
button:disabled {
  opacity: 0.55;
}
code {
  user-select: all;
}
</style>
