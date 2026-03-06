<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet, apiPostJson } from '../../lib/api'

type ChatMsg = {
  id: number
  sender: 'guest' | 'admin'
  content: string
  created_at: number
}

const route = useRoute()
const guestId = String(route.params.guestId || '')

const messages = ref<ChatMsg[]>([])
const input = ref('')
const sending = ref(false)
const loading = ref(true)
const msgBox = ref<HTMLElement | null>(null)
let pollTimer: ReturnType<typeof setInterval> | null = null
let lastMsgId = 0

function scrollToBottom() {
  nextTick(() => {
    if (msgBox.value) {
      msgBox.value.scrollTop = msgBox.value.scrollHeight
    }
  })
}

async function loadMessages() {
  loading.value = true
  const ret = await apiGet<{ ok: boolean; messages: ChatMsg[] }>(`/api/admin/chat/conversations/${guestId}`)
  if (ret.ok && ret.data?.messages) {
    messages.value = ret.data.messages
    if (messages.value.length > 0) {
      lastMsgId = messages.value[messages.value.length - 1].id
    }
  }
  loading.value = false
  scrollToBottom()
}

async function pollNewMessages() {
  const ret = await apiGet<{ ok: boolean; messages: ChatMsg[] }>(`/api/admin/chat/conversations/${guestId}`)
  if (ret.ok && ret.data?.messages) {
    const newMsgs = ret.data.messages
    if (newMsgs.length > 0) {
      const newLastId = newMsgs[newMsgs.length - 1].id
      if (newLastId > lastMsgId) {
        messages.value = newMsgs
        lastMsgId = newLastId
        scrollToBottom()
      }
    }
  }
}

async function send() {
  const content = input.value.trim()
  if (!content || sending.value) return

  sending.value = true
  const ret = await apiPostJson<{ ok: boolean; id: number }>(`/api/admin/chat/conversations/${guestId}`, { content })
  if (ret.ok && ret.data?.ok) {
    input.value = ''
    await pollNewMessages()
  }
  sending.value = false
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    send()
  }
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

onMounted(() => {
  loadMessages()
  pollTimer = setInterval(pollNewMessages, 4000)
})

onUnmounted(() => {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
})
</script>

<template>
  <div class="admin-view admin-chat-conv">
    <div class="admin-page-head">
      <div class="row">
        <router-link class="btn" to="/admin/chat">&larr; 返回</router-link>
        <h3 style="margin: 0">与 {{ shortGuestId(guestId) }} 的对话</h3>
      </div>
    </div>

    <div class="conv-container card">
      <div ref="msgBox" class="conv-messages">
        <div v-if="loading && messages.length === 0" class="chat-empty">加载中...</div>
        <div v-else-if="messages.length === 0" class="chat-empty">暂无消息</div>
        <template v-else>
          <div
            v-for="msg in messages"
            :key="msg.id"
            class="conv-msg"
            :class="msg.sender === 'admin' ? 'conv-msg-right' : 'conv-msg-left'"
          >
            <div class="conv-bubble" :class="msg.sender === 'admin' ? 'bubble-admin' : 'bubble-guest'">
              {{ msg.content }}
            </div>
            <div class="conv-time">{{ formatTime(msg.created_at) }}</div>
          </div>
        </template>
      </div>

      <div class="conv-input-area">
        <textarea
          v-model="input"
          class="conv-input"
          placeholder="输入回复..."
          rows="3"
          :disabled="sending"
          @keydown="handleKeydown"
        />
        <button class="btn primary" :disabled="sending || !input.trim()" @click="send">
          {{ sending ? '发送中...' : '发送' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.conv-container {
  display: flex;
  flex-direction: column;
  min-height: 500px;
  max-height: calc(100vh - 220px);
}

.conv-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chat-empty {
  flex: 1;
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 14px;
}

.conv-msg {
  display: flex;
  flex-direction: column;
  max-width: 75%;
}

.conv-msg-right {
  align-self: flex-end;
  align-items: flex-end;
}

.conv-msg-left {
  align-self: flex-start;
  align-items: flex-start;
}

.conv-bubble {
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
  white-space: pre-wrap;
}

.bubble-admin {
  background: var(--accent);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.bubble-guest {
  background: var(--surface-3);
  color: var(--ink);
  border-bottom-left-radius: 4px;
}

.conv-time {
  font-size: 11px;
  color: var(--muted);
  margin-top: 3px;
  padding: 0 4px;
}

.conv-input-area {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 14px 16px;
  border-top: 1px solid var(--line);
}

.conv-input {
  flex: 1;
  resize: none;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 14px;
  font-family: inherit;
  background: #fff;
  color: var(--ink);
}

.conv-input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
</style>
