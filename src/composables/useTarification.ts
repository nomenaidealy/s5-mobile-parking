import { onUnmounted, ref } from 'vue';
import { onSnapshot } from 'firebase/firestore';
import type { PlaceZone, ReglesTarif } from '@/types/parking';
import { TARIFICATION_PAR_DEFAUT } from '@/config/reglesParking';
import { refConfigTarification, zonesDepuisDocument } from '@/services/tarificationService';

export function useTarification() {
    const zones = ref<Record<PlaceZone, ReglesTarif>>({ ...TARIFICATION_PAR_DEFAUT });
    const existe = ref(false);
    const loading = ref(true);

    const unsubscribe = onSnapshot(
        refConfigTarification(),
        (snap) => {
            zones.value = zonesDepuisDocument(snap);
            existe.value = snap.exists();
            loading.value = false;
        },
        (error) => {
            console.error('Erreur lecture tarification : ', error);
            loading.value = false;
        }
    );

    onUnmounted(() => unsubscribe());

    return { zones, existe, loading };
}
