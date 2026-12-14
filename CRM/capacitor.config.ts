import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ma.physiobader.kinecare.crm',
  appName: 'Physiobader CRM',
  webDir: 'dist',
  server: {
    // Point vers l'IP du serveur pour le WebView
    androidScheme: 'http',
    url: 'http://154.146.250.249:3000'
  }
};

export default config;
