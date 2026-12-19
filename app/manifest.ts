import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ReelMind AI", short_name: "ReelMind", description: "Imagine It. Create It. Reel It.",
    start_url: "/studio", display: "standalone", background_color: "#090711", theme_color: "#090711",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }, { src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
