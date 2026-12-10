import { describe, expect, it } from "vitest";
import { feedbackMailFromEnv, resendMailer } from "./mailer";

describe("feedbackMailFromEnv", () => {
  it("senza chiave o destinatario non manda niente", () => {
    expect(feedbackMailFromEnv({})).toBeNull();
    expect(feedbackMailFromEnv({ RESEND_API_KEY: "re_x" })).toBeNull();
    expect(feedbackMailFromEnv({ RESEND_API_KEY: "", FEEDBACK_EMAIL_TO: "a@b.it" })).toBeNull();
    expect(feedbackMailFromEnv({ RESEND_API_KEY: "re_x", FEEDBACK_EMAIL_TO: "non-una-mail" })).toBeNull();
  });

  it("piu' destinatari separati da virgola", () => {
    expect(feedbackMailFromEnv({ RESEND_API_KEY: "re_x", FEEDBACK_EMAIL_TO: "a@b.it, c@d.it" })?.to).toEqual(["a@b.it", "c@d.it"]);
  });
});

describe("resendMailer", () => {
  it("manda risposta-a, allegato in base64 e la chiave solo nell'intestazione", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const m = resendMailer("re_segreta", "Dexsite <x@y.it>", async (url, init) => {
      sent = { url, init };
      return new Response("{}", { status: 200 });
    });
    await m.send({ to: ["io@x.it"], replyTo: "art@x.it", subject: "S", text: "T", attachments: [{ filename: "a.jpg", content: new Uint8Array([1, 2, 3]) }] });
    expect(sent!.url).toBe("https://api.resend.com/emails");
    const body = JSON.parse(String(sent!.init.body));
    expect(body).toMatchObject({ from: "Dexsite <x@y.it>", to: ["io@x.it"], reply_to: "art@x.it", attachments: [{ filename: "a.jpg", content: "AQID" }] });
    expect(String(sent!.init.body)).not.toContain("re_segreta");
  });

  it("un rifiuto diventa un errore che non mostra la chiave", async () => {
    const m = resendMailer("re_segreta", undefined, async () => new Response("no", { status: 403 }));
    await expect(m.send({ to: ["a@b.it"], subject: "s", text: "t" })).rejects.toThrow(/403/);
    await expect(m.send({ to: ["a@b.it"], subject: "s", text: "t" })).rejects.not.toThrow(/re_segreta/);
  });
});
