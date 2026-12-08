import { describe, expect, it } from "vitest";
import { betterFix, coordsOf, locationColumns, mapsUrl } from "./location";

describe("betterFix", () => {
  it("tiene la lettura piu' precisa", () => {
    const a = { lat: 45, lng: 9, accuracy: 40 };
    const b = { lat: 45.1, lng: 9.1, accuracy: 8 };
    expect(betterFix(null, a)).toBe(a);
    expect(betterFix(a, b)).toBe(b);
    expect(betterFix(b, a)).toBe(b);
  });
});

describe("mapsUrl", () => {
  it("con le coordinate: il punto esatto", () => {
    expect(mapsUrl({ address: "Via Roma 1", lat: 45.6812345678, lng: 9.7212345678 })).toBe(
      "https://www.google.com/maps/search/?api=1&query=45.681235,9.721235",
    );
  });
  it("senza coordinate: l'indirizzo, codificato", () => {
    expect(mapsUrl({ address: "Via Roma 1, Seriate" })).toBe("https://www.google.com/maps/search/?api=1&query=Via%20Roma%201%2C%20Seriate");
  });
  it("niente di niente: null", () => {
    expect(mapsUrl({ address: "  ", lat: null, lng: null })).toBeNull();
  });
});

describe("coordsOf / locationColumns", () => {
  it("dal database e verso il database", () => {
    expect(coordsOf({ lat: 45, lng: 9, location_accuracy: 12 })).toEqual({ lat: 45, lng: 9, accuracy: 12 });
    expect(coordsOf({ lat: null, lng: null, location_accuracy: null })).toBeNull();
    expect(locationColumns(null)).toEqual({ lat: null, lng: null, location_accuracy: null });
    expect(locationColumns({ lat: 45, lng: 9, accuracy: 0 })).toEqual({ lat: 45, lng: 9, location_accuracy: 0 });
  });
});
