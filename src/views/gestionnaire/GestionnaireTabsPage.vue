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
                    <ion-label>Scanner QR</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="clients" href="/gestionnaire/tabs/clients">
                    <ion-icon :icon="peopleOutline" />
                    <ion-label>Clients</ion-label>
                    <ion-badge v-if="pendingKycCount > 0" color="danger">
                        {{ pendingKycCount }}
                    </ion-badge>
                </ion-tab-button>

                <ion-tab-button tab="places" href="/gestionnaire/tabs/places">
                    <ion-icon :icon="gridOutline" />
                    <ion-label>Places</ion-label>
                </ion-tab-button>
            </ion-tab-bar>
        </ion-tabs>
    </ion-page>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue';
import { IonPage, IonTabs, IonRouterOutlet, IonTabBar, IonTabButton, IonIcon, IonLabel, IonBadge } from '@ionic/vue';
import { carOutline, qrCodeOutline, peopleOutline, gridOutline } from 'ionicons/icons';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';

const pendingKycCount = ref(0);

const q = query(
    collection(db, 'users'),
    where('role', '==', 'client'),
    where('kyc_statut', '==', 'en_attente')
);

const unsubscribe = onSnapshot(q, (snap) => {
    pendingKycCount.value = snap.size;
});

onUnmounted(() => unsubscribe());
</script>