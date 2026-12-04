import { collection, doc, getDoc, getDocs, Timestamp, writeBatch, type DocumentSnapshot, type Transaction } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { ConfigTarification, ParkingPlace, PlaceZone, ReglesTarif } from '@/types/parking';
import { nettoyerNomZone, REGLES_PAR_DEFAUT, TARIFICATION_PAR_DEFAUT } from '@/config/reglesParking';

export function refConfigTarification() {
    return doc(db, 'config', 'tarification');
}

/** Types de place et leurs règles : ceux enregistrés par l'admin, sinon les types par défaut. */
export function zonesDepuisDocument(snap: DocumentSnapshot): Record<PlaceZone, ReglesTarif> {
    if (!snap.exists()) {
        return { ...TARIFICATION_PAR_DEFAUT };
    }

    const config = snap.data() as ConfigTarification;
    const zones: Record<PlaceZone, ReglesTarif> = {};
    for (const nom of Object.keys(config.zones || {})) {
        zones[nom] = { ...REGLES_PAR_DEFAUT, ...config.zones[nom] };
    }
    return zones;
}

export async function lireTarification(tx?: Transaction): Promise<{ zones: Record<PlaceZone, ReglesTarif>; existe: boolean }> {
    let snap: DocumentSnapshot;
    if (tx) {
        snap = await tx.get(refConfigTarification());
    } else {
        snap = await getDoc(refConfigTarification());
    }
    return { zones: zonesDepuisDocument(snap), existe: snap.exists() };
}

/** Les règles Firestore exigent que le tarif d'une place soit celui de son type. */
export async function tarifDeZone(zone: PlaceZone): Promise<number> {
    const tarification = await lireTarification();
    if (!tarification.existe) {
        throw new Error("La tarification n'a pas encore été enregistrée par l'administrateur.");
    }
    if (!tarification.zones[zone]) {
        throw new Error(`Type de place inconnu : ${zone}.`);
    }
    return tarification.zones[zone].tarif_horaire;
}

function verifierRegles(zone: PlaceZone, regles: ReglesTarif): void {
    if (!(regles.tarif_horaire > 0)) {
        throw new Error(`${zone} : le tarif horaire doit être supérieur à 0 Ar.`);
    }
    if (!(regles.franchise_minutes >= 0 && regles.franchise_minutes <= 120)) {
        throw new Error(`${zone} : la franchise doit être entre 0 et 120 minutes.`);
    }
    if (!(regles.plafond_journalier_heures >= 1 && regles.plafond_journalier_heures <= 24)) {
        throw new Error(`${zone} : le plafond journalier doit être entre 1 et 24 heures.`);
    }
    if (!(regles.taux_majoration_depassement >= 0 && regles.taux_majoration_depassement <= 5)) {
        throw new Error(`${zone} : la majoration doit être entre 0 et 500 %.`);
    }
    if (!(regles.forfait_ticket_perdu >= 0)) {
        throw new Error(`${zone} : le forfait ticket perdu ne peut pas être négatif.`);
    }
}

function nettoyerRegles(zone: PlaceZone, regles: ReglesTarif): ReglesTarif {
    const propres: ReglesTarif = {
        tarif_horaire: Number(regles.tarif_horaire),
        franchise_minutes: Number(regles.franchise_minutes),
        plafond_journalier_heures: Number(regles.plafond_journalier_heures),
        taux_majoration_depassement: Number(regles.taux_majoration_depassement),
        forfait_ticket_perdu: Number(regles.forfait_ticket_perdu)
    };
    verifierRegles(zone, propres);
    return propres;
}

/**
 * Enregistre tous les types de place et leurs règles, et applique le tarif horaire
 * de chaque type à ses places (les réservations déjà faites gardent leur tarif).
 * `renommage` : ancien nom -> nouveau nom, pour déplacer les places d'un type renommé.
 * Renvoie le nombre de places mises à jour.
 */
