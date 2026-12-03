<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet />
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="places" href="/client/places">
          <ion-icon :icon="car" />
          <ion-label>Places</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="reservations" href="/client/reservations">
          <ion-icon :icon="calendar" />
          <ion-label>Réservations</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="profil" href="/client/profil">
          <ion-icon :icon="person" />
          <ion-label>Profil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { IonPage, IonTabs, IonRouterOutlet, IonTabBar, IonTabButton, IonIcon, IonLabel } from "@ionic/vue";
import { car, calendar, person } from "ionicons/icons";
</script>