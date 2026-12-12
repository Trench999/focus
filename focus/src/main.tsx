import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { applyTheme, DEFAULT_THEME } from "./lib/themes";

let saved = DEFAULT_THEME;
try { saved = localStorage.getItem("focus-theme") || DEFAULT_THEME; } catch {}
applyTheme(saved);

if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
