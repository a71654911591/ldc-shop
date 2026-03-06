<script setup lang="ts">
import { ref } from 'vue'
import { apiGet, apiPostJson } from '../lib/api'
import { bootState, refreshBoot } from '../stores/boot'

type GuestInfo = {
  guestId: string
  points: number
  checkedInToday: boolean
  orderCount: number
  createdAt: number
}

const loading = ref(true)
const info = ref<GuestInfo | null>(null)
const checkinLoading = ref(false)
const checkinMsg = ref('')

async function loadInfo() {
  loading.value = true
  const ret = await apiGet<{ ok: boolean } & GuestInfo>('/api/spa/guest')
  if (ret.ok && ret.data) {
    info.value = ret.data as GuestInfo
  }
  loading.value = false
}

async function doCheckin() {
  checkinLoading.value = true
  checkinMsg.value = ''
  const ret = await apiPostJson<{ ok: boolean; message?: string; error?: string }>('/api/checkin', {})
  if (ret.ok && ret.data?.ok) {
    checkinMsg.value = ret.data.message || '签到成功！'
    await refreshBoot()
    await loadInfo()
  } else {
    checkinMsg.value = ret.data?.error || ret.message || '签到失败'
  }
  checkinLoading.value = false
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN')
}

loadInfo()
</script>

<template>
  <section class="detail-stage">
    <h1>个人中心</h1>

    <div v-if="loading" class="notice">加载中...</div>

    <template v-else-if="info">
      <div class="card" style="margin-bottom: 16px">
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">游客 ID</span>
            <span class="info-value mono">{{ info.guestId.slice(0, 12) }}...</span>
          </div>
          <div class="info-item">
            <span class="info-label">当前积分</span>
            <span class="info-value">⭐ <strong>{{ info.points }}</strong></span>
          </div>
          <div class="info-item">
            <span class="info-label">订单数</span>
            <span class="info-value">{{ info.orderCount }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">注册时间</span>
            <span class="info-value">{{ formatDate(info.createdAt) }}</span>
          </div>
        </div>
      </div>

      <div class="checkin-bar" style="margin-bottom: 16px">
        <div class="checkin-info">
          <span v-if="info.checkedInToday" class="pill ok">今日已签到 ✓</span>
          <span v-else class="pill warn">今日未签到</span>
        </div>
        <button
          v-if="!info.checkedInToday"
          class="btn primary"
          :disabled="checkinLoading"
          @click="doCheckin"
        >
          {{ checkinLoading ? '签到中...' : '签到 +1 积分' }}
        </button>
        <span v-if="checkinMsg" class="checkin-msg">{{ checkinMsg }}</span>
      </div>

      <div class="row" style="gap: 8px">
        <router-link class="btn primary" to="/orders">查看我的订单</router-link>
        <router-link class="btn" to="/">浏览商品</router-link>
      </div>
    </template>

    <div v-else class="notice warn">无法加载个人信息</div>
  </section>
</template>
