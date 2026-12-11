import { describe, expect, it } from "vitest";
import { platformOf, trialHref } from "./platform";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const LINKS = { appStore: "apple", googlePlay: "google", signup: "/registrati" };

describe("dove porta Prova gratis", () => {
  it("riconosce iPhone, Android e computer", () => {
    expect(platformOf(IPHONE)).toBe("ios");
    expect(platformOf(ANDROID)).toBe("android");
    expect(platformOf(WINDOWS)).toBe("desktop");
    expect(platformOf(MAC)).toBe("desktop");
  });

  it("un iPad che si presenta come Mac si riconosce dal tocco", () => {
    expect(platformOf(MAC, 5)).toBe("ios");
  });

  it("dal telefono porta allo store giusto, dal computer alla registrazione", () => {
    expect(trialHref("ios", LINKS)).toBe("apple");
    expect(trialHref("android", LINKS)).toBe("google");
    expect(trialHref("desktop", LINKS)).toBe("/registrati");
  });

  it("con uno store non ancora pubblicato quel telefono va alla registrazione", () => {
    const soloGoogle = { ...LINKS, appStore: null };
    expect(trialHref("ios", soloGoogle)).toBe("/registrati");
    expect(trialHref("android", soloGoogle)).toBe("google");
    expect(trialHref("android", { ...LINKS, appStore: null, googlePlay: null })).toBe("/registrati");
  });
});
