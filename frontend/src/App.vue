<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { bootState } from './stores/boot'
import ChatWidget from './components/ChatWidget.vue'

const route = useRoute()
const isAdminRoute = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'))

function isAdminSideActive(section: string, routePath: string): boolean {
  if (section === 'settings') return routePath === '/admin' || routePath === '/admin/settings'
  if (section === 'products') return routePath === '/admin/products' || routePath.startsWith('/admin/products/')
  if (section === 'orders') return routePath === '/admin/orders' || routePath.startsWith('/admin/orders/')
  if (section === 'chat') return routePath === '/admin/chat' || routePath.startsWith('/admin/chat/')
  return false
}

watch(
  () => bootState.siteTheme,
  (theme) => {
    document.documentElement.setAttribute('data-theme', theme || 'mist-blue')
  },
  { immediate: true },
)
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="topbar-inner">
        <div class="row">
          <router-link class="brand" to="/">{{ bootState.siteName || '福利小站' }}</router-link>
          <nav class="nav">
            <router-link class="nav-item" to="/">首页</router-link>
            <router-link class="nav-item" to="/my">个人中心</router-link>
            <router-link class="nav-item" to="/orders">我的订单</router-link>
          </nav>
        </div>
        <div class="top-right">
          <span v-if="bootState.guest" class="pill points-pill">
            ⭐ {{ bootState.guest.points }} 积分
          </span>
          <router-link v-if="bootState.isAdmin" class="btn" to="/admin/products">后台</router-link>
          <router-link v-else class="btn" to="/admin">管理员入口</router-link>
        </div>
      </div>
    </header>

    <main class="container">
      <div class="page-shell" :class="{ 'admin-page-shell': isAdminRoute }">
        <div v-if="isAdminRoute && bootState.isAdmin" class="admin-shell">
          <aside class="admin-sidebar">
            <div class="muted" style="margin-bottom: 8px">后台导航</div>
            <nav class="admin-side-nav">
              <router-link class="admin-side-link" :class="{ active: isAdminSideActive('settings', route.path) }" to="/admin/settings">站点设置</router-link>
              <router-link class="admin-side-link" :class="{ active: isAdminSideActive('products', route.path) }" to="/admin/products">商品管理</router-link>
              <router-link class="admin-side-link" :class="{ active: isAdminSideActive('orders', route.path) }" to="/admin/orders">订单管理</router-link>
              <router-link class="admin-side-link" :class="{ active: isAdminSideActive('chat', route.path) }" to="/admin/chat">消息管理</router-link>
            </nav>
          </aside>
          <section class="admin-main">
            <router-view />
          </section>
        </div>
        <router-view v-else />
      </div>
    </main>

    <ChatWidget v-if="!isAdminRoute" />

    <footer class="site-footer">
      <div class="site-footer-inner">
        <strong>{{ bootState.siteName || '福利小站' }}</strong>
        <span class="muted">签到领积分，积分换福利</span>
      </div>
    </footer>
  </div>
</template>
