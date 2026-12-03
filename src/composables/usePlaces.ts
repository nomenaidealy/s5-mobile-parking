import { ref, computed, onUnmounted} from 'vue';
import { db } from '@/firebase/config';
import type { ParkingPlace } from '@/types/parking';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';

export function usePlaces(){
    const places = ref<ParkingPlace[]>([]);
    const loading = ref(true);
    const erreur = ref("");
    

    const q = query(collection(db, 'places'), orderBy('numero', 'desc'));

      const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      places.value = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as ParkingPlace[];
      loading.value = false;
    },
    (err) => {
      console.error("Erreur lecture places :", err);
      erreur.value = "Impossible de charger les places.";
      loading.value = false;
    }
  );


    onUnmounted(() => unsubscribe());

    const total = computed(() => places.value.length);

    const freePlacesCount = computed(
        () => places.value.filter((p) => p.statut === 'libre').length
    );

    const occupiedPlacesCount = computed(
        () => places.value.filter((p) => p.statut === 'occupee').length
    );

    const tauxOccupation = computed(
        () => total.value === 0 ? 0 : Math.round((occupiedPlacesCount.value/total.value)* 100)

        
    );

    return {
        places,
        loading,
        freePlacesCount,
        occupiedPlacesCount,
        total,
        tauxOccupation,
        erreur
    }
}