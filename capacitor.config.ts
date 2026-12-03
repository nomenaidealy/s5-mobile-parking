import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 's5.itu.mobile',
  appName: 'Mobile Park',
  webDir: 'dist',
  plugins: {
    FirebaseAuthentication: {
      // On utilise le plugin natif seulement pour obtenir le jeton Google ;
      // la session est gérée par le SDK JavaScript Firebase (auth, Firestore, règles).
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
