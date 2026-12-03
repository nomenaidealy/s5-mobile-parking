<template>
    <div class="carte place">
        <div>
            <p class="numero">{{ place.numero }}</p>
            <p class="aide">{{ place.zone }} · {{ tarifTexte }}</p>
        </div>
        <ion-button size="small" @click="emit('reserver', place)">Réserver</ion-button>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { IonButton } from "@ionic/vue";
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

<style scoped>
.place {
    display: flex;
    align-items: center;
    justify-content: space-between;
}
.numero {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
}
.aide {
    margin: 2px 0 0;
}
</style>
