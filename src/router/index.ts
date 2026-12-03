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

  // ===== ESPACE CLIENT =====
  {
    path: "/client",
    component: () => import("@/views/client/ClientTabsPage.vue"),
    meta: { role: "client" },
    children: [
      { path: "", redirect: "/client/places" },
      { path: "places", component: () => import("@/views/client/ExplorePlacesPage.vue") },
      { path: "reservations", component: () => import("@/views/client/MyReservationsPage.vue") },
      { path: "profil", component: () => import("@/views/client/ClientProfilePage.vue") },
    ],
  },
  // Pages client SANS barre d'onglets (ouvertes depuis une liste)
  {
    path: "/client/reserver/:placeId",
    component: () => import("@/views/client/ReservationFormPage.vue"),
    meta: { role: "client" },
  },
  {
    path: "/client/reservation/:id",
    component: () => import("@/views/client/ReservationDetailPage.vue"),
    meta: { role: "client" },
  },


  // Toute URL inconnue => accueil
  { path: "/:pathMatch(.*)*", redirect: "/" },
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

// Où envoyer un utilisateur connecté selon son rôle
function accueilSelonRole(role: string | null): string {
  return role === "gestionnaire" ? "/gestionnaire" : "/client";
}

// ===== GUARD : exécuté avant CHAQUE changement de page =====
router.beforeEach(async (to) => {
  await attendreAuth(); // on attend de savoir qui est connecté
  const { estConnecte, role } = useAuth();

  // 1. Pas connecté
  if (!estConnecte.value) {
    // il peut aller seulement sur /login
    return to.meta.invitesSeulement ? true : "/login";
  }

  // 2. Connecté mais sur /login ou "/" => on l'envoie dans son espace
  if (to.meta.invitesSeulement || to.path === "/") {
    return accueilSelonRole(role.value);
  }

  // 3. Connecté mais mauvais espace (ex : un client qui tape /gestionnaire)
  const roleRequis = to.matched.find((r) => r.meta.role)?.meta.role;
  if (roleRequis && roleRequis !== role.value) {
    return accueilSelonRole(role.value);
  }

  return true; // tout est bon, on laisse passer
});

export default router;