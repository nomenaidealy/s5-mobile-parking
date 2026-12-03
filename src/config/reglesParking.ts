import type { Reservation } from "@/types/parking";

export const RESERVATION_MAX_AVANCE_H = 24;

export const ENTREE_AVANCE_MIN = 30;

export const ENTREE_RETARD_MIN = 30;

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
