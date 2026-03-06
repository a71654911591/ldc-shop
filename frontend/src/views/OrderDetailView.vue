<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet } from '../lib/api'

type OrderDetail = {
  orderId: string
  productName: string
  productId: string
  status: string
  statusText: string
  cardKeys: string
  email: string
  adminNote: string
  createdAt: number
  deliveredAt: number | null
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const order = ref<OrderDetail | null>(null)

async function loadData() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<{ ok: boolean; item: OrderDetail }>(`/api/spa/orders/${encodeURIComponent(String(route.params.id))}`)
  if (ret.ok && ret.data?.item) {
    order.value = ret.data.item
  } else {
    error.value = ret.status === 404 ? '订单不存在' : '加载失败'
  }
  loading.value = false
}

function formatDate(ms: number | null): string {
  if (!ms) return '-'
  return new Date(ms).toLocaleString('zh-CN')
}

function statusClass(status: string): string {
  if (status === 'delivered' || status === 'completed') return 'ok'
  if (status === 'cancelled') return 'error'
  if (status === 'processing' || status === 'invited') return 'warn'
  return ''
}

loadData()
</script>

<template>
  <section class="detail-stage">
    <div class="row" style="margin-bottom: 12px">
      <router-link class="btn" to="/orders">← 返回订单列表</router-link>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>

    <template v-else-if="order">
      <h1>订单详情</h1>

      <div class="card" style="margin-bottom: 16px">
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">订单号</span>
            <span class="info-value mono">{{ order.orderId.slice(0, 16) }}...</span>
          </div>
          <div class="info-item">
            <span class="info-label">商品</span>
            <span class="info-value">{{ order.productName }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">状态</span>
            <span :class="['pill', statusClass(order.status)]">{{ order.statusText }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">下单时间</span>
            <span class="info-value">{{ formatDate(order.createdAt) }}</span>
          </div>
          <div v-if="order.deliveredAt" class="info-item">
            <span class="info-label">发货时间</span>
            <span class="info-value">{{ formatDate(order.deliveredAt) }}</span>
          </div>
          <div v-if="order.email" class="info-item">
            <span class="info-label">提交邮箱</span>
            <span class="info-value">{{ order.email }}</span>
          </div>
        </div>
      </div>

      <!-- Delivery Content -->
      <div v-if="order.cardKeys" class="card" style="margin-bottom: 16px">
        <h3 style="margin: 0 0 8px">发货内容</h3>
        <pre class="delivery-content">{{ order.cardKeys }}</pre>
      </div>

      <!-- Admin Note (for invite type) -->
      <div v-if="order.adminNote" class="card" style="margin-bottom: 16px">
        <h3 style="margin: 0 0 8px">管理员备注</h3>
        <p>{{ order.adminNote }}</p>
      </div>

      <!-- Status Explanation -->
      <div v-if="order.status === 'processing'" class="notice warn">
        您的订单正在等待管理员处理，请耐心等待。
      </div>
      <div v-if="order.status === 'invited'" class="notice ok">
        管理员已发送邀请，请检查您的邮箱。
      </div>
      <div v-if="order.status === 'completed'" class="notice ok">
        订单已完成！
      </div>
    </template>
  </section>
</template>
