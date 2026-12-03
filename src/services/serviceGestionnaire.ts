import { db } from "@/firebase/config";
import { PLACE_ZONES, type ParkingPlace, type PlaceZone, type Reservation, type UserProfile } from "@/types/parking";
import { calculateParkingFee, formatDateTime } from "@/utils/format";
import { debutFenetreEntree, finFenetreEntree } from "@/config/reglesParking";
import { addDoc, collection, deleteDoc, doc, getDocs, query, runTransaction, Timestamp, updateDoc, where } from "firebase/firestore";

export async function approveClientKyc(clientUid: string): Promise<void> {
    const userRef = doc(db, 'users', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'valide',
        kyc_motif_refus: null
    })
}

export async function rejectClientKyc(clientUid: string, motif: string): Promise<void> {
    const userRef = doc(db, 'users', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'refuse',
        kyc_motif_refus: motif.trim() || 'Document non conforme'
    })
}

/** Contrôles communs avant d'accepter une entrée (statut + horaire). */
function verifierReservationPourEntree(reservation: Reservation): void {
    if (reservation.statut === 'en_cours') {
        throw new Error(`Le véhicule ${reservation.plaque_vehicule} est déjà garé sur la place ${reservation.place_numero}`);
    }
    if (reservation.statut !== 'reservee') {
        throw new Error(`Réservation non valide (statut actuel : ${reservation.statut})`);
    }
    const maintenant = Date.now();
    const heure = (ms: number) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (maintenant < debutFenetreEntree(reservation)) {
        throw new Error(`Trop tôt : entrée possible à partir de ${heure(debutFenetreEntree(reservation))} (arrivée prévue ${formatDateTime(reservation.date_debut_prevue)})`);
    }
    if (maintenant > finFenetreEntree(reservation)) {
        throw new Error(`Réservation expirée : le client devait arriver avant ${heure(finFenetreEntree(reservation))}`);
    }
}

/**
 * Étape 1 du scan : retrouve la réservation du QR Code et vérifie qu'elle est utilisable.
 * N'écrit rien : le gestionnaire doit ensuite confirmer la plaque du véhicule.
 */
export async function trouverReservationParQr(qrToken: string): Promise<Reservation> {
    const cleanToken = qrToken.trim();
    if (!cleanToken) {
        throw new Error('QR Code vide ou invalide');
    }

    const snap = await getDocs(query(collection(db, 'reservations'), where('qr_token', '==', cleanToken)));
    if (snap.empty) {
        throw new Error('Aucune réservation ne correspond au QR Code soumis');
    }

    const reservation = { id: snap.docs[0].id, ...snap.docs[0].data() } as Reservation;
    verifierReservationPourEntree(reservation);
    return reservation;
}

/**
 * Étape 2 du scan (après confirmation de la plaque) : valide l'entrée.
 * Transaction : on relit tout pour éviter qu'un double scan valide deux fois la même entrée.
 */
export async function validerEntree(reservationId: string): Promise<Reservation> {
    const resRef = doc(db, 'reservations', reservationId);

    return runTransaction(db, async (tx) => {
        const resSnap = await tx.get(resRef);
        if (!resSnap.exists()) {
            throw new Error('Réservation introuvable');
        }
        const reservation = { id: resSnap.id, ...resSnap.data() } as Reservation;
        verifierReservationPourEntree(reservation);

        // Vérifier le KYC du client
        const clientSnap = await tx.get(doc(db, 'users', reservation.id_client));
        if (!clientSnap.exists()) {
            throw new Error('Client introuvable');
        }
        const client = clientSnap.data() as UserProfile;
        if (client.kyc_statut !== 'valide') {
            throw new Error(`Identité du client non validée (statut KYC : ${client.kyc_statut})`);
        }

        // Tarif : celui figé à la réservation, sinon celui de la place (anciennes réservations)
        const placeRef = doc(db, 'places', reservation.id_place);
        const placeSnap = await tx.get(placeRef);
        if (!placeSnap.exists()) {
            throw new Error(`La place ${reservation.place_numero} n'existe plus`);
        }
        const tarif = reservation.tarif_horaire ?? (placeSnap.data() as ParkingPlace).tarif_horaire;

        // Entrée et sortie sont horodatées avec la même horloge (celle du terminal
        // du gestionnaire) pour que le calcul de la durée soit cohérent.
        const heureEntree = Timestamp.now();

        tx.update(resRef, {
            statut: 'en_cours',
            heure_entree_reelle: heureEntree,
            tarif_horaire: tarif
        });
        tx.update(placeRef, {
            statut: 'occupee',
            reservation_active_id: reservation.id!
        });

        return { ...reservation, statut: 'en_cours', heure_entree_reelle: heureEntree, tarif_horaire: tarif } as Reservation;
    });
}

