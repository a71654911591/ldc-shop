<script setup lang="ts">
import { ref, computed } from 'vue'
import { apiGet } from '../../lib/api'

type ConversationItem = {
  guest_id: string
  last_message: string
  last_sender: string
  last_message_at: number
  unread_admin: number
}

type ListData = {
  ok: boolean
  page: number
  totalPages: number
  items: ConversationItem[]
}

const loading = ref(true)
const error = ref('')
const data = ref<ListData | null>(null)
const currentPage = ref(1)

const items = computed(() => data.value?.items || [])
const totalPages = computed(() => data.value?.totalPages || 1)

async function loadData(page = 1) {
  loading.value = true
  error.value = ''
  const ret = await apiGet<ListData>(`/api/admin/chat/conversations?page=${page}`)
  if (ret.ok && ret.data) {
    data.value = ret.data
    currentPage.value = ret.data.page
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  const now = new Date()
  const isToday = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (isToday) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function shortGuestId(id: string): string {
  return `游客_${id.slice(0, 8)}`
}

loadData()
</script>

<template>
  <div class="admin-view">
    <div class="admin-page-head">
      <div class="row">
        <h2 style="margin: 0">消息管理</h2>
      </div>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="items.length === 0" class="notice">暂无会话</div>

    <div v-else class="card-list">
      <router-link
        v-for="item in items"
        :key="item.guest_id"
        class="card conversation-card"
        :to="`/admin/chat/${item.guest_id}`"
      >
        <div class="conv-top">
          <strong>{{ shortGuestId(item.guest_id) }}</strong>
          <span v-if="item.unread_admin > 0" class="pill conv-unread">{{ item.unread_admin }} 条未读</span>
          <span class="muted conv-time">{{ formatTime(item.last_message_at) }}</span>
        </div>
        <div class="conv-preview muted">
          <span v-if="item.last_sender === 'admin'" class="conv-sender-tag">我：</span>
          {{ item.last_message }}
        </div>
      </router-link>
    </div>

    <div v-if="totalPages > 1" class="pagination" style="margin-top: 16px">
      <button class="btn" :disabled="currentPage <= 1" @click="loadData(currentPage - 1)">上一页</button>
      <span class="muted">{{ currentPage }} / {{ totalPages }}</span>
      <button class="btn" :disabled="currentPage >= totalPages" @click="loadData(currentPage + 1)">下一页</button>
    </div>
  </div>
</template>

<style scoped>
.conversation-card {
  display: block;
  transition: transform 0.12s ease;
}

.conversation-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow);
}

.conv-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.conv-time {
  margin-left: auto;
  font-size: 12px;
  flex-shrink: 0;
}

.conv-unread {
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
  font-weight: 600;
}

.conv-preview {
  margin-top: 6px;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-sender-tag {
  color: var(--accent);
}
</style>
