<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet, apiPostJson } from '../lib/api'
import { bootState, refreshBoot } from '../stores/boot'

type ProductCard = {
  id: string
  name: string
  productType: string
  stockText: string
  hasStock: boolean
}

type ListData = {
  ok: boolean
  page: number
  totalPages: number
  announcement: string
  items: ProductCard[]
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const data = ref<ListData | null>(null)
const checkinLoading = ref(false)
const checkinMsg = ref('')

const page = computed(() => {
  const n = Number.parseInt(String(route.query.page || '1'), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
})

const products = computed(() => data.value?.items || [])
const totalPages = computed(() => data.value?.totalPages || 1)
const announcement = computed(() => data.value?.announcement || '')

async function loadData() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<ListData>(`/api/spa/products?page=${page.value}`)
  if (ret.ok && ret.data) {
    data.value = ret.data
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

async function doCheckin() {
  checkinLoading.value = true
  checkinMsg.value = ''
  const ret = await apiPostJson<{ ok: boolean; message?: string; error?: string; points?: number }>('/api/checkin', {})
  if (ret.ok && ret.data?.ok) {
    checkinMsg.value = ret.data.message || '签到成功！'
    await refreshBoot()
  } else {
    checkinMsg.value = ret.data?.error || ret.message || '签到失败'
  }
  checkinLoading.value = false
}

function productTypeLabel(type: string): string {
  if (type === 'account') return '账号类'
  if (type === 'invite') return '邀请类'
  if (type === 'link') return '链接类'
  return type
}

function jumpPage(p: number) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  window.location.assign(`/?page=${p}`)
}

loadData()
</script>

<template>
  <section class="list-stage">
    <div v-if="announcement" class="notice" style="margin-bottom: 16px; white-space: pre-wrap">{{ announcement }}</div>

    <div class="checkin-bar">
      <div class="checkin-info">
        <span class="points-display">⭐ 当前积分：<strong>{{ bootState.guest?.points ?? 0 }}</strong></span>
        <span v-if="bootState.guest?.checkedInToday" class="pill ok">今日已签到</span>
      </div>
      <button
        v-if="!bootState.guest?.checkedInToday"
        class="btn primary"
        :disabled="checkinLoading"
        @click="doCheckin"
      >
        {{ checkinLoading ? '签到中...' : '每日签到 +1' }}
      </button>
      <span v-if="checkinMsg" class="checkin-msg">{{ checkinMsg }}</span>
    </div>

    <div class="hr"></div>

    <h2 style="margin: 0 0 12px">商品列表</h2>
    <p class="muted" style="margin: 0 0 16px">所有商品均只需 <strong>1 积分</strong> 即可兑换</p>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="products.length === 0" class="notice">暂无商品</div>

    <div v-else class="grid">
      <router-link v-for="p in products" :key="p.id" class="card product-card" :to="'/p/' + p.id">
        <div class="product-card-top">
          <strong class="product-name">{{ p.name }}</strong>
          <span class="pill product-type-pill">{{ productTypeLabel(p.productType) }}</span>
        </div>
        <div class="product-card-bottom">
          <span class="price-tag">1 积分</span>
          <span :class="['pill', p.hasStock ? 'ok' : 'warn']">{{ p.stockText }}</span>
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
