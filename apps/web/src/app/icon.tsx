import { ImageResponse } from "next/og";
import { BrandIconImage } from "@/modules/aspetto/brand";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Icona dell'app (schermata Home, manifest): il marchio Dexsite. */
export default function Icon() {
  return new ImageResponse(<BrandIconImage px={size.width} />, size);
}
