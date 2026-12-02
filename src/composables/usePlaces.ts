import { ref, computed, onUnmounted} from 'vue';
import { db } from '@/firebase/config';
import type { ParkingPlace } from '@/types/parking';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';

export function usePlaces(){
    const places = ref<ParkingPlace[]>([]);
    const loading = ref(true);

    const q = query(collection(db, 'places'), orderBy('numero', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
        places.value = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
        })) as ParkingPlace[];
        loading.value = false;
    })

    onUnmounted(() => unsubscribe());

    const freePlacesCount = computed(
        () => places.value.filter((p) => p.statut === 'libre').length
    );

    const occupiedPlacesCount = computed(
        () => places.value.filter((p) => p.statut === 'occupee').length
    );

    return {
        places,
        loading,
        freePlacesCount,
        occupiedPlacesCount
    }
}