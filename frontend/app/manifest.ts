import type { MetadataRoute } from "next";

/** Installable app icon: the Sundown mark on the Night ground, #0b0b0c (DECISIONS D-01, DESIGN.md "Night"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dailies",
    short_name: "Dailies",
    description: "Portfolio and client delivery for video editors.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0b0b0c",
    theme_color: "#0b0b0c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
