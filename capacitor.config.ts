import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aetherion.oracle",
  appName: "Aetherion Oracle",
  webDir: "dist",
  server: {
    cleartext: true,
  },
  ios: {
    contentInset: "always",
  },
  android: {
    backgroundColor: "#000000",
  },
};

export default config;
