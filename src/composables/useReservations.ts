
import { ref, computed, watch, onUnmounted } from "vue";
import { collection, onSnapshot, query, where, type Query, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/config";
import { useAuth } from "@/composables/useAuth";
import type { Reservation } from "@/types/parking";

// Petit utilitaire : trie par date (Timestamp), du plus récent au plus ancien
function parDateDesc(champ: "createdAt" | "heure_entree_reelle") {
  return (a: Reservation, b: Reservation) =>
    (b[champ]?.toMillis() ?? 0) - (a[champ]?.toMillis() ?? 0);
}


export function useReservations(clientId?: string) {
  const reservations = ref<Reservation[]>([]);
  const loading = ref(true);
  const erreur = ref("");


  const q: Query = clientId
    ? query(collection(db, "reservations"), where("id_client", "==", clientId))
    : query(collection(db, "reservations"), where("statut", "==", "en_cours"));

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const liste = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Reservation[];
      reservations.value = clientId
        ? liste.sort(parDateDesc("createdAt"))
        : liste.sort(parDateDesc("heure_entree_reelle")); // dernière entrée en premier
      loading.value = false;
    },
    (err) => {
      console.error("Erreur lecture réservations :", err);
      erreur.value = "Impossible de charger les réservations.";
      loading.value = false;
    }
  );

  onUnmounted(() => unsubscribe());

  return { reservations, loading, erreur };
}

/**
 * Réservations du CLIENT CONNECTÉ, séparées en deux listes.
 * Attend que l'utilisateur soit connu (useAuth) avant d'écouter.
 */
export function useMesReservations() {
  const { user } = useAuth();

  const reservations = ref<Reservation[]>([]);
  const loading = ref(true);
  const erreur = ref("");

  let stop: Unsubscribe | null = null;
  function arreter() {
    if (stop) {
      stop();
      stop = null;
    }
  }

  watch(
    () => user.value?.uid,
    (uid) => {
      arreter();
      reservations.value = [];
      erreur.value = "";

      if (!uid) {
        loading.value = false;
        return;
      }

      loading.value = true;
      // where obligatoire : les règles n'autorisent que SES réservations
      const q = query(collection(db, "reservations"), where("id_client", "==", uid));

      stop = onSnapshot(
        q,
        (snapshot) => {
          reservations.value = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Reservation[];
          loading.value = false;
        },
        (err) => {
          console.error("Erreur lecture réservations :", err);
          erreur.value = "Impossible de charger tes réservations.";
          loading.value = false;
        }
      );
    },
    { immediate: true }
  );

  onUnmounted(arreter);

  // Actives & à venir : la plus proche en premier
  const actives = computed(() =>
    reservations.value
      .filter((r) => r.statut === "reservee" || r.statut === "en_cours")
      .sort((a, b) => a.date_debut_prevue.toMillis() - b.date_debut_prevue.toMillis())
  );

  // Historique : la plus récente en premier
  const historique = computed(() =>
    reservations.value
      .filter((r) => r.statut === "terminee" || r.statut === "annulee" || r.statut === "expiree")
      .sort(parDateDesc("createdAt"))
  );

  return { reservations, actives, historique, loading, erreur };
}