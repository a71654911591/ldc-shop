<script setup lang="ts">
import { ref } from 'vue'
import { apiGet, apiPostJson } from '../../lib/api'

const loading = ref(true)
const error = ref('')
const saving = ref(false)
const saveMsg = ref('')

const form = ref({
  siteName: '',
  siteTheme: 'mist-blue',
  announcement: '',
})
const themes = ref<string[]>([])

async function loadSettings() {
  loading.value = true
  const ret = await apiGet<{ ok: boolean; siteName: string; siteTheme: string; announcement: string; themes: string[] }>('/api/admin/settings')
  if (ret.ok && ret.data) {
    form.value.siteName = ret.data.siteName || ''
    form.value.siteTheme = ret.data.siteTheme || 'mist-blue'
    form.value.announcement = ret.data.announcement || ''
    themes.value = ret.data.themes || []
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

async function saveSettings() {
  saving.value = true
  saveMsg.value = ''
  const ret = await apiPostJson<{ ok: boolean; error?: string }>('/api/admin/settings', {
    siteName: form.value.siteName,
    siteTheme: form.value.siteTheme,
    announcement: form.value.announcement,
  })
  if (ret.ok && ret.data?.ok) {
    saveMsg.value = '保存成功'
  } else {
    saveMsg.value = ret.data?.error || '保存失败'
  }
  saving.value = false
}

function themeLabel(t: string): string {
  const map: Record<string, string> = {
    'mist-blue': '雾蓝',
    'forest-green': '森绿',
    'grape-purple': '葡紫',
    'sunset-orange': '夕橙',
    'rose-pink': '玫粉',
  }
  return map[t] || t
}

loadSettings()
</script>

<template>
  <div>
    <h2>站点设置</h2>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>

    <div v-else class="card">
      <div class="form-group">
        <label>站点名称</label>
        <input v-model="form.siteName" class="input" placeholder="福利小站" />
      </div>

      <div class="form-group">
        <label>主题色</label>
        <select v-model="form.siteTheme" class="input">
          <option v-for="t in themes" :key="t" :value="t">{{ themeLabel(t) }}</option>
        </select>
      </div>

      <div class="form-group">
        <label>首页公告</label>
        <textarea v-model="form.announcement" class="input" rows="4" placeholder="显示在首页的公告..."></textarea>
      </div>

      <div v-if="saveMsg" class="notice" :class="saveMsg.includes('成功') ? 'ok' : 'error'" style="margin-bottom: 8px">{{ saveMsg }}</div>

      <button class="btn primary" :disabled="saving" @click="saveSettings">
        {{ saving ? '保存中...' : '保存设置' }}
      </button>
    </div>
  </div>
</template>