export async function enregistrerTarification(
    zones: Record<PlaceZone, ReglesTarif>,
    adminUid: string,
    renommage?: { ancien: PlaceZone; nouveau: PlaceZone }
): Promise<number> {
    const noms = Object.keys(zones);
    if (noms.length === 0) {
        throw new Error('Il faut au moins un type de place.');
    }

    const nouvellesZones: Record<PlaceZone, ReglesTarif> = {};
    for (const nom of noms) {
        nouvellesZones[nom] = nettoyerRegles(nom, zones[nom]);
    }

    const batch = writeBatch(db);
    const config: ConfigTarification = {
        zones: nouvellesZones,
        majLe: Timestamp.now(),
        majPar: adminUid
    };
    batch.set(refConfigTarification(), config);

    const places = await getDocs(collection(db, 'places'));
    let placesModifiees = 0;
    for (const placeDoc of places.docs) {
        const place = placeDoc.data() as ParkingPlace;
        let zone = place.zone;
        if (renommage && zone === renommage.ancien) {
            zone = renommage.nouveau;
        }
        const nouveauTarif = nouvellesZones[zone]?.tarif_horaire;
        if (nouveauTarif === undefined) continue;
        if (zone !== place.zone || place.tarif_horaire !== nouveauTarif) {
            batch.update(placeDoc.ref, { zone: zone, tarif_horaire: nouveauTarif });
            placesModifiees++;
        }
    }

    await batch.commit();
    return placesModifiees;
}

function existeDeja(zones: Record<PlaceZone, ReglesTarif>, nom: string, sauf?: string): boolean {
    return Object.keys(zones).some((z) => z !== sauf && z.toLowerCase() === nom.toLowerCase());
}

/** Crée un type de place avec les règles par défaut. Renvoie son nom nettoyé. */
export async function creerTypePlace(nom: string, adminUid: string): Promise<PlaceZone> {
    const propre = nettoyerNomZone(nom);
    const { zones } = await lireTarification();
    if (existeDeja(zones, propre)) {
        throw new Error(`Le type « ${propre} » existe déjà.`);
    }
    await enregistrerTarification({ ...zones, [propre]: { ...REGLES_PAR_DEFAUT } }, adminUid);
    return propre;
}

/** Renomme un type de place : ses règles et toutes ses places suivent. Renvoie le nouveau nom. */
export async function renommerTypePlace(ancien: PlaceZone, nouveau: string, adminUid: string): Promise<PlaceZone> {
    const propre = nettoyerNomZone(nouveau);
    const { zones } = await lireTarification();
    if (!zones[ancien]) {
        throw new Error(`Type de place inconnu : ${ancien}.`);
    }
    if (propre === ancien) {
        return ancien;
    }
    if (existeDeja(zones, propre, ancien)) {
        throw new Error(`Le type « ${propre} » existe déjà.`);
    }

    const nouvellesZones: Record<PlaceZone, ReglesTarif> = {};
    for (const nom of Object.keys(zones)) {
        if (nom === ancien) {
            nouvellesZones[propre] = zones[nom];
        } else {
            nouvellesZones[nom] = zones[nom];
        }
    }
    await enregistrerTarification(nouvellesZones, adminUid, { ancien: ancien, nouveau: propre });
    return propre;
}

/** Supprime un type de place, seulement si aucune place ne l'utilise. */
export async function supprimerTypePlace(nom: PlaceZone, adminUid: string): Promise<void> {
    const { zones } = await lireTarification();
    if (!zones[nom]) {
        throw new Error(`Type de place inconnu : ${nom}.`);
    }
    if (Object.keys(zones).length === 1) {
        throw new Error('Il faut garder au moins un type de place.');
    }

    const places = await getDocs(collection(db, 'places'));
    const utilisees = places.docs.filter((d) => (d.data() as ParkingPlace).zone === nom).length;
    if (utilisees > 0) {
        throw new Error(`${utilisees} place(s) utilisent « ${nom} » : changez leur type ou supprimez-les d'abord.`);
    }

    const restantes: Record<PlaceZone, ReglesTarif> = {};
    for (const z of Object.keys(zones)) {
        if (z !== nom) {
            restantes[z] = zones[z];
        }
    }
    await enregistrerTarification(restantes, adminUid);
}
