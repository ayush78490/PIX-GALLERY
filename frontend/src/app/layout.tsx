import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import HydrationMarker from "@/components/HydrationMarker";
import RouteGate from "@/components/RouteGate";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PixGallery — Photography, thoughtfully curated",
    template: "%s · PixGallery",
  },
  description:
    "Discover exceptional photographers, explore curated visual stories, and experience photography beyond the ordinary.",
};

export const viewport: Viewport = {
  themeColor: "#f7f5f0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col bg-ivory text-ink" suppressHydrationWarning>
        <noscript>
          <style>{`.reveal,.fade-img{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <HydrationMarker />
        <SiteHeader />
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
        {/* Dashboards are app screens: no marketing footer. */}
        <RouteGate hideOn={["/studio", "/planner"]}>
          <SiteFooter />
        </RouteGate>
      </body>
    </html>
  );
}
