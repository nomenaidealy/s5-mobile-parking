<template>
  <span :class="['statut', `statut-${statut}`]">
    <span v-if="statut === 'en_cours'" class="statut-point" />
    {{ texte }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ReservationStatut } from "@/types/parking";

const props = defineProps<{
  statut: ReservationStatut;
}>();

const textes: Record<ReservationStatut, string> = {
  reservee: "Confirmée",
  en_cours: "En cours",
  terminee: "Terminée",
  annulee: "Annulée",
  expiree: "Expirée",
};

const texte = computed(() => textes[props.statut] ?? "Inconnu");
</script>

<style scoped src="@/theme/composants/status-badge.css"></style>
