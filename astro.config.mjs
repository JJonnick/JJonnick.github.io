import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
    site: "https://jjonnick.github.io",
    integrations: [sitemap()],
    image: {
        // Hosts of the synced icons, downloaded and re-encoded at build time.
        domains: [
            "enka.network",
            "act-webstatic.hoyoverse.com",
            "fastcdn.hoyoverse.com",
            "raw.githubusercontent.com",
        ],
    },
    fonts: [
        {
            provider: fontProviders.fontsource(),
            name: "Quicksand",
            cssVariable: "--font-quicksand",
            weights: [300, 400, 500, 600, 700],
            styles: ["normal"],
        },
    ],
    vite: {
        plugins: [tailwindcss()],
    },
});
