import { redirect } from "next/navigation";

// Le impostazioni ora vivono in "Tu".
export default function SettingsPage() {
  redirect("/app/tu");
}
