"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { deleteVoiceNote, summarizeVoiceNote, voiceNoteLines } from "./remove";

/** Cestino accanto a un vocale: toglie audio, trascrizione e le voci nate da lui non corrette a mano. */
export function VoiceNoteDelete({ noteId, label }: { noteId: string; label: string }) {
  const refreshData = useRefreshData();
  return (
    <ConfirmButton
      title={label}
      className="cb small-cb"
      confirm={{
        question: "Eliminare questo vocale?",
        load: async () => voiceNoteLines(await summarizeVoiceNote(createClient(), noteId)),
        button: "Elimina",
        footnote: "Non si può annullare.",
        run: async () => {
          await deleteVoiceNote(createClient(), noteId);
          refreshData();
        },
      }}
    >
      <Icon name="trash" size={18} label={`Elimina ${label.toLowerCase()}`} />
    </ConfirmButton>
  );
}
