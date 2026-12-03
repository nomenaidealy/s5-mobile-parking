<template>
  <ion-badge :color="infos.couleur">{{ infos.texte }}</ion-badge>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { IonBadge } from "@ionic/vue";
import type { ReservationStatut } from "@/types/parking";

const props = defineProps<{
  statut: ReservationStatut;
}>();

const correspondance: Record<ReservationStatut, { texte: string; couleur: string }> = {
  reservee: { texte: "Confirmée", couleur: "primary" },
  en_cours: { texte: "En cours", couleur: "success" },
  terminee: { texte: "Terminée", couleur: "medium" },
  annulee: { texte: "Annulée", couleur: "danger" },
  expiree: { texte: "Expirée", couleur: "warning" },
};

const infos = computed(
  () => correspondance[props.statut] ?? { texte: "Inconnu", couleur: "medium" }
);
</script>