// src/router/index.ts
import { createRouter, createWebHistory } from "@ionic/vue-router";
import type { RouteRecordRaw } from "vue-router";
import { attendreAuth, useAuth } from "@/composables/useAuth";

const routes: RouteRecordRaw[] = [
  // Page d'accueil : le guard redirige selon le rôle
  { path: "/", redirect: "/login" },

  // Page de connexion : HORS des onglets
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/LoginPage.vue"),
    meta: { invitesSeulement: true },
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

  // ===== ESPACE GESTIONNAIRE =====
  {
    path: "/gestionnaire",
    component: () => import("@/views/gestionnaire/GestionnaireTabsPage.vue"),
    meta: { role: "gestionnaire" },
    children: [
      { path: "", redirect: "/gestionnaire/vehicules" },
      { path: "vehicules", component: () => import("@/views/gestionnaire/ActiveVehiclesPage.vue") },
      { path: "scanner", component: () => import("@/views/gestionnaire/QrScannerPage.vue") },
      { path: "clients", component: () => import("@/views/gestionnaire/ClientsListPage.vue") },
    ],
  },
  {
    path: "/gestionnaire/session/:id",
    component: () => import("@/views/gestionnaire/SessionDetailPage.vue"),
    meta: { role: "gestionnaire" },
  },
  {
    path: "/gestionnaire/client/:uid",
    component: () => import("@/views/gestionnaire/ClientKycDetailPage.vue"),
    meta: { role: "gestionnaire" },
  },

  // Toute URL inconnue => accueil
  { path: "/:pathMatch(.*)*", redirect: "/" },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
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