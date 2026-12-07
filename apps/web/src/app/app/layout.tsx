import { Suspense } from "react";
import { ThemeStyle } from "@/modules/aspetto/theme-style";
import { QueueSync } from "@/modules/audio/queue-sync";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <ThemeStyle />
      </Suspense>
      <QueueSync />
      {children}
    </>
  );
}
