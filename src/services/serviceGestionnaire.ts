import { db } from "@/firebase/config";
import { ParkingPlace, Reservation, UserProfile } from "@/types/parking";
import { calculateParkingFee } from "@/utils/format";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";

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

export async function validateEntryByQrToken(qrToken: string): Promise<Reservation> {
    const cleanToken = qrToken.trim();

    if (!cleanToken) {
        throw new Error('QR Code vide ou invalide');
    }

    // 1. Rechercher réservation correpondant au qr
    const q = query(collection(db, 'reservations'), where('qr_token', '==', cleanToken));
    const snap = await getDocs(q);

    if (snap.empty) {
        throw new Error('Aucune réservation ne correspond au QR Code soumis');
    }

    const resDoc = snap.docs[0];
    const reservation = { id: resDoc.id, ...resDoc.data() } as Reservation;

    // 2. Valider statut réservation
    if (reservation.statut === 'en_cours') {
        throw new Error(`Le véhicule ${reservation.plaque_vehicule} est déjà garé sur la place ${reservation.place_numero}`);
    }
    if (reservation.statut !== 'reservee') {
        throw new Error(`Reservation non valide (statut actuel : ${reservation.statut}`);
    }

    // 3. Valider statut client
    const clientSnap = await getDoc(doc(db, 'users', reservation.id_client));
    if (!clientSnap) {
        throw new Error('Client introuvable');
    }
    const client = clientSnap.data() as UserProfile;
    if (client.kyc_statut !== 'valide') {
        throw new Error(`Votre profil n'est pas encore validé : ${client.kyc_statut}`)
    }

    // 4. Transaction : réservation -> valide et place -> occupe
    const batch = writeBatch(db);
    batch.update(doc(db, 'reservations', reservation.id!), {
        statut: 'en_cours',
        heure_entree_reelle: serverTimestamp()
    });
    batch.update(doc(db, 'places', reservation.id_place), {
        statut: 'occupee',
        reservation_active_id: reservation.id!
    });

    await batch.commit();
    return {...reservation, statut: 'en_cours'};

}

export async function closeParkingSession(reservation: Reservation): Promise<number> {
    if (!reservation.id || !reservation.heure_entree_reelle) {
        throw new Error('Impossible de cloturer : heure d\'entrée manquante');
    }

    const placeSnap = await getDoc(doc(db, 'places', reservation.id_place));
    const tarifHoraire = placeSnap.exists() ? (placeSnap.data() as ParkingPlace).tarif_horaire : 0;
    
    const montantTotal = calculateParkingFee(reservation.heure_entree_reelle as Timestamp, tarifHoraire);

    const batch = writeBatch(db);
    batch.update(doc(db, 'reservations', reservation.id), { 
        statut: 'terminee',
        heure_sortie_reelle: serverTimestamp,
        montant_total: montantTotal
    });
    batch.update(doc(db, 'places', reservation.id_place), {
        statut: 'libre',
        reservation_active_id: null
    });

    await batch.commit();
    return montantTotal;
}