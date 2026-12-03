import { createRouter, createWebHistory } from '@ionic/vue-router';
import { RouteRecordRaw } from 'vue-router';
import GestionnaireTabsPage from '@/views/gestionnaire/GestionnaireTabsPage.vue';
import ActiveVehiclesPage from '@/views/gestionnaire/ActiveVehiclesPage.vue';
import QrScannerPage from '@/views/gestionnaire/QrScannerPage.vue';
import ClientsListPage from '@/views/gestionnaire/ClientsListPage.vue';
import ClientDetailPage from '@/views/gestionnaire/ClientDetailPage.vue';
import SessionDetailPage from '@/views/gestionnaire/SessionDetailPage.vue';
import PlaceManagementPage from '@/views/gestionnaire/PlaceManagementPage.vue';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    redirect: '/gestionnaire/tabs/vehicules'
  },
  {
    path: '/gestionnaire/tabs/',
    component: GestionnaireTabsPage,
    children: [
      {
        path: '',
        redirect: '/gestionnaire/tabs/vehicules'
      },
      {
        path: 'vehicules',
        component: ActiveVehiclesPage
      },
      {
        path: 'scanner',
        component: QrScannerPage
      },
      {
        path: 'clients',
        component: ClientsListPage
      },
      {
        path: 'places',
        component: PlaceManagementPage
      }
    ]
  },
  {
    path: '/gestionnaire/client/:uid',
    component: ClientDetailPage
  },
  {
    path: '/gestionnaire/session/:id',
    component: SessionDetailPage
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/gestionnaire/tabs/vehicules'
  }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

export default router;