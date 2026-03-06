import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import routes from './router'
import { bootState, loadBoot } from './stores/boot'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes,
})

async function bootstrap(): Promise<void> {
  await loadBoot()
  document.documentElement.setAttribute('data-theme', bootState.siteTheme || 'mist-blue')
  const app = createApp(App)
  app.use(router)
  app.mount('#app')
}

void bootstrap()
