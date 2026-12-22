import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/national-park/index.css";
import "./assets/styles/global.css";
import App from "./App.tsx";
import { RESUME_LINK } from "./data/content";
import NotFound from "./pages/NotFound.tsx";

const path = location.pathname.replace(/\/+$/, "");

// Vercel redirects /resume before it gets here. This covers local development.
if (path === "/resume") location.replace(RESUME_LINK);
else createRoot(document.getElementById("root")!).render(<StrictMode>{path ? <NotFound /> : <App />}</StrictMode>);
