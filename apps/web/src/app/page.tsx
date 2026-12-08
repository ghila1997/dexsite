import { redirect } from "next/navigation";

/** La pagina iniziale porta ad Accedi (o nell'app, se sei gia' dentro: ci pensa il proxy). */
export default function Home() {
  redirect("/login");
}
