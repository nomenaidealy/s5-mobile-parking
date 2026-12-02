import { Timestamp } from "firebase/firestore";

export function formatDateTime(ts: Timestamp | null | undefined): string {
    if (!ts) {
        return '';
    }

    const date = ts.toDate();
    return date.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

export function formatDuration(startTs: Timestamp | null | undefined): string {
    if (!startTs) {
        return '00h 00m';
    }

    const diffMs = Math.max(0, Date.now() - startTs.toMillis());
    const totalMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
}

export function calculateParkingFee(startTs: Timestamp, tarif_horaire: number): number {
    const diffMs = Math.max(0, Date.now() - startTs.toMillis());
    const hours = Math.max(1, Math.ceil(diffMs/3600000));
    return hours * tarif_horaire;
}

export function formatTarif(montant: number): string {
    return `${montant.toLocaleString('fr-FR')} Ar`;
}

export function normalizePlaque(plaque: string): string {
    return plaque.trim().toUpperCase();
}