<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiPostJson } from '../../lib/api'
import { bootState, refreshBoot } from '../../stores/boot'

const router = useRouter()
const password = ref('')
const error = ref('')
const loading = ref(false)

async function doLogin() {
  error.value = ''
  loading.value = true
  const ret = await apiPostJson<{ ok: boolean; error?: string }>('/api/admin/login', { password: password.value })
  if (ret.ok && ret.data?.ok) {
    await refreshBoot()
    router.push('/admin/products')
  } else {
    error.value = ret.data?.error || ret.message || '登录失败'
  }
  loading.value = false
}

if (bootState.isAdmin) {
  router.replace('/admin/products')
}
</script>

<template>
  <section class="detail-stage" style="max-width: 400px; margin: 60px auto">
    <h1>管理员登录</h1>
    <div class="card">
      <label>管理口令</label>
      <input
        v-model="password"
        type="password"
        class="input"
        placeholder="请输入管理口令"
        @keyup.enter="doLogin"
      />
      <div v-if="error" class="notice error" style="margin-top: 8px">{{ error }}</div>
      <button class="btn primary" style="margin-top: 12px; width: 100%" :disabled="loading" @click="doLogin">
        {{ loading ? '登录中...' : '登录' }}
      </button>
    </div>
  </section>
</template>
