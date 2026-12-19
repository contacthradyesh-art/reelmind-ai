import type { Metadata, Viewport } from "next";
import "./globals.css";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "ReelMind AI — Imagine It. Create It. Reel It.", template: "%s · ReelMind AI" },
  description: "Make vertical videos and designs right in your browser. 500 backgrounds, animated captions, auto song lyrics and Hindi voice-over. Free.",
  applicationName: "ReelMind AI",
  keywords: ["video maker", "reel maker", "2D shorts", "lyrics video", "Hindi captions", "poster maker"],
  openGraph: { title: "ReelMind AI", description: "Imagine It. Create It. Reel It.", siteName: "ReelMind AI", type: "website" },
  twitter: { card: "summary_large_image", title: "ReelMind AI", description: "Imagine It. Create It. Reel It." },
};

export const viewport: Viewport = { themeColor: "#090711", width: "device-width", initialScale: 1 };

// Runs before paint: marks the intro as seen (so it never flashes twice) and for people who prefer reduced motion.
const introGuard = `try{if(sessionStorage.getItem("rm-intro")||matchMedia("(prefers-reduced-motion: reduce)").matches||location.pathname!=="/")document.documentElement.setAttribute("data-intro","seen")}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introGuard }} />
        <noscript><style>{".reveal{opacity:1!important;transform:none!important}.intro-splash{display:none!important}"}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
