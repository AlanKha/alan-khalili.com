import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "@fontsource-variable/national-park/index.css";
import "./assets/styles/global.css";
import App from "./App.tsx";
import ExternalRedirect from "./components/ExternalRedirect";
import { RESUME_LINK } from "./data/content";
import { cueOpening } from "./opening";
import NotFound from "./pages/NotFound.tsx";

cueOpening();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/resume" element={<ExternalRedirect to={RESUME_LINK} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
