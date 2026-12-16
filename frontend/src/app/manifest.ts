import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mister M Gourmet • Pedidos",
    short_name: "Mister M",
    description:
      "Sistema digital de pedidos para mesas e painel administrativo da Mister M Gourmet.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FAF7F2",
    theme_color: "#141110",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
