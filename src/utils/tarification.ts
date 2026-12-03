import { TARIFICATION_PAR_DEFAUT } from '@/config/reglesParking';
import type { ModePaiement, ParkingPlace, PlaceZone, ReglesTarif, Reservation } from '@/types/parking';

export interface DetailTarif {
    minutes: number;
    heures_facturees: number;
    heures_depassement: number;
    montant_base: number;
    majoration: number;
    forfait_ticket_perdu: number;
    montant_total: number;
}

/**
 * - jusqu'à franchise_minutes : gratuit
 * - ensuite toute heure entamée est due, plafonnée à plafond_journalier_heures par tranche de 24 h
 * - chaque heure au-delà de la durée prévue est majorée de taux_majoration_depassement
 * - ticket perdu : forfait_ticket_perdu s'ajoute au montant
 */
export function calculerTarif(
    entreeMs: number,
    sortieMs: number,
    regles: ReglesTarif,
    dureePrevueHeures?: number | null,
    ticketPerdu = false
): DetailTarif {
    const minutes = Math.max(0, Math.ceil((sortieMs - entreeMs) / 60000));
    const forfait = ticketPerdu ? (regles.forfait_ticket_perdu || 0) : 0;

    if (minutes <= regles.franchise_minutes) {
        return {
            minutes: minutes,
            heures_facturees: 0,
            heures_depassement: 0,
            montant_base: 0,
            majoration: 0,
            forfait_ticket_perdu: forfait,
            montant_total: forfait
        };
    }

    const heures = Math.ceil(minutes / 60);
    const jours = Math.floor(heures / 24);
    const heuresDernierJour = Math.min(heures % 24, regles.plafond_journalier_heures);
    const heuresFacturees = jours * regles.plafond_journalier_heures + heuresDernierJour;

    let heuresDepassement = 0;
    if (dureePrevueHeures && dureePrevueHeures > 0 && heures > dureePrevueHeures) {
        heuresDepassement = heures - dureePrevueHeures;
    }

    const montantBase = heuresFacturees * regles.tarif_horaire;
    const majoration = Math.round(heuresDepassement * regles.tarif_horaire * regles.taux_majoration_depassement);

    return {
        minutes: minutes,
        heures_facturees: heuresFacturees,
        heures_depassement: heuresDepassement,
        montant_base: montantBase,
        majoration: majoration,
        forfait_ticket_perdu: forfait,
        montant_total: montantBase + majoration + forfait
    };
}

export function estimerPrix(dureeHeures: number, regles: ReglesTarif): number {
    const detail = calculerTarif(0, dureeHeures * 3600000, regles, dureeHeures);
    return detail.montant_total;
}

export function reglesDeZone(zones: Record<PlaceZone, ReglesTarif> | null | undefined, zone: PlaceZone): ReglesTarif {
    if (zones && zones[zone]) {
        return zones[zone];
    }
    if (TARIFICATION_PAR_DEFAUT[zone]) {
        return TARIFICATION_PAR_DEFAUT[zone];
    }
    return TARIFICATION_PAR_DEFAUT['Sous-sol'];
}

/** Règles à appliquer à une session : figées à l'entrée, sinon celles de la zone de la place */
export function reglesDeSession(
    reservation: Reservation,
    place: ParkingPlace | null | undefined,
    zones: Record<PlaceZone, ReglesTarif> | null | undefined
): ReglesTarif {
    if (reservation.regles_tarif) {
        return reservation.regles_tarif;
    }

    const zone = place ? place.zone : 'Sous-sol';
    const base = reglesDeZone(zones, zone);

    let tarif = base.tarif_horaire;
    if (reservation.tarif_horaire) {
        tarif = reservation.tarif_horaire;
    } else if (place) {
        tarif = place.tarif_horaire;
    }

    return reglesAvecTarif(base, tarif);
}

/** Copie des règles d'une zone avec le tarif horaire d'une place */
export function reglesAvecTarif(base: ReglesTarif, tarifHoraire: number): ReglesTarif {
    return {
        tarif_horaire: tarifHoraire,
        franchise_minutes: base.franchise_minutes,
        plafond_journalier_heures: base.plafond_journalier_heures,
        taux_majoration_depassement: base.taux_majoration_depassement,
        forfait_ticket_perdu: base.forfait_ticket_perdu
    };
}

export function resumerRegles(regles: ReglesTarif): string {
    const pourcentage = Math.round(regles.taux_majoration_depassement * 100);
    return `${regles.franchise_minutes} min offertes · max ${regles.plafond_journalier_heures} h/jour · +${pourcentage} % en dépassement`;
}

export const LIBELLES_PAIEMENT: Record<ModePaiement, string> = {
    especes: 'Espèces',
    mobile_money: 'Mobile Money',
    carte: 'Carte bancaire'
};
