import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { THEME_BOOT_SCRIPT } from "@/modules/aspetto/boot";
import { DEFAULT_THEME, themeCss } from "@/modules/aspetto/theme";
import { EnvBadge } from "@/modules/ambiente/env-badge";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font" });

export const metadata: Metadata = {
  title: "Dexsite",
  description: "Dal sopralluogo al preventivo, parlando.",
  appleWebApp: { capable: true, title: "Dexsite", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: DEFAULT_THEME.themeColor,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={font.variable} suppressHydrationWarning>
      <head>
        {/* Aspetto predefinito; l'area dell'app lo sostituisce con quello del profilo. */}
        <style>{`:root{${themeCss(DEFAULT_THEME)}}`}</style>
        {/* Ultimo aspetto usato su questo telefono, applicato prima del disegno: niente lampi. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        <EnvBadge />
      </body>
    </html>
  );
}
