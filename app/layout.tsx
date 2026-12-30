import type { Metadata, Viewport } from "next";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/barlow-condensed/900.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

import { BUSINESS } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(BUSINESS.siteUrl),
  title: {
    default: "F1 Car Wash · Doorstep & Express Foam Wash in Velachery",
    template: "%s · F1 Car Wash",
  },
  description:
    "Book a doorstep or express foam wash for your car, bike or scooter in Velachery, Chennai. Transparent prices, live slots, pay via UPI or cash after the wash.",
  applicationName: "F1 Car Wash",
  keywords: [
    "car wash Velachery",
    "doorstep car wash Chennai",
    "bike wash Velachery",
    "foam wash Chennai",
    "F1 Car Wash",
  ],
  openGraph: {
    title: "F1 Car Wash · Doorstep & Express Foam Wash in Velachery",
    description:
      "Foam wash minus the queue. Doorstep car, bike and scooter wash in Velachery, Chennai. Live slots and transparent pricing.",
    type: "website",
    locale: "en_IN",
    siteName: "F1 Car Wash",
    images: [{ url: "/images/car-wash.jpg", width: 1320, height: 733, alt: "Red sports car mid foam wash" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "F1 Car Wash · Doorstep & Express Foam Wash in Velachery",
    description: "Foam wash minus the queue. Book a doorstep wash in Velachery.",
    images: ["/images/car-wash.jpg"],
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
