import { redirect } from "next/navigation";

/** La vecchia pagina Prezzi e' divisa in Tariffe e ricarichi e Documento PDF: i link salvati portano alle tariffe. */
export default function PricesPage() {
  redirect("/app/tu/tariffe");
}
