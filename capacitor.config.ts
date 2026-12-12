import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.imwbd.app',
  appName: 'IMWBD',
  webDir: 'dist',
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    SystemBars: {
      style: 'DARK',
    },
  },
  android: {
    backgroundColor: '#0e1215',
    allowMixedContent: false,
  },
};

export default config;
