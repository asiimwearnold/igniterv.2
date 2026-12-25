import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./components.css";
import "./marketplace.css";
import "./listing-detail.css";
import "./school.css";
import "./mobile.css";
import { CartProvider } from "@/context/CartContext";
import { CompareProvider } from "@/context/CompareContext";
import { CallProvider } from "@/components/call/CallProvider";
import CompareBar from "@/components/CompareBar";
import PwaManager from "@/components/PwaManager";
import ShellRuntime from "@/components/ShellRuntime";

// Self-hosted fonts (latin subsets): builds and page loads no longer depend on
// fetching Google Fonts — the build failed repeatedly when that request flaked.
const bebasNeue = localFont({
  src: "./fonts/BebasNeue-Regular.woff2",
  weight: "400",
  style: "normal",
  display: "swap",
  variable: "--font-bebas-neue",
  fallback: ["sans-serif"],
});

const dmSans = localFont({
  src: "./fonts/DMSans-Variable.woff2",
  weight: "300 600",
  style: "normal",
  display: "swap",
  variable: "--font-dm-sans",
  fallback: ["sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: "Ignite RV — Buy, Rent & Sell Cars, Parts & Accessories | Kampala",
  description:
    "Kampala's car marketplace. Buy or rent cars, shop parts and accessories by make, model and year, sell your car free, and join the driving school at Ignite RV.",
  manifest: "/manifest.webmanifest",
  applicationName: "Ignite RV",
  appleWebApp: {
    capable: true,
    title: "Ignite RV",
    statusBarStyle: "black-translucent",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
    shortcut: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e0e0e",
  colorScheme: "dark",
};

/**
 * Marks installed / standalone launches before first paint so CSS can hide
 * install prompts and pad for the status bar without a flash.
 */
const standaloneBootstrap = `try{if(window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true){document.documentElement.classList.add("is-standalone");}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables live on <html>: globals.css defines --font-bebas/--font-dm
    // on :root and resolves them there, so they must be in scope on <html>
    // itself. suppressHydrationWarning covers the pre-paint `is-standalone`
    // class the bootstrap script adds before React hydrates.
    <html
      lang="en"
      className={`${bebasNeue.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: standaloneBootstrap }} />
      </head>
      <body>
        <CartProvider>
          <CompareProvider>
            <CallProvider>
              {children}
              <CompareBar />
              <PwaManager />
              <ShellRuntime />
            </CallProvider>
          </CompareProvider>
        </CartProvider>
      </body>
    </html>
  );
}
