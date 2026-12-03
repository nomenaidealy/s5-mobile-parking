<template>
    <ion-page>
        <ion-tabs>
            <ion-router-outlet />
            <ion-tab-bar slot="bottom">
                <ion-tab-button tab="vehicules" href="/gestionnaire/tabs/vehicules">
                    <ion-icon :icon="carOutline" />
                    <ion-label>Véhicules</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="scanner" href="/gestionnaire/tabs/scanner">
                    <ion-icon :icon="qrCodeOutline" />
                    <ion-label>Scanner</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="clients" href="/gestionnaire/tabs/clients">
                    <ion-icon :icon="peopleOutline" />
                    <ion-label>Clients</ion-label>
                    <ion-badge v-if="pendingKycCount > 0" color="danger">
                        {{ pendingKycCount }}
                    </ion-badge>
                </ion-tab-button>
                <ion-tab-button tab="historique" href="/gestionnaire/tabs/historique">
                    <ion-icon :icon="receiptOutline" />
                    <ion-label>Historique</ion-label>
                </ion-tab-button>
            </ion-tab-bar>
        </ion-tabs>
    </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonPage, IonTabs, IonRouterOutlet, IonTabBar, IonTabButton, IonIcon, IonLabel, IonBadge } from '@ionic/vue';
import { carOutline, qrCodeOutline, peopleOutline, receiptOutline } from 'ionicons/icons';
import { useGestionnaireNotifications } from '@/composables/useGestionnaireNotifs';
import { useExpirationAuto } from '@/composables/useExpirationAuto';

// Libère les places des clients qui ne sont pas venus à temps
useExpirationAuto(null);

const pendingKycCount = ref(0);

useGestionnaireNotifications((count) => {
    pendingKycCount.value = count;
});
</script>