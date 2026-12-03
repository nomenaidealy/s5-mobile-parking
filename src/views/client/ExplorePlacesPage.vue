<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Places</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="stats">
        <div class="stat">
          <p class="stat-valeur">{{ freePlacesCount }} / {{ total }}</p>
          <p class="stat-libelle">libres</p>
        </div>
        <div class="stat">
          <p class="stat-valeur">{{ tauxOccupation }} %</p>
          <p class="stat-libelle">occupation</p>
          <ion-progress-bar :value="tauxOccupation / 100" :color="tauxOccupation > 80 ? 'danger' : 'primary'" />
        </div>
      </div>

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

        <div v-if="placesFiltrees.length === 0" class="vide">
          <ion-icon :icon="carOutline" />
          <p>Aucune place libre.</p>
        </div>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import {
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent,
  IonProgressBar,
  IonSegment, IonSegmentButton, IonLabel,
  IonSpinner, IonText, IonIcon,
} from "@ionic/vue";
import { carOutline } from "ionicons/icons";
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
ion-segment {
  margin-bottom: 12px;
}
ion-progress-bar {
  margin-top: 6px;
}
</style>