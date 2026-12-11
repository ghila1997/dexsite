import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { statusText } from "./access";
import { loadAccess } from "./server";

/**
 * La riga Abbonamento di Impostazioni: lo stato dipende da un'impostazione che esiste solo sul server
 * (`BILLING_ENABLED`), quindi la costruisce il server e arriva un attimo dopo il resto. Niente se e' gratuito.
 */
export async function SubscriptionRow() {
  const access = await loadAccess(await createClient());
  if (access.kind === "free") return null;
  return (
    <Link href="/app/tu/abbonamento" className="tile set-sub">
      <span className="row-text">
        <span className="group-title">Abbonamento</span>
        <span className={access.active ? "set-sub-line" : "set-sub-line off"}>
          <span className="dot" aria-hidden="true" />
          {statusText(access)}
        </span>
      </span>
      <Icon name="next" />
    </Link>
  );
}
