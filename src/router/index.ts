import {
  createRouter,
  createWebHistory,
  isNavigationFailure,
  NavigationFailureType,
} from 'vue-router'

import {
  failPageProgress,
  finishPageProgress,
  startPageProgress,
} from '@/components/layout/page-progress'
import { apiTestEnabled } from '@/features/api-test/enabled'
import { useAuthStore } from '@/features/auth/auth.store'
import { pinia } from '@/stores'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    public?: boolean
    shell?: boolean
  }
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  /**
   * 外壳把顶栏与标签条固定住后，窗口本身不再滚动，滚动发生在内容区 `.app-content`。
   * 因此导航后要重置内容区的滚动位置（否则切标签会继承上一个页面滚到一半的位置）。
   * 登录页 / 404 没有外壳，取不到该元素，保持原来的窗口滚动行为，
   * 同时避免 vue-router 在找不到 `el` 时打警告。
   */
  scrollBehavior: () => {
    const content = document.querySelector<HTMLElement>('.app-content')
    if (!content) return { top: 0 }
    content.scrollTop = 0
    return false
  },
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/features/auth/LoginView.vue'),
      meta: { title: '登录', public: true },
    },
    {
      path: '/',
      component: () => import('@/components/layout/AdminShell.vue'),
      meta: { shell: true },
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/features/dashboard/DashboardView.vue'),
          meta: { title: '工作台' },
        },
        {
          path: 'inventory/reservations',
          name: 'inventory-reservations',
          component: () => import('@/features/inventory/reservations/ReservationListView.vue'),
          meta: { title: '库存预留' },
        },
        {
          path: 'inventory/stocks',
          name: 'inventory-stocks',
          component: () => import('@/features/inventory/stocks/StockListView.vue'),
          meta: { title: '库存余额' },
        },
        {
          path: 'inventory/movements',
          name: 'inventory-movements',
          component: () => import('@/features/inventory/movements/MovementListView.vue'),
          meta: { title: '库存流水' },
        },
        {
          path: 'inventory/batches',
          name: 'inventory-batches',
          component: () => import('@/features/inventory/batches/BatchListView.vue'),
          meta: { title: '库存批次' },
        },
        {
          // 静态路径优先于参数段：`inventory/batches` 仍命中上面的列表页
          path: 'inventory/batches/:id(\\d+)',
          name: 'inventory-batch-detail',
          component: () => import('@/features/inventory/batches/BatchDetailView.vue'),
          meta: { title: '批次详情' },
        },
        {
          path: 'master-data/materials',
          name: 'material-list',
          component: () => import('@/features/master-data/materials/MaterialListView.vue'),
          meta: { title: '物料' },
        },
        {
          // 静态路径优先于动态段：`master-data/materials` 仍命中上面的列表页
          path: 'master-data/materials/:id(\\d+)',
          name: 'material-detail',
          component: () => import('@/features/master-data/materials/MaterialDetailView.vue'),
          meta: { title: '物料详情' },
        },
        {
          path: 'master-data/skus',
          name: 'sku-list',
          component: () => import('@/features/master-data/skus/SkuListView.vue'),
          meta: { title: 'SKU' },
        },
        {
          path: 'master-data/categories',
          name: 'category-list',
          component: () => import('@/features/master-data/categories/CategoryListView.vue'),
          meta: { title: '物料分类' },
        },
        {
          path: 'master-data/units',
          name: 'unit-list',
          component: () => import('@/features/master-data/units/UnitListView.vue'),
          meta: { title: '计量单位' },
        },
        {
          path: 'master-data/warehouses',
          name: 'warehouse-list',
          component: () => import('@/features/master-data/warehouses/WarehouseListView.vue'),
          meta: { title: '仓库' },
        },
        {
          path: 'settings/api-keys',
          name: 'api-keys',
          component: () => import('@/features/api-keys/ApiKeyListView.vue'),
          meta: { title: 'API 密钥' },
        },
        {
          path: 'settings/audit-logs',
          name: 'audit-logs',
          component: () => import('@/features/audit/AuditLogListView.vue'),
          meta: { title: '审计日志' },
        },
        {
          path: 'settings/api-monitor',
          name: 'api-monitor',
          component: () => import('@/features/api-monitor/ApiMonitorView.vue'),
          meta: { title: 'API 监控' },
        },
        // 开发调试页：未开启 VITE_ENABLE_API_TEST 时不注册路由，
        // 直接访问会落入下面的 catch-all「页面不存在」，菜单项也同步隐藏。
        ...(apiTestEnabled
          ? [
              {
                path: 'settings/api-test',
                name: 'api-test',
                component: () => import('@/features/api-test/ApiTestView.vue'),
                meta: { title: 'API 测试' },
              },
            ]
          : []),
        {
          path: 'account/password',
          name: 'change-password',
          component: () => import('@/features/auth/ChangePasswordView.vue'),
          meta: { title: '修改密码' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/app/NotFoundView.vue'),
      meta: { title: '页面不存在', public: true },
    },
  ],
})

router.beforeEach(async (to) => {
  if (to.meta.shell) startPageProgress()

  const auth = useAuthStore(pinia)

  if (to.meta.public) {
    if (to.name === 'login' && auth.isAuthenticated) return { name: 'dashboard' }
    return true
  }

  try {
    await auth.bootstrap()
  } catch {
    auth.clearSession()
  }

  if (!auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (auth.admin?.must_change_password && to.name !== 'change-password') {
    return { name: 'change-password' }
  }

  return true
})

router.afterEach((to, _from, failure) => {
  // 被新导航取消的旧导航不要收尾，否则会把仍在加载的新页面误判为完成
  if (!isNavigationFailure(failure, NavigationFailureType.cancelled)) finishPageProgress()

  document.title = to.meta.title ? `${to.meta.title} | Stock Flow` : 'Stock Flow'
})

router.onError((_error, to) => {
  if (to.meta.shell) failPageProgress()
})
