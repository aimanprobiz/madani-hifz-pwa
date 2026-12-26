import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { openOnQuranTab } from "./services/openingTab";
import { hideSystemBarsInLandscape } from "./services/landscapeFullscreen";
import { allowRotation } from "./services/screenRotation";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/videoWarmDarkStyle.css";
import "./styles/themeIsolation.css";
import "./styles/alQuranTopTabs.css";
import "./styles/tabPager.css";
import "./styles/optionAEditorialLight.css";
import "./styles/extensionSlots.css";
import "./styles/quickLogFix.css";
import "./styles/detailHero.css";
import "./styles/settings.css";
import "./styles/logSheet.css";
import "./styles/progress.css";
import "./styles/plan.css";
import "./styles/mushafLinePage.css";
import "./styles/immersiveReader.css";
import "./styles/readerFullscreenHud.css";
import "./styles/readerAmbientControls.css";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => console.warn("[PWA] Service worker registration failed:", err));
  });
}

openOnQuranTab();
allowRotation();
hideSystemBarsInLandscape();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);




