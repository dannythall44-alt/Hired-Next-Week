import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.hirednextweek.app",
  appName: "Hired Next Week",
  webDir: "dist/client",
  bundledWebRuntime: false,
  server: {
    // During development, you can set the URL to your dev server.
    // For production builds, leave this commented out so it loads from webDir.
    // url: "http://192.168.1.X:3000",
    cleartext: true,
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
  },
  ios: {
    contentInset: "automatic",
  },
};

export default config;
