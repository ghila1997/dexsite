import { describe, expect, it } from "vitest";
import { parseGoogleReverse } from "./geocode";

const comp = (long_name: string, ...types: string[]) => ({ long_name, short_name: long_name, types });

const rooftop = {
  formatted_address: "Via Roma, 1, 24068 Seriate BG, Italia",
  address_components: [
    comp("1", "street_number"),
    comp("Via Roma", "route"),
    comp("Seriate", "locality", "political"),
    comp("Provincia di Bergamo", "administrative_area_level_2"),
    comp("Italia", "country"),
    comp("24068", "postal_code"),
  ],
  geometry: { location_type: "ROOFTOP" },
  types: ["street_address"],
};

describe("parseGoogleReverse", () => {
  it("via, civico e comune; senza CAP, provincia e Italia", () => {
    expect(parseGoogleReverse({ status: "OK", results: [rooftop] })).toEqual({ address: "Via Roma 1, Seriate", precise: true });
  });
  it("civico interpolato lungo la via: non preciso", () => {
    const r = { ...rooftop, geometry: { location_type: "RANGE_INTERPOLATED" } };
    expect(parseGoogleReverse({ status: "OK", results: [r] })?.precise).toBe(false);
  });
  it("senza civico: solo via e comune, non preciso", () => {
    const r = { ...rooftop, address_components: rooftop.address_components.filter((c) => !c.types.includes("street_number")) };
    expect(parseGoogleReverse({ status: "OK", results: [r] })).toEqual({ address: "Via Roma, Seriate", precise: false });
  });
  it("comune senza 'locality' (frazioni): il comune amministrativo", () => {
    const r = {
      ...rooftop,
      address_components: [comp("3", "street_number"), comp("Via dei Campi", "route"), comp("Albano Sant'Alessandro", "administrative_area_level_3")],
    };
    expect(parseGoogleReverse({ status: "OK", results: [r] })?.address).toBe("Via dei Campi 3, Albano Sant'Alessandro");
  });
  it("preferisce il primo risultato con una via", () => {
    const area = { formatted_address: "24068 Seriate BG, Italia", address_components: [comp("Seriate", "locality")], geometry: { location_type: "APPROXIMATE" }, types: ["locality"] };
    expect(parseGoogleReverse({ status: "OK", results: [area, rooftop] })?.address).toBe("Via Roma 1, Seriate");
  });
  it("niente via: l'indirizzo di Google senza 'Italia'", () => {
    const area = { formatted_address: "24068 Seriate BG, Italia", address_components: [comp("Seriate", "locality")], geometry: { location_type: "APPROXIMATE" }, types: ["locality"] };
    expect(parseGoogleReverse({ status: "OK", results: [area] })).toEqual({ address: "24068 Seriate BG", precise: false });
  });
  it("nessun risultato o risposta rotta: null", () => {
    expect(parseGoogleReverse({ status: "ZERO_RESULTS", results: [] })).toBeNull();
    expect(parseGoogleReverse({ status: "REQUEST_DENIED" })).toBeNull();
    expect(parseGoogleReverse("x")).toBeNull();
  });
});
