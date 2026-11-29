import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "dev.mytube.engineering",
  appName: "MyTube",
  webDir: "out",
  server: {
    url: "https://mytub.me",
    androidScheme: "https",
    cleartext: false,
    allowNavigation: [
      "mytub.me",
      "*.mytub.me",
      "*.supabase.co",
      "accounts.google.com",
    ],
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