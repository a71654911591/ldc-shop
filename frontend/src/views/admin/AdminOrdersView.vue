<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet } from '../../lib/api'

type OrderItem = {
  orderId: string
  userId: string
  productName: string
  productId: string
  status: string
  statusText: string
  email: string
  adminStatus: string
  cardKeys: string
  createdAt: number
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const orders = ref<OrderItem[]>([])
const totalPages = ref(1)
const typeFilter = ref('')
const searchInput = ref(String(route.query.q || ''))

const page = computed(() => {
  const n = Number.parseInt(String(route.query.page || '1'), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
})

async function loadData() {
  loading.value = true
  error.value = ''
  let url = `/api/admin/orders?page=${page.value}`
  if (searchInput.value.trim()) url += `&q=${encodeURIComponent(searchInput.value.trim())}`
  if (typeFilter.value) url += `&type=${encodeURIComponent(typeFilter.value)}`
  const ret = await apiGet<{ ok: boolean; page: number; totalPages: number; items: OrderItem[] }>(url)
  if (ret.ok && ret.data) {
    orders.value = ret.data.items || []
    totalPages.value = ret.data.totalPages || 1
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

function statusClass(status: string): string {
  if (status === 'delivered' || status === 'completed') return 'ok'
  if (status === 'cancelled') return 'error'
  if (status === 'processing' || status === 'invited') return 'warn'
  return ''
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN')
}

function applyFilter() {
  loadData()
}

function jumpPage(p: number) {
  if (p < 1 || p > totalPages.value) return
  const params = new URLSearchParams()
  params.set('page', String(p))
  if (searchInput.value.trim()) params.set('q', searchInput.value.trim())
  window.location.assign(`/admin/orders?${params.toString()}`)
}

loadData()
</script>

<template>
  <div>
    <h2 style="margin: 0 0 12px">订单管理</h2>

    <div class="row" style="gap: 8px; margin-bottom: 12px; flex-wrap: wrap">
      <input v-model="searchInput" class="input" style="max-width: 240px" placeholder="搜索订单号/商品/邮箱" @keyup.enter="applyFilter" />
      <select v-model="typeFilter" class="input" style="max-width: 160px">
        <option value="">全部类型</option>
        <option value="account">账号类</option>
        <option value="invite">邀请类</option>
        <option value="link">链接类</option>
      </select>
      <button class="btn primary" @click="applyFilter">筛选</button>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="orders.length === 0" class="notice">暂无订单</div>

    <table v-else class="admin-table">
      <thead>
        <tr>
          <th>订单</th>
          <th>商品</th>
          <th>游客</th>
          <th>状态</th>
          <th>邮箱</th>
          <th>时间</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="o in orders" :key="o.orderId">
          <td class="mono" style="font-size: 12px">{{ o.orderId.slice(0, 8) }}</td>
          <td>{{ o.productName }}</td>
          <td class="mono" style="font-size: 12px">{{ o.userId.slice(0, 8) }}</td>
          <td><span :class="['pill', statusClass(o.status)]">{{ o.statusText }}</span></td>
          <td>{{ o.email || '-' }}</td>
          <td class="muted" style="font-size: 12px">{{ formatDate(o.createdAt) }}</td>
          <td>
            <router-link class="btn" :to="`/admin/orders/${o.orderId}`">详情</router-link>
          </td>
        </tr>
      </tbody>
    </table>

    <div v-if="totalPages > 1" class="pagination">
      <button class="btn" :disabled="page <= 1" @click="jumpPage(page - 1)">上一页</button>
      <span class="muted">{{ page }} / {{ totalPages }}</span>
      <button class="btn" :disabled="page >= totalPages" @click="jumpPage(page + 1)">下一页</button>
    </div>
  </div>
</template>
