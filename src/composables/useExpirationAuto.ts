import { onUnmounted, watch, type Ref } from "vue";
import { collection, onSnapshot, query, where, type Unsubscribe } from "firebase/firestore";
import { db } from "@/firebase/config";
import { expirerReservation } from "@/services/clientService";
import { estExpiree } from "@/config/reglesParking";
import type { Reservation } from "@/types/parking";

const INTERVALLE_MS = 60 * 1000;

export function useExpirationAuto(clientUid: Ref<string | null | undefined> | null) {
  let enAttente: Reservation[] = [];
  const enCours = new Set<string>();
  let stop: Unsubscribe | null = null;

  function verifier() {
    const maintenant = Date.now();
    for (const r of enAttente) {
      if (!r.id || enCours.has(r.id) || !estExpiree(r, maintenant)) continue;
      enCours.add(r.id);
      expirerReservation(r.id)
        .catch((e) => console.error("Erreur expiration réservation :", e))
        .finally(() => enCours.delete(r.id!));
    }
  }

  function ecouter(uid: string | null) {
    if (stop) {
      stop();
      stop = null;
    }
    enAttente = [];

    const filtres = [where("statut", "==", "reservee")];
    if (uid) filtres.unshift(where("id_client", "==", uid));

    stop = onSnapshot(
      query(collection(db, "reservations"), ...filtres),
      (snap) => {
        enAttente = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Reservation);
        verifier();
      },
      (err) => console.error("Erreur écoute expiration :", err)
    );
  }

  if (clientUid === null) {
    ecouter(null);
  } else {
    watch(
      clientUid,
      (uid) => {
        if (uid) ecouter(uid);
        else if (stop) {
          stop();
          stop = null;
        }
      },
      { immediate: true }
    );
  }

  const timer = setInterval(verifier, INTERVALLE_MS);

  onUnmounted(() => {
    clearInterval(timer);
    if (stop) stop();
  });
}
