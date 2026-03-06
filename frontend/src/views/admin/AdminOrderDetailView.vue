<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet, apiPostJson } from '../../lib/api'

type OrderDetail = {
  orderId: string
  userId: string
  productName: string
  productId: string
  status: string
  statusText: string
  email: string
  adminStatus: string
  adminNote: string
  cardKeys: string
  createdAt: number
  deliveredAt: number | null
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const order = ref<OrderDetail | null>(null)
const saving = ref(false)
const saveMsg = ref('')

const newStatus = ref('')
const newNote = ref('')

async function loadData() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<{ ok: boolean; item: OrderDetail }>(`/api/admin/orders/${encodeURIComponent(String(route.params.id))}`)
  if (ret.ok && ret.data?.item) {
    order.value = ret.data.item
    newStatus.value = ret.data.item.adminStatus || ret.data.item.status
    newNote.value = ret.data.item.adminNote || ''
  } else {
    error.value = '加载失败'
  }
  loading.value = false
}

async function updateStatus() {
  if (!order.value) return
  saving.value = true
  saveMsg.value = ''
  const ret = await apiPostJson<{ ok: boolean; error?: string }>(
    `/api/admin/orders/${order.value.orderId}/status`,
    { adminStatus: newStatus.value, adminNote: newNote.value }
  )
  if (ret.ok && ret.data?.ok) {
    saveMsg.value = '更新成功'
    await loadData()
  } else {
    saveMsg.value = ret.data?.error || ret.message || '更新失败'
  }
  saving.value = false
}

async function cancelOrder() {
  if (!order.value || !confirm('确定取消此订单并退还积分？')) return
  saving.value = true
  const ret = await apiPostJson<{ ok: boolean }>(`/api/admin/orders/${order.value.orderId}/cancel`, {})
  if (ret.ok) {
    saveMsg.value = '订单已取消，积分已退还'
    await loadData()
  }
  saving.value = false
}

function formatDate(ms: number | null): string {
  if (!ms) return '-'
  return new Date(ms).toLocaleString('zh-CN')
}

function statusClass(status: string): string {
  if (status === 'delivered' || status === 'completed') return 'ok'
  if (status === 'cancelled') return 'error'
  return 'warn'
}

loadData()
</script>

<template>
  <div>
    <div class="row" style="margin-bottom: 12px">
      <router-link class="btn" to="/admin/orders">← 返回订单列表</router-link>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>

    <template v-else-if="order">
      <h2>订单详情</h2>

      <div class="card" style="margin-bottom: 16px">
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">订单号</span>
            <span class="info-value mono">{{ order.orderId }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">商品</span>
            <span class="info-value">{{ order.productName }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">游客ID</span>
            <span class="info-value mono">{{ order.userId }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">状态</span>
            <span :class="['pill', statusClass(order.status)]">{{ order.statusText }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">下单时间</span>
            <span class="info-value">{{ formatDate(order.createdAt) }}</span>
          </div>
          <div v-if="order.email" class="info-item">
            <span class="info-label">邮箱</span>
            <span class="info-value">{{ order.email }}</span>
          </div>
          <div v-if="order.cardKeys" class="info-item" style="grid-column: 1 / -1">
            <span class="info-label">发货内容</span>
            <pre class="delivery-content">{{ order.cardKeys }}</pre>
          </div>
        </div>
      </div>

      <!-- Status management for invite type -->
      <div v-if="order.status !== 'delivered' && order.status !== 'cancelled'" class="card" style="margin-bottom: 16px">
        <h3 style="margin: 0 0 8px">处理订单</h3>
        <div class="form-group">
          <label>更新状态</label>
          <select v-model="newStatus" class="input">
            <option value="processing">待处理</option>
            <option value="invited">已邀请</option>
            <option value="completed">已完成</option>
          </select>
        </div>
        <div class="form-group">
          <label>备注（可选，游客可见）</label>
          <textarea v-model="newNote" class="input" rows="3" placeholder="处理说明..."></textarea>
        </div>
        <div v-if="saveMsg" class="notice" :class="saveMsg.includes('成功') ? 'ok' : 'error'" style="margin-bottom: 8px">{{ saveMsg }}</div>
        <div class="row" style="gap: 8px">
          <button class="btn primary" :disabled="saving" @click="updateStatus">更新状态</button>
          <button class="btn danger" :disabled="saving" @click="cancelOrder">取消订单并退积分</button>
        </div>
      </div>
    </template>
  </div>
</template>
