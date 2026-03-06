<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet, apiPostJson } from '../../lib/api'

type CardItem = {
  id: number
  cardKey: string
  isUsed: number
  createdAt: number
}

const route = useRoute()
const productId = computed(() => String(route.params.id || ''))

const loading = ref(true)
const error = ref('')
const cards = ref<CardItem[]>([])
const totalPages = ref(1)
const total = ref(0)
const page = ref(1)

const importData = ref('')
const importing = ref(false)
const importMsg = ref('')

async function loadCards() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<{ ok: boolean; page: number; totalPages: number; total: number; items: CardItem[] }>(
    `/api/admin/products/${encodeURIComponent(productId.value)}/cards?page=${page.value}`
  )
  if (ret.ok && ret.data) {
    cards.value = ret.data.items || []
    totalPages.value = ret.data.totalPages || 1
    total.value = ret.data.total || 0
  } else {
    error.value = ret.message || '加载失败'
  }
  loading.value = false
}

async function doImport() {
  if (!importData.value.trim()) return
  importing.value = true
  importMsg.value = ''
  const ret = await apiPostJson<{ ok: boolean; inserted?: number; total?: number; error?: string }>(
    `/api/admin/products/${encodeURIComponent(productId.value)}/cards/import`,
    { data: importData.value }
  )
  if (ret.ok && ret.data?.ok) {
    importMsg.value = `导入成功：${ret.data.inserted} / ${ret.data.total} 条`
    importData.value = ''
    await loadCards()
  } else {
    importMsg.value = ret.data?.error || ret.message || '导入失败'
  }
  importing.value = false
}

async function deleteCard(id: number) {
  if (!confirm('确定删除此条库存？')) return
  await apiPostJson(`/api/admin/cards/${id}`, { productId: productId.value }, 'DELETE')
  await loadCards()
}

function jumpPage(p: number) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  loadCards()
}

loadCards()
</script>

<template>
  <div>
    <div class="row" style="margin-bottom: 12px">
      <router-link class="btn" to="/admin/products">← 返回商品列表</router-link>
      <router-link class="btn" :to="`/admin/products/${productId}/edit`">编辑商品</router-link>
    </div>

    <h2>库存管理 <span class="muted">(共 {{ total }} 条)</span></h2>

    <!-- Import -->
    <div class="card" style="margin-bottom: 16px">
      <h3 style="margin: 0 0 8px">批量导入</h3>
      <p class="muted" style="margin: 0 0 8px">每行一条，或用逗号分隔。账号类输入账号密码，链接类输入链接。</p>
      <textarea v-model="importData" class="input" rows="5" placeholder="每行一条数据..."></textarea>
      <div v-if="importMsg" class="notice" :class="importMsg.includes('成功') ? 'ok' : 'error'" style="margin-top: 8px">{{ importMsg }}</div>
      <button class="btn primary" style="margin-top: 8px" :disabled="importing" @click="doImport">
        {{ importing ? '导入中...' : '导入' }}
      </button>
    </div>

    <!-- List -->
    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>
    <div v-else-if="cards.length === 0" class="notice">暂无库存</div>

    <table v-else class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>内容</th>
          <th>状态</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="card in cards" :key="card.id">
          <td>{{ card.id }}</td>
          <td class="mono" style="max-width: 300px; overflow: hidden; text-overflow: ellipsis">{{ card.cardKey }}</td>
          <td>
            <span :class="['pill', card.isUsed ? 'warn' : 'ok']">{{ card.isUsed ? '已使用' : '可用' }}</span>
          </td>
          <td>
            <button v-if="!card.isUsed" class="btn danger" @click="deleteCard(card.id)">删除</button>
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
