import { db } from "@/firebase/config";
import { Reservation } from "@/types/parking";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { onUnmounted, ref } from "vue";

export function useReservations(clientId?: string) {
    const reservations = ref<Reservation[]>([]);
    const loading = ref(true);

    const q = clientId ?
        query(collection(db, 'reservations'), where('id_client', '==', clientId), orderBy('createdAt', 'desc')) :
        query(collection(db, 'reservations'), where('statut', '==', 'en_cours'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
        reservations.value = snapshot.docs.map((doc) => ({
            id: doc.id,
            ... doc.data()
        })) as Reservation[];
        loading.value = false;
    })

    onUnmounted(() => unsubscribe());
    
    return {
        reservations,
        loading
    }
}