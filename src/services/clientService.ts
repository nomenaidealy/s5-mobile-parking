// src/services/clientService.ts
import { collection, doc, runTransaction, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "@/firebase/config";
import type { ParkingPlace, Reservation, UserProfile } from "@/types/parking";

/**
 * Enregistre la photo de la pièce d'identité du client dans son profil
 * et passe son statut KYC à 'en_attente' (le gestionnaire devra vérifier).
 */
export async function envoyerPieceIdentite(uid: string, imageBase64: string): Promise<void> {
  await updateDoc(doc(db, "users", uid), {
    kyc_document_base64: imageBase64,
    kyc_statut: "en_attente",
    kyc_motif_refus: null,
  });
}

/**
 * Réserve une place de façon atomique :
 * - vérifie que la place est toujours libre,
 * - crée la réservation (statut 'reservee'),
 * - passe la place à 'reservee'.
 * Renvoie l'id de la réservation créée.
 */
export async function reserverPlace(
  profil: UserProfile,
  placeId: string,
  dateArrivee: Date,
  dureeHeures: number,
  plaque: string
): Promise<string> {
  if (!Number.isFinite(dureeHeures) || dureeHeures <= 0) throw new Error("DUREE_INVALIDE");

  const placeRef = doc(db, "places", placeId);
  const resRef = doc(collection(db, "reservations")); // génère un nouvel id

  await runTransaction(db, async (tx) => {
    // 1. Relire la place DANS la transaction
    const snap = await tx.get(placeRef);
    if (!snap.exists()) throw new Error("PLACE_INTROUVABLE");
    const place = snap.data() as ParkingPlace;
    if (place.statut !== "libre") throw new Error("PLACE_DEJA_PRISE");

    // 2. Créer la réservation
    const reservation: Omit<Reservation, "id"> = {
      id_client: profil.uid,
      client_nom: profil.nom_complet,
      client_kyc_statut: profil.kyc_statut,
      id_place: placeId,
      place_numero: place.numero,
      plaque_vehicule: plaque.trim().toUpperCase(),
      qr_token: `PARK_${resRef.id}_${crypto.randomUUID()}`,
      statut: "reservee",
      date_debut_prevue: Timestamp.fromDate(dateArrivee),
      duree_prevue_heures: dureeHeures,
      tarif_horaire: place.tarif_horaire, // le prix affiché au client est celui qu'il paiera
      heure_entree_reelle: null,
      heure_sortie_reelle: null,
      montant_total: 0,
      createdAt: Timestamp.now(),
    };
    tx.set(resRef, reservation);

    // 3. Bloquer la place
    tx.update(placeRef, { statut: "reservee", reservation_active_id: resRef.id });
  });

  return resRef.id;
}

/**
 * Annule une réservation de façon atomique :
 * - vérifie qu'elle est encore 'reservee' (pas déjà entrée au parking),
 * - passe la réservation à 'annulee',
 * - libère la place.
 */
export async function annulerReservation(reservationId: string): Promise<void> {
  const resRef = doc(db, "reservations", reservationId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(resRef);
    if (!snap.exists()) throw new Error("RESERVATION_INTROUVABLE");
    const reservation = snap.data() as Reservation;
    if (reservation.statut !== "reservee") throw new Error("ANNULATION_IMPOSSIBLE");

    tx.update(resRef, { statut: "annulee" });
    tx.update(doc(db, "places", reservation.id_place), {
      statut: "libre",
      reservation_active_id: null,
    });
  });
}