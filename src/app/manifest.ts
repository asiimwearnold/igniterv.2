import type { MetadataRoute } from "next";

const shortcuts: MetadataRoute.Manifest["shortcuts"] = [
  {
    name: "Rent a car",
    short_name: "Rent",
    description: "Browse rental cars in Kampala",
    url: "/rent",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  {
    name: "Buy a car",
    short_name: "Buy",
    description: "Cars for sale on the Ignite RV marketplace",
    url: "/marketplace?mode=buy",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  {
    name: "Sell your car",
    short_name: "Sell",
    description: "Get a cash offer or list your car free",
    url: "/sell",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  {
    name: "Rent out your car",
    short_name: "Host",
    description: "Host plans and earnings calculator",
    url: "/hosts",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  {
    name: "My Account",
    short_name: "Account",
    description: "Your orders, bookings, school, licence and saved items",
    url: "/account",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  {
    name: "Parts & accessories",
    short_name: "Parts",
    description: "Lights, bumpers, tyres, wheel caps and engine parts",
    url: "/equipment",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
];

const screenshots: NonNullable<MetadataRoute.Manifest["screenshots"]> = [
  {
    src: "/screenshots/home-narrow.png",
    sizes: "540x960",
    type: "image/png",
    form_factor: "narrow",
    label: "Ignite RV app home screen",
  },
  {
    src: "/screenshots/marketplace-narrow.png",
    sizes: "540x960",
    type: "image/png",
    form_factor: "narrow",
    label: "Browse cars, rentals and parts",
  },
];

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ignite RV — Buy, Rent & Sell Cars",
    short_name: "Ignite RV",
    description:
      "Kampala's car marketplace. Buy or rent cars, shop parts & accessories, book mechanics, sell your car, or rent it out with a host plan.",
    start_url: "/marketplace?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    launch_handler: { client_mode: "navigate-existing" },
    orientation: "portrait-primary",
    background_color: "#0e0e0e",
    theme_color: "#0e0e0e",
    categories: ["shopping", "travel", "business"],
    lang: "en-UG",
    dir: "ltr",
    prefer_related_applications: false,
    screenshots,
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
      {
        src: "/icons/maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts,
  };
}
