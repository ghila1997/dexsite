/**
 * Registratore nativo dell'app degli store (tappa 9b). Nella prova 9a il registratore del browser, dentro l'app,
 * perdeva quasi tutto l'audio a schermo bloccato o con un'altra app aperta; quello nativo con un servizio in primo
 * piano (notifica "Registrazione in corso", solo Android) non perdeva niente. Vedi notes/prova-app-negli-store.md.
 *
 * Componenti usati, installati in apps/mobile: `VoiceRecorder` (capacitor-voice-recorder) e, su Android,
 * `ForegroundService` (@capawesome-team/capacitor-android-foreground-service). Nel sito non ci sono:
 * `nativeRecorder()` torna null e si usa il registratore del browser.
 */

import { base64ToBlob, method, platform, plugin, type Platform } from "@/lib/native";
import type { Recorded } from "./recorder";

/** Tipo di servizio Android "microphone" (ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE). */
const SERVICE_TYPE_MICROPHONE = 128;
const NOTIFICATION_ID = 1001;

export const NATIVE_MIC_DENIED =
  "Microfono non disponibile. Consenti a Dexsite l'uso del microfono nelle impostazioni del telefono e riprova.";
export const NATIVE_START_FAILED = "Impossibile avviare la registrazione. Riprova.";

type Fn<A extends unknown[] = [], R = unknown> = (...args: A) => Promise<R>;

export type RecorderPlugin = {
  requestPermission: Fn<[], { value?: boolean }>;
  start: Fn;
  stop: Fn<[], { value?: { recordDataBase64?: string; msDuration?: number; mimeType?: string } }>;
  status: Fn<[], { status?: string }> | null;
};

export type ServicePlugin = {
  requestPermissions: Fn | null;
  start: Fn<[Record<string, unknown>]>;
  stop: Fn;
};

export type NativeDeps = { platform: Platform; recorder: RecorderPlugin; service: ServicePlugin | null };

export type NativeRecorder = {
  /** Apre il microfono. Lancia un Error con un messaggio da mostrare all'artigiano se non parte. */
  start: () => Promise<void>;
  /** Chiude e restituisce l'audio; null se e' vuoto. */
  stop: () => Promise<Recorded | null>;
  /** Chiude e butta via. Non lancia mai. */
  cancel: () => Promise<void>;
};

export class NativeRecorderError extends Error {}

/** Il registratore nativo, se siamo nell'app e i componenti ci sono; altrimenti null. */
export function nativeRecorder(): NativeRecorder | null {
  const deps = nativeDeps();
  return deps ? createNativeRecorder(deps) : null;
}

function nativeDeps(): NativeDeps | null {
  const p = platform();
  if (p === "web") return null;
  const vr = plugin("VoiceRecorder");
  const requestPermission = method<[], { value?: boolean }>(vr, "requestAudioRecordingPermission");
  const start = method<[], unknown>(vr, "startRecording");
  const stop = method<[], Awaited<ReturnType<RecorderPlugin["stop"]>>>(vr, "stopRecording");
  if (!requestPermission || !start || !stop) return null;
  const fgs = p === "android" ? plugin("ForegroundService") : null;
  const fgsStart = method<[Record<string, unknown>], unknown>(fgs, "startForegroundService");
  const fgsStop = method<[], unknown>(fgs, "stopForegroundService");
  return {
    platform: p,
    recorder: { requestPermission, start, stop, status: method<[], { status?: string }>(vr, "getCurrentStatus") },
    service: fgsStart && fgsStop ? { requestPermissions: method(fgs, "requestPermissions"), start: fgsStart, stop: fgsStop } : null,
  };
}

export function createNativeRecorder({ recorder, service }: NativeDeps): NativeRecorder {
  let asked = false;

  async function stopService() {
    try {
      await service?.stop();
    } catch {
      // gia' fermo
    }
  }

  return {
    async start() {
      let granted = false;
      try {
        granted = (await recorder.requestPermission()).value === true;
      } catch {
        granted = false;
      }
      if (!granted) throw new NativeRecorderError(NATIVE_MIC_DENIED);

      // Una registrazione rimasta aperta (app chiusa a meta') bloccherebbe la nuova: si chiude e si butta.
      try {
        if (recorder.status && (await recorder.status()).status !== "NONE") await recorder.stop();
      } catch {
        // niente da chiudere
      }

      if (service) {
        // Permesso per le notifiche (Android 13+), chiesto una volta: senza, il servizio va lo stesso ma la
        // notifica non si vede.
        if (!asked && service.requestPermissions) {
          asked = true;
          try {
            await service.requestPermissions();
          } catch {
            // facoltativo
          }
        }
        try {
          await service.start({
            id: NOTIFICATION_ID,
            title: "Registrazione in corso",
            body: "Dexsite sta registrando il vocale",
            smallIcon: "ic_stat_rec",
            serviceType: SERVICE_TYPE_MICROPHONE,
            silent: true,
          });
        } catch {
          // Senza servizio si registra lo stesso: a schermo acceso non perde niente.
        }
      }

      try {
        await recorder.start();
      } catch {
        await stopService();
        throw new NativeRecorderError(NATIVE_START_FAILED);
      }
    },

    async stop() {
      try {
        const v = (await recorder.stop()).value;
        const b64 = v?.recordDataBase64;
        if (!b64) return null;
        const mime = v?.mimeType || "audio/aac";
        const blob = base64ToBlob(b64, mime);
        if (!blob || blob.size === 0) return null;
        return { blob, mime, durationMs: Math.max(0, Math.round(v?.msDuration ?? 0)) };
      } finally {
        await stopService();
      }
    },

    async cancel() {
      try {
        await recorder.stop();
      } catch {
        // gia' fermo
      }
      await stopService();
    },
  };
}
