import type { CapacitorConfig } from "@capacitor/cli";

// Native iOS shell around the same web build (`dist/`) the desktop app uses.
const config: CapacitorConfig = {
  appId: "com.teeksone.strongdesk",
  appName: "StrongDesk",
  webDir: "dist",
  backgroundColor: "#0f1115",
  ios: {
    contentInset: "never",
    backgroundColor: "#0f1115",
  },
  plugins: {
    LocalNotifications: {
      // Show the break reminder even if it fires while the app is open.
      presentationOptions: ["banner", "sound"],
    },
  },
};

export default config;
