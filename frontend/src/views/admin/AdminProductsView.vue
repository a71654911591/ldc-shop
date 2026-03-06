<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet, apiPostJson } from '../../lib/api'

type ProductItem = {
  id: string
  name: string
  productType: string
  isActive: number
  sortOrder: number
  stockCount: number
  fixedLink: string
  createdAt: number
}

const route = useRoute()
const loading = ref(true)
const error = ref('')
const products = ref<ProductItem[]>([])
const totalPages = ref(1)

const page = computed(() => {
  const n = Number.parseInt(String(route.query.page || '1'), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
})

async function loadData() {
  loading.value = true
  error.value = ''
  const keyword = String(route.query.q || '').trim()
  let url = `/api/admin/products?page=${page.value}`
  if (keyword) url += `&q=${encodeURIComponent(keyword)}`
  const ret = await apiGet<{ ok: boolean; page: number; totalPages: number; items: ProductItem[] }>(url)
  if (ret.ok && ret.data) {
    products.value = ret.data.items || []
    totalPages.value = ret.data.totalPages || 1
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

function typeLabel(t: string): string {
  if (t === 'account') return '账号类'
  if (t === 'invite') return '邀请类'
  if (t === 'link') return '链接类'
  return t
}

async function deleteProduct(id: string) {
  if (!confirm('确定删除此商品？')) return
  await apiPostJson(`/api/admin/products/${id}`, {}, 'DELETE')
  await loadData()
}

loadData()
</script>

<template>
  <div>
    <div class="row" style="justify-content: space-between; margin-bottom: 12px">
      <h2 style="margin: 0">商品管理</h2>
      <router-link class="btn primary" to="/admin/products/new">新增商品</router-link>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="products.length === 0" class="notice">暂无商品</div>

    <table v-else class="admin-table">
      <thead>
        <tr>
          <th>名称</th>
          <th>类型</th>
          <th>状态</th>
          <th>库存</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in products" :key="p.id">
          <td><strong>{{ p.name }}</strong><br><span class="muted mono" style="font-size: 12px">{{ p.id }}</span></td>
          <td><span class="pill">{{ typeLabel(p.productType) }}</span></td>
          <td>
            <span :class="['pill', p.isActive ? 'ok' : 'warn']">{{ p.isActive ? '上架' : '下架' }}</span>
          </td>
          <td>{{ p.productType === 'invite' ? '-' : p.stockCount }}</td>
          <td>
            <div class="row" style="gap: 4px; flex-wrap: wrap">
              <router-link class="btn" :to="`/admin/products/${p.id}/edit`">编辑</router-link>
              <router-link v-if="p.productType !== 'invite'" class="btn" :to="`/admin/products/${p.id}/cards`">库存</router-link>
              <button class="btn danger" @click="deleteProduct(p.id)">删除</button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
