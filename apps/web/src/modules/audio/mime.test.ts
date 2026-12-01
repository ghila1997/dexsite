import { describe, expect, it } from "vitest";
import { baseMime, extensionFor, pickMimeType } from "./mime";

describe("pickMimeType", () => {
  it("Safari iPhone: sceglie audio/mp4", () => {
    const supported = new Set(["audio/mp4"]);
    expect(pickMimeType((t) => supported.has(t))).toBe("audio/mp4");
  });
  it("Chrome: sceglie webm con opus", () => {
    const supported = new Set(["audio/webm;codecs=opus", "audio/webm"]);
    expect(pickMimeType((t) => supported.has(t))).toBe("audio/webm;codecs=opus");
  });
  it("nessun formato supportato: null", () => {
    expect(pickMimeType(() => false)).toBeNull();
  });
});

describe("baseMime", () => {
  it("toglie i parametri e mette in minuscolo", () => {
    expect(baseMime("Audio/WebM;codecs=opus")).toBe("audio/webm");
    expect(baseMime("audio/mp4")).toBe("audio/mp4");
  });
});

describe("extensionFor", () => {
  it("estensione dal tipo", () => {
    expect(extensionFor("audio/mp4")).toBe("m4a");
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionFor("audio/ogg")).toBe("ogg");
    expect(extensionFor("audio/strano")).toBe("bin");
  });
});
