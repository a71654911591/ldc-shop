<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet } from '../lib/api'

type OrderItem = {
  orderId: string
  productName: string
  status: string
  statusText: string
  createdAt: number
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const orders = ref<OrderItem[]>([])
const totalPages = ref(1)

const page = computed(() => {
  const n = Number.parseInt(String(route.query.page || '1'), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
})

async function loadData() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<{ ok: boolean; page: number; totalPages: number; items: OrderItem[] }>(`/api/spa/orders?page=${page.value}`)
  if (ret.ok && ret.data) {
    orders.value = ret.data.items || []
    totalPages.value = ret.data.totalPages || 1
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN')
}

function statusClass(status: string): string {
  if (status === 'delivered' || status === 'completed') return 'ok'
  if (status === 'cancelled') return 'error'
  if (status === 'processing' || status === 'invited') return 'warn'
  return ''
}

function jumpPage(p: number) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  window.location.assign(`/orders?page=${p}`)
}

loadData()
</script>

<template>
  <section class="list-stage">
    <h1>我的订单</h1>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="orders.length === 0" class="notice">暂无订单</div>

    <div v-else class="order-list">
      <router-link
        v-for="o in orders"
        :key="o.orderId"
        class="card order-card"
        :to="'/order/' + o.orderId"
      >
        <div class="row" style="justify-content: space-between">
          <strong>{{ o.productName }}</strong>
          <span :class="['pill', statusClass(o.status)]">{{ o.statusText }}</span>
        </div>
        <div class="row" style="margin-top: 6px">
          <span class="muted">{{ formatDate(o.createdAt) }}</span>
          <span class="muted mono" style="font-size: 12px">{{ o.orderId.slice(0, 8) }}</span>
        </div>
      </router-link>
    </div>

    <div v-if="totalPages > 1" class="pagination">
      <button class="btn" :disabled="page <= 1" @click="jumpPage(page - 1)">上一页</button>
      <span class="muted">{{ page }} / {{ totalPages }}</span>
      <button class="btn" :disabled="page >= totalPages" @click="jumpPage(page + 1)">下一页</button>
    </div>
  </section>
</template>
