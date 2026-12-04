import type { KycStatut, PlaceZone, ReglesTarif, Reservation } from "@/types/parking";

export const RESERVATION_MAX_AVANCE_H = 24;

export const ENTREE_AVANCE_MIN = 30;

export const ENTREE_RETARD_MIN = 30;

export const MAX_RESERVATIONS_ACTIVES = 4;

/** Tant que la pièce d'identité n'est pas validée */
export const MAX_RESERVATIONS_NON_VERIFIE = 1;

export function limiteReservations(kyc: KycStatut | null | undefined): number {
  return kyc === "valide" ? MAX_RESERVATIONS_ACTIVES : MAX_RESERVATIONS_NON_VERIFIE;
}

/** Utilisée tant que l'admin n'a pas enregistré de tarification */
export const TARIFICATION_PAR_DEFAUT: Record<PlaceZone, ReglesTarif> = {
  "Sous-sol": { tarif_horaire: 2000, franchise_minutes: 15, plafond_journalier_heures: 10, taux_majoration_depassement: 0.5, forfait_ticket_perdu: 20000 },
  "Extérieur": { tarif_horaire: 1500, franchise_minutes: 15, plafond_journalier_heures: 10, taux_majoration_depassement: 0.5, forfait_ticket_perdu: 15000 },
  "VIP": { tarif_horaire: 5000, franchise_minutes: 15, plafond_journalier_heures: 10, taux_majoration_depassement: 0.5, forfait_ticket_perdu: 50000 },
  "Électrique": { tarif_horaire: 3000, franchise_minutes: 15, plafond_journalier_heures: 10, taux_majoration_depassement: 0.5, forfait_ticket_perdu: 30000 },
};

const MINUTE = 60 * 1000;

export function debutFenetreEntree(r: Reservation): number {
  return r.date_debut_prevue.toMillis() - ENTREE_AVANCE_MIN * MINUTE;
}

export function finFenetreEntree(r: Reservation): number {
  return r.date_debut_prevue.toMillis() + ENTREE_RETARD_MIN * MINUTE;
}

export function estExpiree(r: Reservation, maintenant: number = Date.now()): boolean {
  return r.statut === "reservee" && maintenant > finFenetreEntree(r);
}

export function finPrevue(r: Reservation): number | null {
  if (!r.heure_entree_reelle || !r.duree_prevue_heures) return null;
  return r.heure_entree_reelle.toMillis() + r.duree_prevue_heures * 60 * MINUTE;
}

export function estEnDepassement(r: Reservation, maintenant: number = Date.now()): boolean {
  const fin = finPrevue(r);
  return r.statut === "en_cours" && fin !== null && maintenant > fin;
}
