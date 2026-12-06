import { Suspense } from "react";
import { ThemeStyle } from "@/modules/aspetto/theme-style";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <ThemeStyle />
      </Suspense>
      {children}
    </>
  );
}
