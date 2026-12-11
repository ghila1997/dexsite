import { afterEach, describe, expect, it, vi } from "vitest";
import {
  NATIVE_MIC_DENIED,
  NATIVE_START_FAILED,
  createNativeRecorder,
  nativeRecorder,
  type NativeDeps,
} from "./native-recorder";

const AUDIO_B64 = btoa("audio-finto");

function deps(over: { granted?: boolean; startFails?: boolean; status?: string; empty?: boolean; noService?: boolean } = {}) {
  const calls: string[] = [];
  const d: NativeDeps = {
    platform: "android",
    recorder: {
      requestPermission: vi.fn(async () => {
        calls.push("perm");
        return { value: over.granted ?? true };
      }),
      start: vi.fn(async () => {
        calls.push("rec:start");
        if (over.startFails) throw new Error("x");
      }),
      stop: vi.fn(async () => {
        calls.push("rec:stop");
        return { value: { recordDataBase64: over.empty ? "" : AUDIO_B64, msDuration: 4200.4, mimeType: "audio/aac" } };
      }),
      status: vi.fn(async () => ({ status: over.status ?? "NONE" })),
    },
    service: over.noService
      ? null
      : {
          requestPermissions: vi.fn(async () => {
            calls.push("fgs:perm");
          }),
          start: vi.fn(async () => {
            calls.push("fgs:start");
          }),
          stop: vi.fn(async () => {
            calls.push("fgs:stop");
          }),
        },
  };
  return { d, calls };
}

describe("registratore nativo", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("avvia il servizio con la notifica prima di registrare, e lo ferma allo stop", async () => {
    const { d, calls } = deps();
    const r = createNativeRecorder(d);
    await r.start();
    const out = await r.stop();
    expect(calls).toEqual(["perm", "fgs:perm", "fgs:start", "rec:start", "rec:stop", "fgs:stop"]);
    expect(d.service!.start).toHaveBeenCalledWith(expect.objectContaining({ title: "Registrazione in corso", serviceType: 128 }));
    expect(out?.mime).toBe("audio/aac");
    expect(out?.durationMs).toBe(4200);
    expect(await out!.blob.text()).toBe("audio-finto");
  });

  it("chiede il permesso delle notifiche una volta sola", async () => {
    const { d } = deps();
    const r = createNativeRecorder(d);
    await r.start();
    await r.stop();
    await r.start();
    await r.stop();
    expect(d.service!.requestPermissions).toHaveBeenCalledTimes(1);
  });

  it("microfono negato: messaggio chiaro, niente servizio acceso", async () => {
    const { d, calls } = deps({ granted: false });
    await expect(createNativeRecorder(d).start()).rejects.toThrow(NATIVE_MIC_DENIED);
    expect(calls).toEqual(["perm"]);
  });

  it("se la registrazione non parte, la notifica non resta appesa", async () => {
    const { d, calls } = deps({ startFails: true });
    await expect(createNativeRecorder(d).start()).rejects.toThrow(NATIVE_START_FAILED);
    expect(calls.at(-1)).toBe("fgs:stop");
  });

  it("annulla: chiude, non restituisce audio e ferma il servizio", async () => {
    const { d, calls } = deps();
    const r = createNativeRecorder(d);
    await r.start();
    await r.cancel();
    expect(calls.slice(-2)).toEqual(["rec:stop", "fgs:stop"]);
  });

  it("annulla non lancia anche se il registratore e' gia' fermo", async () => {
    const { d } = deps();
    d.recorder.stop = vi.fn(async () => {
      throw new Error("non registra");
    });
    await expect(createNativeRecorder(d).cancel()).resolves.toBeUndefined();
    expect(d.service!.stop).toHaveBeenCalled();
  });

  it("registrazione vuota: null, servizio fermato", async () => {
    const { d, calls } = deps({ empty: true });
    const r = createNativeRecorder(d);
    await r.start();
    expect(await r.stop()).toBeNull();
    expect(calls.at(-1)).toBe("fgs:stop");
  });

  it("una registrazione rimasta aperta si chiude prima di partire", async () => {
    const { d, calls } = deps({ status: "RECORDING" });
    await createNativeRecorder(d).start();
    expect(calls).toEqual(["perm", "rec:stop", "fgs:perm", "fgs:start", "rec:start"]);
  });

  it("senza servizio (iPhone) registra lo stesso", async () => {
    const { d, calls } = deps({ noService: true });
    const r = createNativeRecorder(d);
    await r.start();
    expect(await r.stop()).not.toBeNull();
    expect(calls).toEqual(["perm", "rec:start", "rec:stop"]);
  });

  it("nel sito (niente Capacitor) non c'e': si usa il registratore del browser", () => {
    vi.stubGlobal("window", {});
    expect(nativeRecorder()).toBeNull();
  });

  it("nell'app con i componenti c'e'", () => {
    vi.stubGlobal("window", {
      Capacitor: {
        isNativePlatform: () => true,
        getPlatform: () => "android",
        Plugins: {
          VoiceRecorder: { requestAudioRecordingPermission() {}, startRecording() {}, stopRecording() {} },
        },
      },
    });
    expect(nativeRecorder()).not.toBeNull();
  });

  it("nell'app senza il componente del registratore: browser", () => {
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} } });
    expect(nativeRecorder()).toBeNull();
  });
});
