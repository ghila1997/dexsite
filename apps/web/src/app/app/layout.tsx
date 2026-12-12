import { Suspense } from "react";
import { NavTracker } from "@/modules/aspetto/back-button";
import { ThemeStyle } from "@/modules/aspetto/theme-style";
import { QueueSync } from "@/modules/audio/queue-sync";
import { GuideLoader } from "@/modules/guida/server";
import { ReturningMark } from "@/modules/auth/returning";
import { ErrorCatcher } from "@/modules/pareri/catcher";
import { FeedbackHost } from "@/modules/pareri/feedback-host";
import { MemoryProvider } from "@/modules/memoria/provider";
import { OfflineRegister } from "@/modules/memoria/offline-register";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <MemoryProvider>
      <Suspense fallback={null}>
        <ThemeStyle />
      </Suspense>
      <QueueSync />
      <Suspense fallback={null}>
        <NavTracker />
      </Suspense>
      {children}
      <Suspense fallback={null}>
        <GuideLoader />
      </Suspense>
      <Suspense fallback={null}>
        <ErrorCatcher />
      </Suspense>
      <FeedbackHost />
      <ReturningMark />
      <OfflineRegister />
    </MemoryProvider>
  );
}
