import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import Altimeter from "./components/Altimeter";
import WorldCanvas from "./components/WorldCanvas";
import Contact from "./components/sections/Contact";
import Experience from "./components/sections/Experience";
import Footer from "./components/sections/Footer";
import Header from "./components/sections/Header";
import Hero from "./components/sections/Hero";
import Logbook from "./components/sections/Logbook";
import Music from "./components/sections/Music";
import Projects from "./components/sections/Projects";

/** One scroll, one climb: the canvas sits behind and follows the sections. */
function App() {
  // The browser looks for #projects before React has rendered it.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <>
      <Analytics />
      <WorldCanvas />
      <Header />
      <main>
        <Hero />
        <Experience />
        <Projects />
        <Logbook />
        <Contact />
      </main>
      <Footer />
      <Altimeter />
      <Music />
    </>
  );
}

export default App;
