import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { SITE } from "@/lib/site";
import { Providers } from "./providers";
import "./globals.css";

// Neither face has a rupee sign, in latin or in latin-ext: every ₹ is drawn by the phone's own font.
// So only latin is preloaded; it covers every other character on the page.
const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
  display: "swap",
});
const body = Barlow({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-body",
  display: "swap",
});

const description =
  "Door to door trip plans for solo travellers, couples and teams in India. You pay the hotel's normal price and pay us ₹0. Every trip shows what we earn from partners.";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${SITE.domain}`),
  title: `${SITE.name}: door to door trips. You pay us ₹0.`,
  description,
  openGraph: {
    title: `${SITE.name}: door to door trips. You pay us ₹0.`,
    description,
    siteName: SITE.name,
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#214375",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN">
      <body className={`${display.variable} ${body.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
