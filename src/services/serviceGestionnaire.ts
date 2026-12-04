import { auth, db } from "@/firebase/config";
import { PLACE_ZONES, type ModePaiement, type ParkingPlace, type PlaceZone, type Intervenant, type KycDocument, type Reservation, type UserProfile } from "@/types/parking";
import { formatDateTime } from "@/utils/format";
import { calculerTarif, reglesAvecTarif, reglesDeSession, reglesDeZone, type DetailTarif } from "@/utils/tarification";
import { lireTarification, tarifDeZone } from "@/services/tarificationService";
import { debutFenetreEntree, finFenetreEntree } from "@/config/reglesParking";
import { arrayRemove, collection, doc, getDoc, getDocs, query, runTransaction, Timestamp, updateDoc, where } from "firebase/firestore";

/** Gestionnaire connecté, enregistré sur chaque action (les règles vérifient que c'est bien lui). */
function intervenantActuel(): Intervenant {
    const utilisateur = auth.currentUser;
    if (!utilisateur) {
        throw new Error('Vous devez être connecté.');
    }
    return {
        uid: utilisateur.uid,
        nom: utilisateur.displayName || utilisateur.email || utilisateur.uid
    };
}

export async function approveClientKyc(clientUid: string): Promise<void> {
    const userRef = doc(db, 'users', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'valide',
        kyc_motif_refus: null,
        kyc_decide_par: intervenantActuel(),
        kyc_decide_le: Timestamp.now()
    })
}

/** Profil du client et photo de sa pièce, pour la vérifier au guichet. */
export async function lireClientAvecPiece(uid: string): Promise<{ client: UserProfile; image: string | null }> {
    const clientSnap = await getDoc(doc(db, 'users', uid));
    if (!clientSnap.exists()) {
        throw new Error('Client introuvable');
    }
    const client = clientSnap.data() as UserProfile;

    let image: string | null = null;
    const pieceSnap = await getDoc(doc(db, 'kyc_documents', uid));
    if (pieceSnap.exists()) {
        image = (pieceSnap.data() as KycDocument).image_base64;
    } else if (client.kyc_document_base64) {
        image = client.kyc_document_base64;
    }
    return { client: client, image: image };
}

export async function rejectClientKyc(clientUid: string, motif: string): Promise<void> {
    const userRef = doc(db, 'users', clientUid);
    await updateDoc(userRef, {
        kyc_statut: 'refuse',
        kyc_motif_refus: motif.trim() || 'Document non conforme',
        kyc_decide_par: intervenantActuel(),
        kyc_decide_le: Timestamp.now()
    })
}

/** Contrôles communs avant d'accepter une entrée (statut + horaire). */
export function verifierReservationPourEntree(reservation: Reservation): void {
    if (reservation.statut === 'en_cours') {
        throw new Error(`Le véhicule ${reservation.plaque_vehicule} est déjà garé sur la place ${reservation.place_numero}`);
    }
    if (reservation.statut !== 'reservee') {
        throw new Error(`Réservation non valide (statut actuel : ${reservation.statut})`);
    }
    const maintenant = Date.now();
    const heure = (ms: number) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (maintenant < debutFenetreEntree(reservation)) {
        throw new Error(`Trop tôt : entrée possible à partir de ${heure(debutFenetreEntree(reservation))} (arrivée prévue ${formatDateTime(reservation.date_debut_prevue)})`);
    }
    if (maintenant > finFenetreEntree(reservation)) {
        throw new Error(`Réservation expirée : le client devait arriver avant ${heure(finFenetreEntree(reservation))}`);
    }
}

/** Retrouve la réservation (ou le ticket) d'un QR Code, quel que soit son statut. N'écrit rien. */
export async function trouverReservationParQr(qrToken: string): Promise<Reservation> {
    let cleanToken = qrToken.trim();
    if (!cleanToken) {
        throw new Error('QR Code vide ou invalide');
    }
    if (/^t-/i.test(cleanToken)) {
        cleanToken = cleanToken.toUpperCase();
    }

    const snap = await getDocs(query(collection(db, 'reservations'), where('qr_token', '==', cleanToken)));
    if (snap.empty) {
        throw new Error('Aucune réservation ne correspond au QR Code soumis');
    }

    return { id: snap.docs[0].id, ...snap.docs[0].data() } as Reservation;
}

/**
 * Étape 2 du scan (après confirmation de la plaque) : valide l'entrée.
 * Transaction : on relit tout pour éviter qu'un double scan valide deux fois la même entrée.
 */
export async function validerEntree(reservationId: string): Promise<Reservation> {
    const resRef = doc(db, 'reservations', reservationId);
    const gestionnaire = intervenantActuel();

    return runTransaction(db, async (tx) => {
        const resSnap = await tx.get(resRef);
        if (!resSnap.exists()) {
            throw new Error('Réservation introuvable');
        }
        const reservation = { id: resSnap.id, ...resSnap.data() } as Reservation;
        verifierReservationPourEntree(reservation);

        // Vérifier le KYC du client
        if (!reservation.id_client) {
            throw new Error('Réservation sans client associé');
        }
        const clientSnap = await tx.get(doc(db, 'users', reservation.id_client));
        if (!clientSnap.exists()) {
            throw new Error('Client introuvable');
        }
        const client = clientSnap.data() as UserProfile;
        if (client.kyc_statut !== 'valide') {
            throw new Error(`Identité du client non validée (statut KYC : ${client.kyc_statut})`);
        }

        // Tarif : celui figé à la réservation, sinon celui de la place (anciennes réservations)
        const placeRef = doc(db, 'places', reservation.id_place);
        const placeSnap = await tx.get(placeRef);
        if (!placeSnap.exists()) {
            throw new Error(`La place ${reservation.place_numero} n'existe plus`);
        }
        const place = placeSnap.data() as ParkingPlace;
        const tarification = await lireTarification(tx);
        const regles = reglesDeSession(reservation, place, tarification.zones);

        // Entrée et sortie sont horodatées avec la même horloge (celle du terminal
        // du gestionnaire) pour que le calcul de la durée soit cohérent.
        const heureEntree = Timestamp.now();

        tx.update(resRef, {
            statut: 'en_cours',
            heure_entree_reelle: heureEntree,
            tarif_horaire: regles.tarif_horaire,
            regles_tarif: regles,
            entree_validee_par: gestionnaire
        });
        tx.update(placeRef, {
            statut: 'occupee',
            reservation_active_id: reservation.id!
        });

        return {
            ...reservation,
            statut: 'en_cours',
            heure_entree_reelle: heureEntree,
            tarif_horaire: regles.tarif_horaire,
            regles_tarif: regles,
            entree_validee_par: gestionnaire
        } as Reservation;
    });
}

