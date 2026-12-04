import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { MainWindow, Shell } from "./App";
import Timer from "./routes/Timer";
import Progress from "./routes/Progress";
import Friends from "./routes/Friends";
import Settings from "./routes/Settings";
import Profile from "./routes/Profile";
import Warning from "./routes/Warning";
import Onboarding from "./routes/Onboarding";
import { BreakWindow } from "./routes/BreakOverlay";
import { isNative, isTauri } from "./platform";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <Routes>
        {/* The main window: owns the timer engine. */}
        <Route element={<MainWindow />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/" element={<Shell />}>
            <Route index element={<Timer />} />
            <Route path="progress" element={<Progress />} />
            <Route path="friends" element={<Friends />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Route>
        {/* Desktop-only satellite windows, opened from Rust. */}
        <Route path="/break/:exerciseId" element={<BreakWindow />} />
        <Route path="/warning" element={<Warning />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </React.StrictMode>,
);

// Offline support for the installed web app. The iOS and desktop builds ship
// their assets inside the bundle, so they never need (or register) a worker.
if (!isTauri && !isNative && import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
