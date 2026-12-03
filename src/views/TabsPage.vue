<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet></ion-router-outlet>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="acceuil" href="/tabs/acceuil">
          <ion-icon aria-hidden="true" :icon="triangle" />
          <ion-label>Accueil</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="login" href="/tabs/login">
          <ion-icon aria-hidden="true" :icon="ellipse" />
          <ion-label> Login</ion-label>
        </ion-tab-button>

       
        
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { IonTabBar, IonTabButton, IonTabs, IonLabel, IonIcon, IonPage, IonRouterOutlet } from '@ionic/vue';
import { ellipse, square, triangle } from 'ionicons/icons';
</script>
