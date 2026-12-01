import { describe, expect, it } from "vitest";
import { decideRedirect } from "./access";

describe("decideRedirect", () => {
  it("non loggato su /app va a /login", () => {
    expect(decideRedirect("/app", false)).toBe("/login");
    expect(decideRedirect("/app/qualcosa", false)).toBe("/login");
  });
  it("loggato su /login va a /app", () => {
    expect(decideRedirect("/login", true)).toBe("/app");
  });
  it("le altre combinazioni non reindirizzano", () => {
    expect(decideRedirect("/app", true)).toBeNull();
    expect(decideRedirect("/login", false)).toBeNull();
    expect(decideRedirect("/", false)).toBeNull();
    expect(decideRedirect("/", true)).toBeNull();
  });
  it("un percorso che inizia con /app ma non e' /app non e' protetto", () => {
    expect(decideRedirect("/applicazione", false)).toBeNull();
  });
});
