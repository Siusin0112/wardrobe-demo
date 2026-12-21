<script setup lang="ts">
import { ref } from 'vue'
import { forgetCache } from '../sync'
import { request, authenticate } from '../api'
defineProps<{ loading: boolean; error: string }>()
const username = ref(''),
  password = ref(''),
  register = ref(false),
  busy = ref(false),
  message = ref('')
const recovery = ref(false),
  code = ref('')
function toggleRecovery() {
  recovery.value = !recovery.value
  password.value = code.value = message.value = ''
}
async function send() {
  busy.value = true
  try {
    await request('auth/forgot', { username: username.value })
    message.value = '若账号已绑定邮箱，请查收验证码'
  } catch (e) {
    message.value = errors[Number(e)] || '发送失败'
  } finally {
    busy.value = false
  }
}
const errors: Record<number, string> = {
  400: '恢复码或验证码无效',
  503: '未配置邮件服务，请使用恢复码',
  401: '用户名或密码不正确',
  409: '用户名已被使用',
  422: '请检查用户名和密码格式',
  429: '请求过多，请稍后重试',
}
async function submit() {
  if (busy.value) return
  busy.value = true
  try {
    if (recovery.value) {
      await request('auth/reset', {
        username: username.value,
        code: code.value,
        new_password: password.value,
      })
      forgetCache()
      toggleRecovery()
      message.value = '密码已重设，请重新登录'
      busy.value = false
      return
    }
    await authenticate(username.value, password.value, register.value)
    forgetCache()
    password.value = ''
    location.reload()
  } catch (code) {
    message.value = errors[Number(code)] || '连接失败，请稍后重试'
    busy.value = false
  }
}
function toggleMode() {
  register.value = !register.value
  message.value = ''
}
</script>
<template>
  <div id="gate">
    <form id="auth" @submit.prevent="submit">
      <svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M25 10a7 7 0 1 1 10 6q-3 1-3 5L4 35q-4 4 2 5h52q6-1 2-5L32 21" />
      </svg>
      <h1>我的衣橱</h1>
      <p>登录后，在手机和电脑上查看同一个衣橱。</p>
      <label for="username">用户名</label>
      <input
        id="username"
        v-model="username"
        autocomplete="username"
        required
        pattern="[A-Za-z0-9_\-]{3,40}"
        placeholder="3–40 位字母、数字、_ 或 -"
        maxlength="40"
      />
      <template v-if="recovery">
        <label for="recoveryCode">恢复码或邮箱验证码</label>
        <input id="recoveryCode" v-model.trim="code" autocomplete="one-time-code" required />
        <button type="button" :disabled="busy || !username" @click="send">发送邮箱验证码</button>
      </template>
      <label for="password">{{ recovery ? '新密码' : '密码' }}</label>
      <input
        id="password"
        v-model="password"
        type="password"
        required
        :minlength="register || recovery ? 8 : 1"
        maxlength="128"
        :autocomplete="register || recovery ? 'new-password' : 'current-password'"
        :placeholder="register || recovery ? '至少 8 位' : '输入密码'"
      />
      <output id="feedback" role="alert">{{ message || error }}</output>
      <button type="submit" :disabled="loading || busy">
        {{ recovery ? '重设密码' : register ? '注册并登录' : '登录' }}
      </button>
      <button type="button" id="switchMode" v-if="!recovery" :disabled="busy" @click="toggleMode">
        {{ register ? '已有账号？登录' : '还没有账号？注册' }}
      </button>
      <button v-if="!register" type="button" :disabled="busy" @click="toggleRecovery">
        {{ recovery ? '返回登录' : '忘记密码？' }}
      </button>
    </form>
  </div>
</template>
