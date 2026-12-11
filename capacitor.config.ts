import type { CapacitorConfig } from "@capacitor/cli";

// The app id is permanent: changing it makes Android treat GRIT as a different app.
const config: CapacitorConfig = {
  appId: "io.github.mail6heatler.grit",
  appName: "GRIT",
  webDir: "out",
  android: {
    // Keep the web origin fixed at https://localhost: the phone's database belongs to it.
    allowMixedContent: false,
    // What the WebView paints before the page does. Its default is white, and that white
    // frame between Android's teal start screen and GRIT's own was the flick.
    backgroundColor: "#0F6B60",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
