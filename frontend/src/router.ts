import type { RouteRecordRaw } from 'vue-router'
import ProductListView from './views/ProductListView.vue'
import ProductDetailView from './views/ProductDetailView.vue'
import MyView from './views/MyView.vue'
import OrdersView from './views/OrdersView.vue'
import OrderDetailView from './views/OrderDetailView.vue'
import AdminLoginView from './views/admin/AdminLoginView.vue'
import AdminProductsView from './views/admin/AdminProductsView.vue'
import AdminProductEditView from './views/admin/AdminProductEditView.vue'
import AdminProductCardsView from './views/admin/AdminProductCardsView.vue'
import AdminOrdersView from './views/admin/AdminOrdersView.vue'
import AdminOrderDetailView from './views/admin/AdminOrderDetailView.vue'
import AdminSettingsView from './views/admin/AdminSettingsView.vue'
import AdminChatView from './views/admin/AdminChatView.vue'
import AdminChatConversationView from './views/admin/AdminChatConversationView.vue'
import NotFoundView from './views/NotFoundView.vue'

const routes: RouteRecordRaw[] = [
  { path: '/', component: ProductListView },
  { path: '/p/:id', component: ProductDetailView },
  { path: '/my', component: MyView },
  { path: '/orders', component: OrdersView },
  { path: '/order/:id', component: OrderDetailView },
  { path: '/admin', component: AdminLoginView },
  { path: '/admin/products', component: AdminProductsView },
  { path: '/admin/products/new', component: AdminProductEditView },
  { path: '/admin/products/:id/edit', component: AdminProductEditView },
  { path: '/admin/products/:id/cards', component: AdminProductCardsView },
  { path: '/admin/orders', component: AdminOrdersView },
  { path: '/admin/orders/:id', component: AdminOrderDetailView },
  { path: '/admin/settings', component: AdminSettingsView },
  { path: '/admin/chat', component: AdminChatView },
  { path: '/admin/chat/:guestId', component: AdminChatConversationView },
  { path: '/:pathMatch(.*)*', component: NotFoundView },
]

export default routes
