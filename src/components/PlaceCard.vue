<template>
    <ion-card>
        <ion-card-header>
            <ion-card-title>
                {{ place.numero }}
            </ion-card-title>
            <ion-card-subtitle>
                {{ place.zone }}
            </ion-card-subtitle>
        </ion-card-header>
        <ion-card-content>
            <ion-badge>
                Libre
            </ion-badge>
            <p class="tarif">{{ tarifTexte }}</p>
            <ion-button @click="emit('reserver', place)">Reserver</ion-button>
        </ion-card-content>
    </ion-card>

</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonBadge,
  IonButton,
} from "@ionic/vue";
import type { ParkingPlace } from '@/types/parking';

    const props = defineProps<{
        place: ParkingPlace
    }>();
    const emit = defineEmits<{
        (e: "reserver", place: ParkingPlace): void;
    }>();

    const tarifTexte = computed(() =>
    props.place.tarif_horaire === 0
        ? "Gratuit"
        : `${props.place.tarif_horaire.toLocaleString("fr-FR")} Ar / h`
    );
        
    

</script>
