<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet />
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="places" href="/client/places">
          <ion-icon :icon="carOutline" />
          <ion-label>Places</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="reservations" href="/client/reservations">
          <ion-icon :icon="calendarOutline" />
          <ion-label>Réservations</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="profil" href="/client/profil">
          <ion-icon :icon="personOutline" />
          <ion-label>Profil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { IonPage, IonTabs, IonRouterOutlet, IonTabBar, IonTabButton, IonIcon, IonLabel } from "@ionic/vue";
import { computed } from "vue";
import { carOutline, calendarOutline, personOutline } from "ionicons/icons";
import { useAuth } from "@/composables/useAuth";
import { useExpirationAuto } from "@/composables/useExpirationAuto";

// Expire automatiquement les réservations du client non utilisées à temps
const { user } = useAuth();
useExpirationAuto(computed(() => user.value?.uid));
</script>