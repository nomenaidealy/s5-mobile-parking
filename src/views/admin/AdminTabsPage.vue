<template>
    <ion-page>
        <ion-tabs>
            <ion-router-outlet />
            <ion-tab-bar slot="bottom">
                <ion-tab-button tab="tarification" href="/admin/tabs/tarification">
                    <ion-icon :icon="pricetagsOutline" />
                    <ion-label>Tarifs</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="places" href="/admin/tabs/places">
                    <ion-icon :icon="gridOutline" />
                    <ion-label>Places</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="equipe" href="/admin/tabs/equipe">
                    <ion-icon :icon="peopleOutline" />
                    <ion-label>Équipe</ion-label>
                </ion-tab-button>

                <ion-tab-button tab="historique" href="/admin/tabs/historique">
                    <ion-icon :icon="receiptOutline" />
                    <ion-label>Historique</ion-label>
                </ion-tab-button>
            </ion-tab-bar>
        </ion-tabs>
    </ion-page>
</template>

<script setup lang="ts">
import { IonPage, IonTabs, IonRouterOutlet, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/vue';
import { pricetagsOutline, gridOutline, peopleOutline, receiptOutline } from 'ionicons/icons';
</script>
