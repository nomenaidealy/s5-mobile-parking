import { createRouter, createWebHistory } from '@ionic/vue-router';
import { RouteRecordRaw } from 'vue-router';
import { attendreAuth, useAuth } from '@/composables/useAuth';
import LoginPage from '@/views/LoginPage.vue';
import GestionnaireTabsPage from '@/views/gestionnaire/GestionnaireTabsPage.vue';
import ActiveVehiclesPage from '@/views/gestionnaire/ActiveVehiclesPage.vue';
import QrScannerPage from '@/views/gestionnaire/QrScannerPage.vue';
import ClientsListPage from '@/views/gestionnaire/ClientsListPage.vue';
import ClientDetailPage from '@/views/gestionnaire/ClientDetailPage.vue';
import SessionDetailPage from '@/views/gestionnaire/SessionDetailPage.vue';
import PlaceManagementPage from '@/views/admin/PlaceManagementPage.vue';
import HistoriquePage from '@/views/gestionnaire/HistoriquePage.vue';
import AdminTabsPage from '@/views/admin/AdminTabsPage.vue';
import TarificationPage from '@/views/admin/TarificationPage.vue';
import EquipePage from '@/views/admin/EquipePage.vue';

const routes: Array<RouteRecordRaw> = [
  // "/" -> /login ; si on est déjà connecté, le guard redirige vers l'espace du rôle
  { path: '/', redirect: '/login' },

  { path: '/login', component: LoginPage, meta: { invitesSeulement: true } },

  // ===== ESPACE CLIENT =====
  {
    path: '/client',
    component: () => import('@/views/client/ClientTabsPage.vue'),
    meta: { roles: ['client'] },
    children: [
      { path: '', redirect: '/client/places' },
      { path: 'places', component: () => import('@/views/client/ExplorePlacesPage.vue') },
      { path: 'reservations', component: () => import('@/views/client/MyReservationsPage.vue') },
      { path: 'profil', component: () => import('@/views/client/ClientProfilePage.vue') },
    ],
  },
  // Pages client SANS barre d'onglets (ouvertes depuis une liste)
  {
    path: '/client/reserver/:placeId',
    component: () => import('@/views/client/ReservationFormPage.vue'),
    meta: { roles: ['client'] },
  },
  {
    path: '/client/reservation/:id',
    component: () => import('@/views/client/ReservationDetailPage.vue'),
    meta: { roles: ['client'] },
  },

  // ===== ESPACE GESTIONNAIRE =====
  { path: '/gestionnaire', redirect: '/gestionnaire/tabs/vehicules' },
  {
    path: '/gestionnaire/tabs/',
    component: GestionnaireTabsPage,
    meta: { roles: ['gestionnaire'] },
    children: [
      { path: '', redirect: '/gestionnaire/tabs/vehicules' },
      { path: 'vehicules', component: ActiveVehiclesPage },
      { path: 'scanner', component: QrScannerPage },
      { path: 'clients', component: ClientsListPage },
      { path: 'historique', component: HistoriquePage },
    ],
  },
  {
    path: '/gestionnaire/client/:uid',
    component: ClientDetailPage,
    meta: { roles: ['gestionnaire'] },
  },
  {
    path: '/gestionnaire/session/:id',
    component: SessionDetailPage,
    meta: { roles: ['gestionnaire'] },
  },

  // ===== ESPACE ADMIN =====
  { path: '/admin', redirect: '/admin/tabs/tarification' },
  {
    path: '/admin/tabs/',
    component: AdminTabsPage,
    meta: { roles: ['admin'] },
    children: [
      { path: '', redirect: '/admin/tabs/tarification' },
      { path: 'tarification', component: TarificationPage },
      { path: 'places', component: PlaceManagementPage },
      { path: 'equipe', component: EquipePage },
      { path: 'historique', component: HistoriquePage },
    ],
  },

  // Toute URL inconnue => accueil (le guard choisit l'espace)
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

// Où envoyer un utilisateur connecté selon son rôle
function accueilSelonRole(role: string | null): string {
  if (role === 'admin') {
    return '/admin/tabs/tarification';
  }
  if (role === 'gestionnaire') {
    return '/gestionnaire/tabs/vehicules';
  }
  return '/client/places';
}

// ===== GUARD : exécuté avant CHAQUE changement de page =====
router.beforeEach(async (to) => {
  await attendreAuth(); // on attend de savoir qui est connecté
  const { estConnecte, role } = useAuth();

  // 1. Pas connecté (ou profil Firestore introuvable) : seulement /login
  if (!estConnecte.value || !role.value) {
    return to.meta.invitesSeulement ? true : '/login';
  }

  // 2. Connecté mais sur /login ou "/" => on l'envoie dans son espace
  if (to.meta.invitesSeulement) {
    return accueilSelonRole(role.value);
  }

  // 3. Connecté mais mauvais espace (ex : un client qui tape /gestionnaire)
  const autorise = to.matched.every((r) => {
    const roles = r.meta.roles as string[] | undefined;
    return !roles || roles.includes(role.value!);
  });
  if (!autorise) {
    return accueilSelonRole(role.value);
  }

  return true; // tout est bon, on laisse passer
});

export default router;
