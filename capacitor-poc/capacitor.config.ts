import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.focuslamp.app',
  appName: 'FocusLamp',
  webDir: '../dist',
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#F6F8FC',
      style: 'LIGHT',
    },
  },
};

export default config;
