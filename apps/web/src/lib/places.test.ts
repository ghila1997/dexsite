import { describe, expect, it } from "vitest";
import { parseAutocomplete, parseDetails } from "./places";

describe("parseAutocomplete", () => {
  it("testo principale e secondario, senza 'Italia'", () => {
    const raw = {
      suggestions: [
        {
          placePrediction: {
            placeId: "p1",
            text: { text: "Via Roma, 1, Seriate, BG, Italia" },
            structuredFormat: { mainText: { text: "Via Roma, 1" }, secondaryText: { text: "Seriate, BG, Italia" } },
          },
        },
        { queryPrediction: { text: { text: "via roma" } } },
      ],
    };
    expect(parseAutocomplete(raw)).toEqual([{ placeId: "p1", main: "Via Roma, 1", secondary: "Seriate, BG" }]);
  });
  it("senza formato strutturato usa il testo intero; risposta vuota o rotta: nessun suggerimento", () => {
    expect(parseAutocomplete({ suggestions: [{ placePrediction: { placeId: "p", text: { text: "Seriate" } } }] })).toEqual([
      { placeId: "p", main: "Seriate", secondary: "" },
    ]);
    expect(parseAutocomplete({})).toEqual([]);
    expect(parseAutocomplete(null)).toEqual([]);
  });
});

describe("parseDetails", () => {
  const base = {
    formattedAddress: "Via Roma, 1, 24068 Seriate BG, Italia",
    location: { latitude: 45.6812, longitude: 9.7213 },
    addressComponents: [
      { longText: "1", types: ["street_number"] },
      { longText: "Via Roma", types: ["route"] },
      { longText: "Seriate", types: ["locality", "political"] },
    ],
  };
  it("indirizzo corto e punto esatto", () => {
    expect(parseDetails(base)).toEqual({ address: "Via Roma 1, Seriate", lat: 45.6812, lng: 9.7213, precise: true });
  });
  it("senza civico: non preciso", () => {
    expect(parseDetails({ ...base, addressComponents: base.addressComponents.slice(1) })?.precise).toBe(false);
  });
  it("senza posizione: null", () => {
    expect(parseDetails({ formattedAddress: "x" })).toBeNull();
  });
});
