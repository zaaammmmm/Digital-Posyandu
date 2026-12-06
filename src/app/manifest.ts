import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Digital Posyandu — Posify",
    short_name: "Digital Posyandu",
    description: "Sistem pencatatan layanan Posyandu dan pemantauan tumbuh kembang anak",
    start_url: "/masuk",
    display: "standalone",
    background_color: "#FFF8F5",
    theme_color: "#ED1566",
    lang: "id",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
