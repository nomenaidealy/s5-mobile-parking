<template>
    <div class="ticket">
        <p class="titre">Ticket</p>
        <img v-if="qrImage" :src="qrImage" alt="QR Code du ticket" class="qr" />
        <p class="code">{{ code }}</p>
        <p><strong>{{ plaque }}</strong> · Place {{ placeNumero }}</p>
        <p>Entrée : {{ formatDateTime(heureEntree) }}</p>
        <p v-if="regles" class="petit">
            {{ formatTarif(regles.tarif_horaire) }} / h · {{ resumerRegles(regles) }}
        </p>
        <p class="petit">À garder pour la sortie (photo ou code).</p>
    </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import QRCode from 'qrcode';
import type { Timestamp } from 'firebase/firestore';
import type { ReglesTarif } from '@/types/parking';
import { formatDateTime, formatTarif } from '@/utils/format';
import { resumerRegles } from '@/utils/tarification';

const props = defineProps<{
    code: string;
    plaque: string;
    placeNumero: string;
    heureEntree: Timestamp | null;
    regles?: ReglesTarif | null;
}>();

const qrImage = ref<string | null>(null);

async function genererQr(code: string) {
    if (!code) {
        qrImage.value = null;
        return;
    }
    qrImage.value = await QRCode.toDataURL(code, { width: 280, margin: 2, errorCorrectionLevel: 'M' });
}

watch(() => props.code, genererQr, { immediate: true });
</script>

<style scoped src="@/theme/composants/ticket.css"></style>
