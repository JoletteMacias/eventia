import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.eventia.app',
  appName: 'Eventia',
  webDir: 'www',
  android: {
    // Solo para desarrollo: permite llamar a la API por http (XAMPP). En producción la API usa HTTPS.
    allowMixedContent: true,
  },
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
