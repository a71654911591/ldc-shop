<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiGet, apiPostJson } from '../lib/api'
import { bootState, refreshBoot } from '../stores/boot'

type ProductDetail = {
  id: string
  name: string
  descriptionHtml: string
  productType: string
  stockText: string
  hasStock: boolean
}

const route = useRoute()
const router = useRouter()
const loading = ref(true)
const error = ref('')
const product = ref<ProductDetail | null>(null)
const purchasing = ref(false)
const purchaseError = ref('')
const purchaseSuccess = ref('')
const email = ref('')
const showEmailDialog = ref(false)

async function loadProduct() {
  loading.value = true
  error.value = ''
  const ret = await apiGet<{ ok: boolean; item: ProductDetail }>(`/api/spa/products/${encodeURIComponent(String(route.params.id))}`)
  if (ret.ok && ret.data?.item) {
    product.value = ret.data.item
  } else {
    error.value = ret.status === 404 ? '商品不存在或已下架' : '加载失败'
  }
  loading.value = false
}

async function doPurchase() {
  if (!product.value) return
  if (product.value.productType === 'invite') {
    showEmailDialog.value = true
    return
  }
  await submitPurchase()
}

async function submitPurchase() {
  if (!product.value) return
  purchasing.value = true
  purchaseError.value = ''
  purchaseSuccess.value = ''

  const payload: any = { productId: product.value.id }
  if (product.value.productType === 'invite') {
    if (!email.value.trim()) {
      purchaseError.value = '请填写邮箱'
      purchasing.value = false
      return
    }
    payload.email = email.value.trim()
  }

  const ret = await apiPostJson<{ ok: boolean; orderId?: string; error?: string; cardKeys?: string; status?: string }>('/api/purchase', payload)
  if (ret.ok && ret.data?.ok) {
    showEmailDialog.value = false
    purchaseSuccess.value = '兑换成功！'
    await refreshBoot()
    if (ret.data.orderId) {
      setTimeout(() => {
        router.push(`/order/${ret.data!.orderId}`)
      }, 1000)
    }
  } else {
    purchaseError.value = ret.data?.error || ret.message || '兑换失败'
  }
  purchasing.value = false
}

function productTypeLabel(type: string): string {
  if (type === 'account') return '账号类 - 自动发货'
  if (type === 'invite') return '邀请类 - 需填写邮箱'
  if (type === 'link') return '链接类 - 自动发货'
  return type
}

loadProduct()
</script>

<template>
  <section class="detail-stage">
    <div class="row" style="margin-bottom: 12px">
      <router-link class="btn" to="/">← 返回列表</router-link>
    </div>

    <div v-if="loading" class="notice">加载中...</div>
    <div v-else-if="error" class="notice error">{{ error }}</div>

    <template v-else-if="product">
      <h1>{{ product.name }}</h1>
      <div class="row" style="gap: 8px; margin-bottom: 12px">
        <span class="pill">{{ productTypeLabel(product.productType) }}</span>
        <span :class="['pill', product.hasStock ? 'ok' : 'warn']">{{ product.stockText }}</span>
      </div>

      <div class="card" v-if="product.descriptionHtml" v-html="product.descriptionHtml" style="margin-bottom: 16px"></div>
      <div class="notice" v-else style="margin-bottom: 16px">暂无商品描述</div>

      <div class="hr"></div>

      <div class="purchase-area">
        <div class="price-display">兑换价格：<strong>1 积分</strong></div>
        <div class="points-display" style="margin-bottom: 12px">
          当前积分：<strong>{{ bootState.guest?.points ?? 0 }}</strong>
        </div>

        <div v-if="purchaseSuccess" class="notice ok" style="margin-bottom: 12px">{{ purchaseSuccess }}</div>
        <div v-if="purchaseError" class="notice error" style="margin-bottom: 12px">{{ purchaseError }}</div>

        <button
          v-if="product.hasStock && !purchaseSuccess"
          class="btn primary"
          :disabled="purchasing || (bootState.guest?.points ?? 0) < 1"
          @click="doPurchase"
        >
          {{ purchasing ? '兑换中...' : (bootState.guest?.points ?? 0) < 1 ? '积分不足' : '立即兑换 (1 积分)' }}
        </button>
        <div v-else-if="!product.hasStock && !purchaseSuccess" class="notice warn">暂无库存，无法兑换</div>
      </div>

      <!-- Email Dialog for invite type -->
      <div v-if="showEmailDialog" class="modal-overlay" @click.self="showEmailDialog = false">
        <div class="modal-box">
          <h3>请填写邮箱</h3>
          <p class="muted">管理员将通过此邮箱为您处理邀请</p>
          <input v-model="email" type="email" placeholder="your@email.com" class="input" />
          <div v-if="purchaseError" class="notice error" style="margin-top: 8px">{{ purchaseError }}</div>
          <div class="row" style="margin-top: 12px; justify-content: flex-end">
            <button class="btn" @click="showEmailDialog = false">取消</button>
            <button class="btn primary" :disabled="purchasing" @click="submitPurchase">
              {{ purchasing ? '提交中...' : '确认兑换' }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
