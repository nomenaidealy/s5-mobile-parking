<template>
    <ion-badge :color="badgeConfig.color">
        {{ badgeConfig.label }}
    </ion-badge>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IonBadge } from '@ionic/vue';
import type { KycStatut } from '@/types/parking';

const props = defineProps<{
    statut: KycStatut;
}>();

const badgeConfig = computed(() => {
    switch (props.statut) {
        case 'valide':
            return { color: 'success', label: 'Vérifié' };
        case 'en_attente':
            return { color: 'warning', label: 'En attente' };
        case 'refuse':
            return { color: 'danger', label: 'Refusé' };
        default:
            return { color: 'medium', label: 'Non soumis' };
    }
});
</script>