# Mobile Park — gestion de parking (hôtel / centre commercial)

Application Ionic Vue + Capacitor (Android) avec Firebase (Auth + Firestore, plan Spark).

- **Client** : réserve une place (au plus 24 h à l'avance), envoie sa pièce d'identité, présente un QR Code à l'entrée.
- **Gestionnaire** : valide les pièces d'identité, scanne les QR Codes (entrée), clôture les sessions (sortie + montant), gère les places.

## Installation

```bash
npm install
npm run dev          # version web
npm run build && npx cap sync android && npx cap open android   # version Android
```

## Règles Firestore

Les règles sont dans `firestore.rules`. Après toute modification :

```bash
firebase deploy --only firestore:rules --project parking-hotel-b00ca
```

Les délais métier (24 h d'avance max, fenêtre d'entrée de ±30 min) sont définis dans
`src/config/reglesParking.ts` **et** repris dans `firestore.rules` : les modifier aux deux endroits.

## Connexion Google sur Android

Sur Android, la connexion Google passe par le plugin natif `@capacitor-firebase/authentication`
(les popups ne fonctionnent pas dans la WebView). Configuration à faire une fois :

1. Récupérer l'empreinte SHA-1 de la clé de signature :
   `cd android && ./gradlew signingReport` (variante `debug`).
2. Console Firebase → Paramètres du projet → application Android `s5.itu.mobile` → **Ajouter l'empreinte** (SHA-1).
3. Console Firebase → Authentication → Méthodes de connexion → activer **Google**.
4. Télécharger `google-services.json` et le placer dans `android/app/`.
5. Vérifier que `android/variables.gradle` contient `rgcfaIncludeGoogle = true`.

Chaque membre de l'équipe qui compile avec sa propre clé debug doit ajouter sa SHA-1.

## Créer un compte gestionnaire

Par sécurité, l'appli ne crée que des comptes **client** (les règles interdisent de changer son rôle).
Pour créer un gestionnaire :

1. S'inscrire normalement dans l'appli.
2. Console Firebase → Firestore → `users/{uid}` → passer le champ `role` à `gestionnaire`.

## Expiration des réservations

Sans serveur (plan Spark), l'expiration est faite par l'appli : une réservation non utilisée
30 min après l'heure prévue passe à `expiree` et la place est libérée, dès que l'appli du
gestionnaire **ou** celle du client concerné est ouverte.