export async function closeParkingSession(reservation: Reservation): Promise<number> {
    if (!reservation.id) {
        throw new Error('Réservation invalide');
    }
    const resRef = doc(db, 'reservations', reservation.id);
    const placeRef = doc(db, 'places', reservation.id_place);

    return runTransaction(db, async (tx) => {
        // Relire la réservation : évite une double clôture
        const resSnap = await tx.get(resRef);
        if (!resSnap.exists()) {
            throw new Error('Réservation introuvable');
        }
        const actuelle = resSnap.data() as Reservation;
        if (actuelle.statut !== 'en_cours' || !actuelle.heure_entree_reelle) {
            throw new Error(`Impossible de clôturer : la session n'est pas en cours (statut : ${actuelle.statut})`);
        }

        const placeSnap = await tx.get(placeRef);
        const tarifHoraire =
            actuelle.tarif_horaire ?? (placeSnap.exists() ? (placeSnap.data() as ParkingPlace).tarif_horaire : 0);

        const heureSortie = Timestamp.now();
        const montantTotal = calculateParkingFee(actuelle.heure_entree_reelle, tarifHoraire, heureSortie.toMillis());

        tx.update(resRef, {
            statut: 'terminee',
            heure_sortie_reelle: heureSortie,
            montant_total: montantTotal
        });
        if (placeSnap.exists()) {
            tx.update(placeRef, {
                statut: 'libre',
                reservation_active_id: null
            });
        }

        return montantTotal;
    });
}

export type ParkingPlaceFormData = Pick<ParkingPlace, 'numero' | 'zone' | 'tarif_horaire'>;

export async function addParkingPlace(data: ParkingPlaceFormData): Promise<void> {
    const cleanNumero = data.numero.trim().toUpperCase();
    if (!cleanNumero) {
        throw new Error('Le numéro de place est obligatoire.');
    }
    if (!data.tarif_horaire || data.tarif_horaire <= 0) {
        throw new Error('Le tarif horaire doit être supérieur à 0 Ar.');
    }

    const existing = await getDocs(
        query(collection(db, 'places'), where('numero', '==', cleanNumero))
    );
    if (!existing.empty) {
        throw new Error(`La place ${cleanNumero} existe déjà.`);
    }

    const newPlaceDoc: Omit<ParkingPlace, 'id'> = {
        numero: cleanNumero,
        zone: data.zone,
        tarif_horaire: Number(data.tarif_horaire),
        statut: 'libre',
        reservation_active_id: null
    };

    await addDoc(collection(db, 'places'), newPlaceDoc);
}

/** "sous sol", "EXTERIEUR"... -> zone officielle, ou null si inconnue */
function normaliserZone(saisie: string): PlaceZone | null {
    const simplifier = (t: string) =>
        t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]/g, '').toLowerCase();
    const cible = simplifier(saisie ?? '');
    return PLACE_ZONES.find((z) => simplifier(z) === cible) ?? null;
}

export async function updateParkingPlace(
    placeId: string,
    updates: Pick<ParkingPlace, 'zone' | 'tarif_horaire'>
): Promise<void> {
    if (!updates.tarif_horaire || updates.tarif_horaire <= 0) {
        throw new Error('Le tarif horaire doit être supérieur à 0 Ar.');
    }
    const zone = normaliserZone(updates.zone);
    if (!zone) {
        throw new Error(`Zone inconnue. Zones possibles : ${PLACE_ZONES.join(', ')}.`);
    }
    await updateDoc(doc(db, 'places', placeId), {
        zone,
        tarif_horaire: Number(updates.tarif_horaire)
    });
}

export async function deleteParkingPlace(place: ParkingPlace): Promise<void> {
  if (!place.id) return;
  if (place.statut !== 'libre') {
    throw new Error(
      `Impossible de supprimer la place ${place.numero} : elle est actuellement ${place.statut}.`
    );
  }
  await deleteDoc(doc(db, 'places', place.id));
}