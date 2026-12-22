import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Starts the 3D scene and the typeface downloading with the HTML, rather than
 * after the first script has arrived, run and asked for them.
 */
function preloadScene(): Plugin {
  return {
    name: "preload-scene",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_, { bundle }) {
        const files = Object.keys(bundle ?? {});
        const scene = files.find((f) => /World-.*\.js$/.test(f));
        const font = files.find((f) => /national-park-latin-wght.*\.woff2$/.test(f));
        if (!scene || !font) throw new Error("preload-scene: could not find the files to preload");
        return [
          { tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `/${scene}` }, injectTo: "head" },
          { tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/${font}` }, injectTo: "head" },
        ];
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), preloadScene()],
  // The scene is one large chunk on purpose: it loads behind the loading screen.
  build: { chunkSizeWarningLimit: 700 },
});
