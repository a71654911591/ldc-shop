<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import { apiGet, apiPostJson } from '../lib/api'

type ChatMsg = {
  id: number
  sender: 'guest' | 'admin'
  content: string
  created_at: number
}

const open = ref(false)
const messages = ref<ChatMsg[]>([])
const input = ref('')
const sending = ref(false)
const loading = ref(false)
const unread = ref(0)
const msgBox = ref<HTMLElement | null>(null)
let pollTimer: ReturnType<typeof setInterval> | null = null
let unreadTimer: ReturnType<typeof setInterval> | null = null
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
  const ret = await apiGet<{ ok: boolean; messages: ChatMsg[] }>('/api/chat/messages')
  if (ret.ok && ret.data?.messages) {
    messages.value = ret.data.messages
    if (messages.value.length > 0) {
      lastMsgId = messages.value[messages.value.length - 1].id
    }
    unread.value = 0
  }
  loading.value = false
  scrollToBottom()
}

async function pollNewMessages() {
  if (!open.value) return
  const ret = await apiGet<{ ok: boolean; messages: ChatMsg[] }>('/api/chat/messages')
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
    unread.value = 0
  }
}

async function pollUnread() {
  if (open.value) return
  const ret = await apiGet<{ ok: boolean; count: number }>('/api/chat/unread')
  if (ret.ok && ret.data) {
    unread.value = ret.data.count
  }
}

async function send() {
  const content = input.value.trim()
  if (!content || sending.value) return

  sending.value = true
  const ret = await apiPostJson<{ ok: boolean; id: number }>('/api/chat/messages', { content })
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

function toggle() {
  open.value = !open.value
  if (open.value) {
    loadMessages()
    startPolling()
  } else {
    stopPolling()
  }
}

function startPolling() {
  stopPolling()
  pollTimer = setInterval(pollNewMessages, 5000)
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  const now = new Date()
  const isToday = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (isToday) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

onMounted(() => {
  pollUnread()
  unreadTimer = setInterval(pollUnread, 15000)
})

onUnmounted(() => {
  stopPolling()
  if (unreadTimer) { clearInterval(unreadTimer); unreadTimer = null }
})
</script>

<template>
  <div class="chat-widget">
    <!-- Chat Window -->
    <Transition name="chat-slide">
      <div v-if="open" class="chat-window">
        <div class="chat-header">
          <span class="chat-title">在线客服</span>
          <button class="chat-close" @click="toggle" aria-label="关闭">&times;</button>
        </div>

        <div ref="msgBox" class="chat-body">
          <div v-if="loading && messages.length === 0" class="chat-empty">加载中...</div>
          <div v-else-if="messages.length === 0" class="chat-empty">
            暂无消息，发送一条消息开始对话
          </div>
          <template v-else>
            <div
              v-for="msg in messages"
              :key="msg.id"
              class="chat-msg"
              :class="msg.sender === 'guest' ? 'chat-msg-right' : 'chat-msg-left'"
            >
              <div class="chat-bubble" :class="msg.sender === 'guest' ? 'bubble-guest' : 'bubble-admin'">
                {{ msg.content }}
              </div>
              <div class="chat-time">{{ formatTime(msg.created_at) }}</div>
            </div>
          </template>
        </div>

        <div class="chat-footer">
          <textarea
            v-model="input"
            class="chat-input"
            placeholder="输入消息..."
            rows="2"
            :disabled="sending"
            @keydown="handleKeydown"
          />
          <button class="chat-send" :disabled="sending || !input.trim()" @click="send">
            {{ sending ? '...' : '发送' }}
          </button>
        </div>
      </div>
    </Transition>

    <!-- Floating Button -->
    <button class="chat-fab" @click="toggle" :aria-label="open ? '关闭聊天' : '联系客服'">
      <svg v-if="!open" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <svg v-else xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
      <span v-if="unread > 0 && !open" class="chat-badge">{{ unread > 9 ? '9+' : unread }}</span>
    </button>
  </div>
</template>

<style scoped>
.chat-widget {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.chat-fab {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  border: none;
  cursor: pointer;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.chat-fab:hover {
  transform: scale(1.06);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
}

.chat-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: grid;
  place-items: center;
  line-height: 1;
}

.chat-window {
  width: 360px;
  max-width: calc(100vw - 32px);
  height: 480px;
  max-height: calc(100vh - 120px);
  background: var(--surface-1);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: var(--accent);
  color: #fff;
  flex-shrink: 0;
}

.chat-title {
  font-weight: 700;
  font-size: 15px;
}

.chat-close {
  background: none;
  border: none;
  color: #fff;
  font-size: 22px;
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
  opacity: 0.85;
}

.chat-close:hover {
  opacity: 1;
}

.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chat-empty {
  flex: 1;
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 14px;
  text-align: center;
  padding: 20px;
}

.chat-msg {
  display: flex;
  flex-direction: column;
  max-width: 82%;
}

.chat-msg-right {
  align-self: flex-end;
  align-items: flex-end;
}

.chat-msg-left {
  align-self: flex-start;
  align-items: flex-start;
}

.chat-bubble {
  padding: 9px 13px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.5;
  word-break: break-word;
  white-space: pre-wrap;
}

.bubble-guest {
  background: var(--accent);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.bubble-admin {
  background: var(--surface-3);
  color: var(--ink);
  border-bottom-left-radius: 4px;
}

.chat-time {
  font-size: 11px;
  color: var(--muted);
  margin-top: 3px;
  padding: 0 4px;
}

.chat-footer {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--line);
  background: var(--surface-2);
  flex-shrink: 0;
}

.chat-input {
  flex: 1;
  resize: none;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 14px;
  font-family: inherit;
  background: #fff;
  color: var(--ink);
  outline: none;
}

.chat-input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--focus-ring);
}

.chat-send {
  padding: 8px 16px;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
  font-weight: 600;
  flex-shrink: 0;
}

.chat-send:hover:not(:disabled) {
  background: var(--accent-hover);
}

.chat-send:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Transition */
.chat-slide-enter-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.chat-slide-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.chat-slide-enter-from {
  opacity: 0;
  transform: translateY(12px) scale(0.95);
}
.chat-slide-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.95);
}

@media (max-width: 480px) {
  .chat-widget {
    bottom: 16px;
    right: 16px;
  }

  .chat-window {
    width: calc(100vw - 32px);
    height: calc(100vh - 100px);
  }

  .chat-fab {
    width: 50px;
    height: 50px;
  }
}
</style>
