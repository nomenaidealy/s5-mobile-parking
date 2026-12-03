<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Places disponibles</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <!-- 1. Bandeau statistique (tout le parking) -->
      <ion-card class="bandeau">
        <ion-card-content>
          <div class="chiffres">
            <span class="libres">{{ freePlacesCount }}</span>
            <span class="total">/ {{ total }} places libres</span>
          </div>
          <ion-progress-bar
            :value="tauxOccupation / 100"
            :color="tauxOccupation > 80 ? 'danger' : 'success'"
          />
          <p class="taux">Taux d'occupation : {{ tauxOccupation }} %</p>
        </ion-card-content>
      </ion-card>

      <!-- 2. Filtres par zone -->
      <ion-segment v-model="zoneChoisie" scrollable>
        <ion-segment-button v-for="z in filtres" :key="z" :value="z">
          <ion-label>{{ z }}</ion-label>
        </ion-segment-button>
      </ion-segment>

      <!-- 3. Chargement / erreur -->
      <div v-if="loading" class="centre">
        <ion-spinner />
      </div>
      <ion-text v-else-if="erreur" color="danger">
        <p class="centre">{{ erreur }}</p>
      </ion-text>

      <!-- 4. Liste des places libres -->
      <template v-else>
        <PlaceCard
          v-for="p in placesFiltrees"
          :key="p.id"
          :place="p"
          @reserver="reserver"
        />

        <!-- 5. Aucune place -->
        <p v-if="placesFiltrees.length === 0" class="centre vide">
          Aucune place libre {{ zoneChoisie === "Toutes" ? "pour le moment" : "dans cette zone" }}.
        </p>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonCard, IonCardContent, IonProgressBar,
  IonSegment, IonSegmentButton, IonLabel,
  IonSpinner, IonText,
} from "@ionic/vue";
import { usePlaces } from "@/composables/usePlaces";
import PlaceCard from "@/components/PlaceCard.vue";
import type { ParkingPlace, PlaceZone } from "@/types/parking";

const router = useRouter();

// a) Données en temps réel
const { places, loading, erreur, total, freePlacesCount, tauxOccupation } = usePlaces();

// b) Filtres
type Filtre = "Toutes" | PlaceZone;
const filtres: Filtre[] = ["Toutes", "Sous-sol", "Extérieur", "VIP", "Électrique"];
const zoneChoisie = ref<Filtre>("Toutes");

// c) Places libres de la zone choisie
const placesFiltrees = computed(() =>
  places.value.filter(
    (p) =>
      p.statut === "libre" &&
      (zoneChoisie.value === "Toutes" || p.zone === zoneChoisie.value)
  )
);

// d) Aller au formulaire de réservation
function reserver(place: ParkingPlace) {
  router.push(`/client/reserver/${place.id}`);
}

</script>

<style scoped>
.bandeau {
  margin: 0 0 16px;
}
.chiffres {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 8px;
}
.libres {
  font-size: 32px;
  font-weight: 700;
  color: var(--ion-color-success);
}
.total {
  font-size: 16px;
  color: var(--ion-color-medium);
}
.taux {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--ion-color-medium);
}
ion-segment {
  margin-bottom: 12px;
}
.centre {
  text-align: center;
  margin-top: 32px;
}
.vide {
  color: var(--ion-color-medium);
}
</style>