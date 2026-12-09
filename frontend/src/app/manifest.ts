import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OrderFlow • Pedidos & Gestão",
    short_name: "OrderFlow",
    description:
      "Sistema digital de pedidos para mesas e painel administrativo em tempo real.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FAF7F2",
    theme_color: "#6D28D9",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
