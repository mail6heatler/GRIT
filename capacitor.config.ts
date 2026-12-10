import type { CapacitorConfig } from "@capacitor/cli";

// The app id is permanent: changing it makes Android treat GRIT as a different app.
const config: CapacitorConfig = {
  appId: "io.github.mail6heatler.grit",
  appName: "GRIT",
  webDir: "out",
  android: {
    // Keep the web origin fixed at https://localhost: the phone's database belongs to it.
    allowMixedContent: false,
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
