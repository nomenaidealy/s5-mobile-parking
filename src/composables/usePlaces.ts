import { ref, computed, onUnmounted} from 'vue';
import { db } from '@/firebase/config';
import type { ParkingPlace } from '@/types/parking';
import { collection, onSnapshot } from 'firebase/firestore';

export function usePlaces(){
    const places = ref<ParkingPlace[]>([]);
    const loading = ref(true);
    const erreur = ref("");
    

    // Tri fait côté appli : orderBy Firestore trie en texte ("P10" avant "P2")
    const q = collection(db, 'places');

      const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      places.value = (snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as ParkingPlace[]).sort((a, b) => a.numero.localeCompare(b.numero, 'fr', { numeric: true }));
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