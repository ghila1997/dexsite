import { describe, expect, it } from "vitest";
import { afterExchange, decideCallback, hashHasLinkError, noticeFor, safeNext } from "./callback";

describe("safeNext", () => {
  it("accetta solo percorsi interni", () => {
    expect(safeNext("/nuova-password")).toBe("/nuova-password");
    expect(safeNext(null)).toBe("/app");
    expect(safeNext("https://altro.it")).toBe("/app");
    expect(safeNext("//altro.it")).toBe("/app");
    expect(safeNext("/\\altro.it")).toBe("/app");
  });
});

describe("decideCallback", () => {
  it("con il codice lo scambia", () => {
    expect(decideCallback({ code: "abc" })).toEqual({ kind: "exchange", code: "abc", next: "/app" });
    expect(decideCallback({ code: "abc", next: "/nuova-password" })).toEqual({
      kind: "exchange",
      code: "abc",
      next: "/nuova-password",
    });
  });
  it("link scaduto o gia' usato: messaggio chiaro, non un errore tecnico", () => {
    expect(decideCallback({ errorCode: "otp_expired", error: "access_denied" })).toEqual({
      kind: "redirect",
      to: "/login?avviso=link-scaduto",
    });
    expect(decideCallback({})).toEqual({ kind: "redirect", to: "/login?avviso=link-scaduto" });
  });
  it("link della nuova password scaduto torna alla richiesta", () => {
    expect(decideCallback({ errorCode: "otp_expired", next: "/nuova-password" })).toEqual({
      kind: "redirect",
      to: "/password-dimenticata?avviso=link-scaduto",
    });
  });
});

describe("afterExchange", () => {
  it("riuscito: va dove doveva", () => {
    expect(afterExchange("/app", true)).toBe("/app");
    expect(afterExchange("/nuova-password", true)).toBe("/nuova-password");
  });
  it("aperto su un altro dispositivo: l'email e' comunque confermata", () => {
    expect(afterExchange("/app", false)).toBe("/login?avviso=confermata");
  });
  it("nuova password da un altro dispositivo: va richiesta di nuovo", () => {
    expect(afterExchange("/nuova-password", false)).toBe("/password-dimenticata?avviso=altro-dispositivo");
  });
});

describe("noticeFor", () => {
  it("conosce i tre avvisi e ignora il resto", () => {
    expect(noticeFor("confermata")?.tone).toBe("ok");
    expect(noticeFor("link-scaduto")?.offerResend).toBe(true);
    expect(noticeFor("altro-dispositivo")?.tone).toBe("warn");
    expect(noticeFor("boh")).toBeNull();
    expect(noticeFor(null)).toBeNull();
  });
});

describe("hashHasLinkError", () => {
  it("riconosce l'errore nel frammento", () => {
    expect(hashHasLinkError("#error=access_denied&error_code=otp_expired")).toBe(true);
    expect(hashHasLinkError("")).toBe(false);
    expect(hashHasLinkError("#access_token=x")).toBe(false);
  });
});
