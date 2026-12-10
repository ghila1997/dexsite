import { ImageResponse } from "next/og";
import { BrandIconImage } from "@/modules/aspetto/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Icona per iPhone ("Aggiungi alla schermata Home"): il marchio Dexsite. */
export default function AppleIcon() {
  return new ImageResponse(<BrandIconImage px={size.width} />, size);
}
