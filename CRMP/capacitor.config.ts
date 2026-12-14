import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ma.physiobader.kinecare.crmp',
  appName: 'Physiobader CRMP',
  webDir: 'dist',
  server: {
    // Point vers l'IP du serveur pour le WebView
    androidScheme: 'http',
    url: 'http://154.146.250.249:4000'
  }
};

export default config;
