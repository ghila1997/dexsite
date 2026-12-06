import { describe, expect, it } from "vitest";
import { isLaborUnit } from "@/modules/prezzi/pricing";
import { laborItem } from "./labor";

describe("laborItem", () => {
  it("nasce nell'unita' del profilo, riconosciuta come manodopera, senza ore ne' prezzo", () => {
    for (const unit of ["hour", "day"] as const) {
      const row = laborItem("i1", unit);
      expect(isLaborUnit(row.unit, unit)).toBe(true);
      expect(row).toMatchObject({ inspection_id: "i1", zone: "items", title: "Manodopera", touched: false });
      expect(row).not.toHaveProperty("quantity");
      expect(row).not.toHaveProperty("unit_price");
    }
  });
});
