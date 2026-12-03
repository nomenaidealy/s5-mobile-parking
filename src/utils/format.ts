// src/utils/format.ts
import type { Timestamp } from "firebase/firestore";

/** Date + heure : "03/12/2026 14:30" */
export function formatDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) {
    return "";
  }

  const date = ts.toDate();
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Temps écoulé depuis une date (chronomètre) : "01h 25m" */
export function formatDuration(startTs: Timestamp | null | undefined): string {
  if (!startTs) {
    return "00h 00m";
  }

  const diffMs = Math.max(0, Date.now() - startTs.toMillis());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
}

/** Durée prévue en heures (nombre) : 3 -> "3 h", 26 -> "1 j 2 h", 48 -> "2 j" */
export function formatDureePrevue(heures: number | null | undefined): string {
  if (!heures || heures <= 0) {
    return "";
  }

  const jours = Math.floor(heures / 24);
  const reste = heures % 24;
  if (jours === 0) return `${reste} h`;
  return reste === 0 ? `${jours} j` : `${jours} j ${reste} h`;
}

/** Montant à payer à la sortie (heure entamée = heure due, minimum 1 h).
 *  `finMs` : heure de sortie (par défaut maintenant, pour une estimation). */
export function calculateParkingFee(startTs: Timestamp, tarif_horaire: number, finMs: number = Date.now()): number {
  const diffMs = Math.max(0, finMs - startTs.toMillis());
  const hours = Math.max(1, Math.ceil(diffMs / 3600000));
  return hours * tarif_horaire;
}

/** 12000 -> "12 000 Ar" ; 0 -> "Gratuit" */
export function formatTarif(montant: number): string {
  if (montant === 0) {
    return "Gratuit";
  }
  return `${montant.toLocaleString("fr-FR")} Ar`;
}

/** " 1234 tba " -> "1234 TBA" */
export function normalizePlaque(plaque: string): string {
  return plaque.trim().toUpperCase();
}