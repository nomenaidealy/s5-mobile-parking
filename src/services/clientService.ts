// src/services/clientService.ts
import { arrayRemove, arrayUnion, collection, doc, runTransaction, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "@/firebase/config";
import type { KycDocument, ParkingPlace, Reservation, UserProfile } from "@/types/parking";
import { estExpiree, limiteReservations, RESERVATION_MAX_AVANCE_H } from "@/config/reglesParking";
import { lireTarification } from "@/services/tarificationService";
import { reglesAvecTarif, reglesDeZone } from "@/utils/tarification";

/**
 * Enregistre la photo de la pièce d'identité dans kyc_documents/{uid} (document séparé,
 * pour ne pas alourdir le profil) et passe le statut KYC à 'en_attente'.
 * Les deux écritures sont faites ensemble (batch).
 */
export async function envoyerPieceIdentite(uid: string, imageBase64: string): Promise<void> {
  const batch = writeBatch(db);
  const document: KycDocument = {
    uid,
    image_base64: imageBase64,
    envoyeLe: Timestamp.now(),
  };
  batch.set(doc(db, "kyc_documents", uid), document);
  batch.update(doc(db, "users", uid), {
    kyc_document_base64: null, // ancien emplacement, vidé
    kyc_statut: "en_attente",
    kyc_motif_refus: null,
  });
  await batch.commit();
}

export type ProfilModifiable = Pick<UserProfile, "nom_complet" | "telephone" | "plaque_defaut">;

/** Met à jour les informations personnelles du client (pas le rôle ni le KYC). */
export async function modifierProfil(uid: string, data: ProfilModifiable): Promise<void> {
  const nom = data.nom_complet.trim();
  const plaque = data.plaque_defaut.trim().toUpperCase();
  if (!nom) throw new Error("Le nom complet est obligatoire.");
  if (!plaque) throw new Error("La plaque d'immatriculation est obligatoire.");

  await updateDoc(doc(db, "users", uid), {
    nom_complet: nom,
    telephone: data.telephone.trim(),
    plaque_defaut: plaque,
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
  if (dateArrivee.getTime() > Date.now() + RESERVATION_MAX_AVANCE_H * 3600000) {
    throw new Error("TROP_EN_AVANCE");
  }

  const placeRef = doc(db, "places", placeId);
  const userRef = doc(db, "users", profil.uid);
  const resRef = doc(collection(db, "reservations")); // génère un nouvel id

  await runTransaction(db, async (tx) => {
    // 1. Relire la place DANS la transaction
    const snap = await tx.get(placeRef);
    if (!snap.exists()) throw new Error("PLACE_INTROUVABLE");
    const place = snap.data() as ParkingPlace;
    if (place.statut !== "libre") throw new Error("PLACE_DEJA_PRISE");

    const userSnap = await tx.get(userRef);
    const client = userSnap.data() as UserProfile | undefined;
    const actives = client?.reservations_actives ?? [];
    if (actives.length >= limiteReservations(client?.kyc_statut)) throw new Error("LIMITE_RESERVATIONS");

    const tarification = await lireTarification(tx);
    if (!tarification.existe) throw new Error("TARIFICATION_ABSENTE");
    const regles = reglesAvecTarif(reglesDeZone(tarification.zones, place.zone), place.tarif_horaire);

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
      tarif_horaire: place.tarif_horaire,
      regles_tarif: regles, // le client paiera selon les conditions affichées au moment de réserver
      heure_entree_reelle: null,
      heure_sortie_reelle: null,
      montant_total: 0,
      createdAt: Timestamp.now(),
    };
    tx.set(resRef, reservation);
    tx.update(userRef, { reservations_actives: arrayUnion(resRef.id) });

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
    if (reservation.id_client) {
      tx.update(doc(db, "users", reservation.id_client), { reservations_actives: arrayRemove(reservationId) });
    }
  });
}

export async function expirerReservation(reservationId: string): Promise<boolean> {
  const resRef = doc(db, "reservations", reservationId);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(resRef);
    if (!snap.exists()) return false;
    const reservation = { id: snap.id, ...snap.data() } as Reservation;
    if (!estExpiree(reservation)) return false;

    const placeRef = doc(db, "places", reservation.id_place);
    const placeSnap = await tx.get(placeRef);

    tx.update(resRef, { statut: "expiree" });
    if (reservation.id_client) {
      tx.update(doc(db, "users", reservation.id_client), { reservations_actives: arrayRemove(reservationId) });
    }
    if (placeSnap.exists() && (placeSnap.data() as ParkingPlace).reservation_active_id === reservationId) {
      tx.update(placeRef, { statut: "libre", reservation_active_id: null });
    }
    return true;
  });
}