/** ticketPerdu : uniquement pour un véhicule entré sans réservation (le forfait s'ajoute). */
export async function closeParkingSession(
    reservation: Reservation,
    modePaiement: ModePaiement,
    ticketPerdu = false
): Promise<DetailTarif> {
    if (!reservation.id) {
        throw new Error('Réservation invalide');
    }
    const gestionnaire = intervenantActuel();
    const resRef = doc(db, 'reservations', reservation.id);
    const placeRef = doc(db, 'places', reservation.id_place);

    return runTransaction(db, async (tx) => {
        const resSnap = await tx.get(resRef);
        if (!resSnap.exists()) {
            throw new Error('Réservation introuvable');
        }
        const actuelle = resSnap.data() as Reservation;
        if (actuelle.statut !== 'en_cours' || !actuelle.heure_entree_reelle) {
            throw new Error(`Impossible de clôturer : la session n'est pas en cours (statut : ${actuelle.statut})`);
        }

        const placeSnap = await tx.get(placeRef);
        const place = placeSnap.exists() ? (placeSnap.data() as ParkingPlace) : null;
        const tarification = await lireTarification(tx);
        const regles = reglesDeSession(actuelle, place, tarification.zones);

        const heureSortie = Timestamp.now();
        const detail = calculerTarif(
            actuelle.heure_entree_reelle.toMillis(),
            heureSortie.toMillis(),
            regles,
            actuelle.duree_prevue_heures,
            ticketPerdu && !actuelle.id_client
        );

        tx.update(resRef, {
            statut: 'terminee',
            heure_sortie_reelle: heureSortie,
            montant_total: detail.montant_total,
            heures_facturees: detail.heures_facturees,
            majoration: detail.majoration,
            ticket_perdu: detail.forfait_ticket_perdu > 0,
            forfait_ticket_perdu: detail.forfait_ticket_perdu,
            mode_paiement: detail.montant_total > 0 ? modePaiement : null,
            encaisse_par: gestionnaire
        });
        if (placeSnap.exists()) {
            tx.update(placeRef, {
                statut: 'libre',
                reservation_active_id: null
            });
        }
        if (actuelle.id_client) {
            tx.update(doc(db, 'users', actuelle.id_client), { reservations_actives: arrayRemove(reservation.id) });
        }

        return detail;
    });
}

const ALPHABET_TICKET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function genererCodeTicket(): string {
    let code = 'T-';
    for (let i = 0; i < 6; i++) {
        const position = Math.floor(Math.random() * ALPHABET_TICKET.length);
        code += ALPHABET_TICKET[position];
    }
    return code;
}

export interface TicketEntree {
    reservationId: string;
    code: string;
}

export async function enregistrerEntreeSansReservation(placeId: string, plaque: string, nomClient: string): Promise<TicketEntree> {
    const plaqueNormalisee = plaque.trim().toUpperCase();
    if (!plaqueNormalisee) {
        throw new Error("La plaque d'immatriculation est obligatoire.");
    }

    const placeRef = doc(db, 'places', placeId);
    const resRef = doc(collection(db, 'reservations'));
    const code = genererCodeTicket();
    const gestionnaire = intervenantActuel();

    await runTransaction(db, async (tx) => {
        const placeSnap = await tx.get(placeRef);
        if (!placeSnap.exists()) {
            throw new Error("Cette place n'existe plus.");
        }
        const place = placeSnap.data() as ParkingPlace;
        if (place.statut !== 'libre') {
            throw new Error(`La place ${place.numero} n'est plus libre.`);
        }
        const tarification = await lireTarification(tx);
        const regles = reglesAvecTarif(reglesDeZone(tarification.zones, place.zone), place.tarif_horaire);

        const maintenant = Timestamp.now();
        const reservation: Omit<Reservation, 'id'> = {
            id_client: null,
            client_nom: nomClient.trim() || 'Sans réservation',
            client_kyc_statut: 'non_soumis',
            id_place: placeId,
            place_numero: place.numero,
            plaque_vehicule: plaqueNormalisee,
            qr_token: code,
            statut: 'en_cours',
            date_debut_prevue: maintenant,
            duree_prevue_heures: 0,
            tarif_horaire: place.tarif_horaire,
            regles_tarif: regles,
            entree_validee_par: gestionnaire,
            heure_entree_reelle: maintenant,
            heure_sortie_reelle: null,
            montant_total: 0,
            createdAt: maintenant
        };
        tx.set(resRef, reservation);
        tx.update(placeRef, { statut: 'occupee', reservation_active_id: resRef.id });
    });

    return { reservationId: resRef.id, code };
}
