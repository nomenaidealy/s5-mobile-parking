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

// Une icône et une couleur selon le type de place (créé librement par l'admin)
function famille(zone: string): string {
  const nom = zone.toLowerCase();
  if (nom.includes("sous-sol") || nom.includes("étage") || nom.includes("etage") || nom.includes("niveau")) return "niveau";
  if (nom.includes("ext")) return "exterieur";
  if (nom.includes("vip")) return "vip";
  if (nom.includes("élec") || nom.includes("elec")) return "electrique";
  return "";
}

const iconeZone = computed(() => {
  switch (famille(props.place.zone)) {
    case "niveau":
      return layersOutline;
    case "exterieur":
      return sunnyOutline;
    case "vip":
      return starOutline;
    case "electrique":
      return flashOutline;
    default:
      return carOutline;
  }
});

const classeZone = computed(() => {
  switch (famille(props.place.zone)) {
    case "niveau":
      return "zone-soussol";
    case "exterieur":
      return "zone-exterieur";
    case "vip":
      return "zone-vip";
    case "electrique":
      return "zone-electrique";
    default:
      return "";
  }
});
</script>

<!-- Le CSS de ce composant est dans src/theme/composants/placecard.css -->
<style scoped src="@/theme/composants/placecard.css"></style>
