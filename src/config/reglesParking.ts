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

/** Règles proposées pour un nouveau type de place */
export const REGLES_PAR_DEFAUT: ReglesTarif = {
  tarif_horaire: 2000,
  franchise_minutes: 15,
  plafond_journalier_heures: 10,
  taux_majoration_depassement: 0.5,
  forfait_ticket_perdu: 20000,
};

/** Types de place utilisés tant que l'admin n'a rien enregistré */
export const TARIFICATION_PAR_DEFAUT: Record<PlaceZone, ReglesTarif> = {
  "Sous-sol": { ...REGLES_PAR_DEFAUT, tarif_horaire: 2000, forfait_ticket_perdu: 20000 },
  "Extérieur": { ...REGLES_PAR_DEFAUT, tarif_horaire: 1500, forfait_ticket_perdu: 15000 },
  "VIP": { ...REGLES_PAR_DEFAUT, tarif_horaire: 5000, forfait_ticket_perdu: 50000 },
  "Électrique": { ...REGLES_PAR_DEFAUT, tarif_horaire: 3000, forfait_ticket_perdu: 30000 },
};

/** Noms des types triés : "1er étage" avant "2e étage", "VIP" après "Sous-sol" */
export function trierZones(noms: string[]): string[] {
  return [...noms].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
}

const CARACTERES_INTERDITS = /[./\\[\]*`~]/;

/** Vérifie et nettoie le nom d'un type de place. */
export function nettoyerNomZone(nom: string): string {
  const propre = nom.trim().replace(/\s+/g, " ");
  if (!propre) throw new Error("Le nom du type est obligatoire.");
  if (propre.length > 30) throw new Error("Nom trop long (30 caractères maximum).");
  if (CARACTERES_INTERDITS.test(propre)) throw new Error("Caractères interdits : . / \\ [ ] * ` ~");
  return propre;
}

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
