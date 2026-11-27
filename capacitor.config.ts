import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "dev.mytube.engineering",
  appName: "MyTube",
  webDir: "out",
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  plugins: {
    Preferences: {
      group: "MyTubeEngineeringPrefs",
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#0a0a0c",
    webContentsDebuggingEnabled: false,
  },
};

export default config;
