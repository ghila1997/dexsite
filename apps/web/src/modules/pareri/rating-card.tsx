"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { requestStoreReview } from "./native";
import { openFeedback } from "./open";
import { RATING_PROMPT, type RatingAnswer } from "./rating";
import { deviceInfo } from "./trail-store";

/**
 * "Ti trovi bene con Dexsite?" in Home, una volta sola. Ogni tocco si salva (pollice su, giu' o "Non ora"),
 * anche se poi non si lascia la recensione: e' la misura di quanti sono contenti.
 * Su: nell'app degli store apre il voto ufficiale. Giu': apre il modulo per dire cosa non va.
 */
export function RatingCard() {
  const [state, setState] = useState<"ask" | "thanks" | "gone">("ask");
  if (state === "gone") return null;

  async function answer(rating: RatingAnswer) {
    setState(rating === 1 ? "thanks" : "gone");
    await createClient()
      .from("feedback")
      .insert({ kind: "rating", rating, prompt: RATING_PROMPT, context: { device: deviceInfo(), from: "rating" } })
      .then(
        () => {},
        () => {},
      );
    if (rating === 1) {
      await requestStoreReview();
      window.setTimeout(() => setState("gone"), 2500);
    }
    if (rating === -1) openFeedback({ kind: "problem", from: "rating", title: "Cosa possiamo migliorare?" });
  }

  if (state === "thanks") {
    return (
      <section className="tile rating-card" role="status">
        <p className="rating-q">Grazie, ci fa piacere.</p>
      </section>
    );
  }

  return (
    <section className="tile rating-card" aria-labelledby="rating-q">
      <p id="rating-q" className="rating-q">
        Ti trovi bene con Dexsite?
      </p>
      <div className="rating-actions">
        <button type="button" className="rating-btn" onClick={() => void answer(1)} aria-label="Sì, mi trovo bene">
          <Icon name="thumbUp" size={22} />
        </button>
        <button type="button" className="rating-btn" onClick={() => void answer(-1)} aria-label="No, qualcosa non va">
          <Icon name="thumbDown" size={22} />
        </button>
        <button type="button" className="rating-later" onClick={() => void answer(null)}>
          Non ora
        </button>
      </div>
    </section>
  );
}
