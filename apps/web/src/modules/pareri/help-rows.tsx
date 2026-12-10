"use client";

import { Icon, type IconName } from "@/modules/aspetto/icons";
import type { FeedbackKind } from "./feedback";
import { openFeedback } from "./open";

/** Impostazioni › gruppo "Aiuto": segnalare un problema o proporre un'idea. */
export function HelpRows() {
  return (
    <ul className="tile group rows">
      <Row kind="problem" icon="alert" title="Segnala un problema" sub="Qualcosa non va o non torna" />
      <Row kind="idea" icon="bulb" title="Proponi un'idea" sub="Cosa ti servirebbe nell'app" />
    </ul>
  );
}

function Row({ kind, icon, title, sub }: { kind: FeedbackKind; icon: IconName; title: string; sub: string }) {
  return (
    <li>
      <button type="button" className="row-open" onClick={() => openFeedback({ kind, from: "settings" })}>
        <span className="set-ico" aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <span className="row-text">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <Icon name="next" />
      </button>
    </li>
  );
}
