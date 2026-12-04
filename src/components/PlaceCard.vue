<template>
  <article class="place">
    <!-- Icône de la zone -->
    <div :class="['place-icone', classeZone]">
      <ion-icon :icon="iconeZone" />
    </div>

    <!-- Infos -->
    <div class="place-infos">
      <p class="place-numero">{{ place.numero }}</p>
      <p class="place-zone">{{ place.zone }}</p>
      <p class="place-tarif">{{ tarifTexte }}</p>
    </div>

    <!-- Bouton -->
    <button type="button" class="place-bouton" @click="emit('reserver', place)">
      Réserver
      <ion-icon :icon="arrowForward" />
    </button>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { IonIcon } from "@ionic/vue";
import {
  arrowForward,
  layersOutline,
  sunnyOutline,
  starOutline,
  flashOutline,
  carOutline,
} from "ionicons/icons";
import type { ParkingPlace } from "@/types/parking";

// UNE place reçue de la page
const props = defineProps<{
  place: ParkingPlace;
}>();

// Événement envoyé à la page quand on clique sur "Réserver"
const emit = defineEmits<{
  (e: "reserver", place: ParkingPlace): void;
}>();

// "Gratuit" si 0, sinon "2 000 Ar / h"
const tarifTexte = computed(() =>
  props.place.tarif_horaire === 0
    ? "Gratuit"
    : `${props.place.tarif_horaire.toLocaleString("fr-FR")} Ar / h`
);

// Une icône et une couleur par zone
const iconeZone = computed(() => {
  switch (props.place.zone) {
    case "Sous-sol":
      return layersOutline;
    case "Extérieur":
      return sunnyOutline;
    case "VIP":
      return starOutline;
    case "Électrique":
      return flashOutline;
    default:
      return carOutline;
  }
});

const classeZone = computed(() => {
  switch (props.place.zone) {
    case "Sous-sol":
      return "zone-soussol";
    case "Extérieur":
      return "zone-exterieur";
    case "VIP":
      return "zone-vip";
    case "Électrique":
      return "zone-electrique";
    default:
      return "";
  }
});
</script>

<!-- Le CSS de ce composant est dans src/theme/placecard.css -->
<style scoped src="../theme/placecard.css"></style>