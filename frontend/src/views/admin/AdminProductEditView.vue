<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiGet, apiPostJson } from '../../lib/api'

const route = useRoute()
const router = useRouter()
const isNew = computed(() => route.path === '/admin/products/new')
const productId = computed(() => String(route.params.id || ''))

const loading = ref(!isNew.value)
const saving = ref(false)
const error = ref('')
const saveMsg = ref('')

const form = ref({
  id: '',
  name: '',
  descriptionMd: '',
  imageUrl: '',
  productType: 'account' as string,
  fixedLink: '',
  isActive: true,
  sortOrder: 0,
})

async function loadProduct() {
  if (isNew.value) return
  loading.value = true
  const ret = await apiGet<{ ok: boolean; item: any }>(`/api/admin/products/${encodeURIComponent(productId.value)}`)
  if (ret.ok && ret.data?.item) {
    const item = ret.data.item
    form.value = {
      id: item.id || '',
      name: item.name || '',
      descriptionMd: item.descriptionMd || '',
      imageUrl: item.imageUrl || '',
      productType: item.productType || 'account',
      fixedLink: item.fixedLink || '',
      isActive: !!item.isActive,
      sortOrder: item.sortOrder || 0,
    }
  } else {
    error.value = '加载失败'
  }
  loading.value = false
}

async function saveProduct() {
  saving.value = true
  error.value = ''
  saveMsg.value = ''

  const payload: any = {
    name: form.value.name,
    descriptionMd: form.value.descriptionMd,
    imageUrl: form.value.imageUrl,
    productType: form.value.productType,
    fixedLink: form.value.fixedLink,
    isActive: form.value.isActive,
    sortOrder: form.value.sortOrder,
  }
  if (!isNew.value) {
    payload.id = productId.value
  }

  const ret = await apiPostJson<{ ok: boolean; id?: string; error?: string }>('/api/admin/products', payload)
  if (ret.ok && ret.data?.ok) {
    saveMsg.value = '保存成功'
    if (isNew.value && ret.data.id) {
      setTimeout(() => router.push(`/admin/products/${ret.data!.id}/edit`), 500)
    }
  } else {
    error.value = ret.data?.error || ret.message || '保存失败'
  }
  saving.value = false
}

loadProduct()
</script>

<template>
  <div>
    <div class="row" style="margin-bottom: 12px">
      <router-link class="btn" to="/admin/products">← 返回商品列表</router-link>
    </div>

    <h2>{{ isNew ? '新增商品' : '编辑商品' }}</h2>

    <div v-if="loading" class="notice">加载中...</div>

    <div v-else class="card">
      <div class="form-group">
        <label>商品名称 *</label>
        <input v-model="form.name" class="input" placeholder="输入商品名称" />
      </div>

      <div class="form-group">
        <label>商品类型</label>
        <select v-model="form.productType" class="input">
          <option value="account">账号类（自动发账号密码）</option>
          <option value="invite">邀请类（需填邮箱，手动处理）</option>
          <option value="link">链接类（自动发链接）</option>
        </select>
      </div>

      <div v-if="form.productType === 'link'" class="form-group">
        <label>固定链接（留空则使用库存链接，每单消耗一个）</label>
        <input v-model="form.fixedLink" class="input" placeholder="https://..." />
      </div>

      <div class="form-group">
        <label>商品描述（Markdown）</label>
        <textarea v-model="form.descriptionMd" class="input" rows="5" placeholder="支持 Markdown 格式"></textarea>
      </div>

      <div class="form-group">
        <label>图片URL（可选）</label>
        <input v-model="form.imageUrl" class="input" placeholder="https://..." />
      </div>

      <div class="form-group">
        <label>排序（数字越小越靠前）</label>
        <input v-model.number="form.sortOrder" type="number" class="input" />
      </div>

      <div class="form-group">
        <label>
          <input type="checkbox" v-model="form.isActive" /> 上架
        </label>
      </div>

      <div v-if="error" class="notice error" style="margin-bottom: 8px">{{ error }}</div>
      <div v-if="saveMsg" class="notice ok" style="margin-bottom: 8px">{{ saveMsg }}</div>

      <button class="btn primary" :disabled="saving" @click="saveProduct">
        {{ saving ? '保存中...' : '保存' }}
      </button>
    </div>
  </div>
</template>
