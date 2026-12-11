import type { Metadata } from "next";
import { DemoApp } from "@/modules/sito/demo-app";
import { lockedTheme } from "@/modules/sito/theme-lock";
import "@/modules/sito/demo.css";

export const metadata: Metadata = {
  title: "Dexsite · Scena",
  robots: { index: false, follow: false },
};

/** La scheda del sopralluogo con dati inventati, mostrata dentro il telefono della pagina di presentazione. */
export default function DemoPage() {
  return (
    <>
      <style>{lockedTheme(".demo")}</style>
      <DemoApp />
    </>
  );
}
