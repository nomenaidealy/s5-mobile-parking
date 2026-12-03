<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { onMounted, watch } from "vue";
import { IonApp, IonRouterOutlet } from "@ionic/vue";
import { useAuth } from "@/composables/useAuth";
import {
  demanderPermissionNotifications,
  demarrerNotifications,
  arreterNotifications,
} from "@/services/notificationService";

const { user, role } = useAuth();

// 1. Demander la permission au démarrage
onMounted(() => {
  demanderPermissionNotifications();
});

// 2. Écouter seulement si un CLIENT est connecté
watch(
  [() => user.value?.uid, role],
  ([uid, r]) => {
    if (uid && r === "client") demarrerNotifications(uid);
    else arreterNotifications();
  },
  { immediate: true }
);
</script>