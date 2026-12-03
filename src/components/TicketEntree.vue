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

<style scoped>
.ticket {
    text-align: center;
    background: var(--carte-fond);
    border: 2px dashed var(--carte-bordure);
    border-radius: 12px;
    padding: 16px;
}
.titre {
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-top: 0;
}
.qr {
    width: 220px;
    max-width: 100%;
    background: white;
    border-radius: 8px;
}
.code {
    font-family: monospace;
    font-size: 1.8rem;
    font-weight: bold;
    letter-spacing: 3px;
    margin: 8px 0;
}
.petit {
    font-size: 0.8rem;
    color: var(--ion-color-medium);
}
</style>
