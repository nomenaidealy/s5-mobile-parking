<template>
  <ion-badge :color="infos.couleur" class="badge-kyc">
    <ion-icon :icon="infos.icone" class="icone" />
    {{ infos.texte }}
  </ion-badge>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { IonBadge, IonIcon } from "@ionic/vue";
import {
  ellipseOutline,
  timeOutline,
  checkmarkCircle,
  closeCircle,
  helpCircleOutline,
} from "ionicons/icons";
import type { KycStatut } from "@/types/parking";


const props = defineProps<{
  statut: KycStatut | null | undefined;
}>();


const correspondance: Record<KycStatut, { texte: string; couleur: string; icone: string }> = {
  non_soumis: { texte: "Non soumis", couleur: "medium", icone: ellipseOutline },
  en_attente: { texte: "En attente", couleur: "warning", icone: timeOutline },
  valide: { texte: "Vérifié", couleur: "success", icone: checkmarkCircle },
  refuse: { texte: "Refusé", couleur: "danger", icone: closeCircle },
};


const parDefaut = { texte: "Inconnu", couleur: "medium", icone: helpCircleOutline };


const infos = computed(() => (props.statut ? correspondance[props.statut] : undefined) ?? parDefaut);
</script>

<style scoped>
.badge-kyc {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 12px;
  font-weight: 500;
}
.icone {
  font-size: 14px;
}
</style>
