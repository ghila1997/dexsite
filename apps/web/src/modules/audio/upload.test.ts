import { describe, expect, it } from "vitest";
import { isAlreadyExists, storagePathFor } from "./upload";

describe("isAlreadyExists", () => {
  it("riconosce il file gia' caricato (409 / messaggio)", () => {
    expect(isAlreadyExists({ statusCode: "409" })).toBe(true);
    expect(isAlreadyExists({ statusCode: 409 })).toBe(true);
    expect(isAlreadyExists({ message: "The resource already exists" })).toBe(true);
  });
  it("altri errori non lo sono", () => {
    expect(isAlreadyExists({ statusCode: "500", message: "boom" })).toBe(false);
    expect(isAlreadyExists(null)).toBe(false);
  });
});

describe("storagePathFor", () => {
  it("cartella dell'utente, poi sopralluogo, poi il vocale", () => {
    expect(
      storagePathFor({ id: "n1", ownerId: "u1", inspectionId: "i1", mime: "audio/webm;codecs=opus" }),
    ).toBe("u1/i1/n1.webm");
    expect(storagePathFor({ id: "n2", ownerId: "u1", inspectionId: "i1", mime: "audio/mp4" })).toBe("u1/i1/n2.m4a");
  });
});
