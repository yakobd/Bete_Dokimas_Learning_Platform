import type { MetadataRoute } from "next";

// Basic web app manifest. Phase 8 completes it (maskable icons from the
// emblem-only logo, install prompt, offline page).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ቤተ ዶኪማስ የትምህርት መድረክ · Bete Dokimas Learning",
    short_name: "ቤተ ዶኪማስ",
    description: "Ethiopian Orthodox marriage teaching for couples, by Bete Dokimas.",
    start_url: "/am",
    scope: "/",
    display: "standalone",
    background_color: "#FBF8F2",
    theme_color: "#20283B",
    lang: "am",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
