import { useMemo, useState } from "react";
import { Check, Clock3, Sparkles } from "lucide-react";
import type { DiarioItem } from "@/lib/diario-world";
import { getDateSceneOptions, readDateSceneMoments } from "@/lib/date-scene";
import { recordDateSceneMoment } from "@/lib/date-flow";
import "./date-scene-experience.css";

type Props = {
  userId: string;
  date: DiarioItem;
  readOnly?: boolean;
  onDateUpdated: (date: DiarioItem) => void;
};

export function DateSceneExperience({ userId, date, readOnly = false, onDateUpdated }: Props) {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const worldPlaceId = typeof date.data?.world_place_id === "string" ? date.data.world_place_id : null;
  const options = useMemo(() => getDateSceneOptions(worldPlaceId), [worldPlaceId]);
  const moments = readDateSceneMoments(date.data?.scene_moments);
  const selectedOption = options.find((option) => option.id === selectedOptionId) ?? null;

  async function makeMoment() {
    if (!selectedOption || saving || readOnly) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await recordDateSceneMoment({
        userId,
        dateId: date.id,
        optionId: selectedOption.id,
        title: selectedOption.title,
        note,
      });
      onDateUpdated(updated);
      setSelectedOptionId(null);
      setNote("");
    } catch (saveError) {
      console.error("Could not save Date scene moment:", saveError);
      setError("This moment couldn't be saved. Your Date is still here — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="date-scene-experience" aria-label="Date activities">
      <div className="date-scene-heading">
        <span className="date-scene-eyebrow"><Sparkles size={13} /> A MOMENT TOGETHER</span>
        <h3>{readOnly ? "The moments you kept" : "What shall we do together?"}</h3>
        <p>{readOnly ? "The little moments that became part of this Date." : "Choose a small moment. It will be saved to this Date, not just shown on screen."}</p>
      </div>

      {moments.length > 0 && (
        <div className="date-scene-memory-list">
          {moments.map((moment) => (
            <article className="date-scene-memory" key={moment.id}>
              <span className="date-scene-memory-icon"><Check size={14} /></span>
              <div>
                <strong>{moment.title}</strong>
                {moment.note && <p>{moment.note}</p>}
                <small><Clock3 size={11} /> {new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(moment.happenedAt))}</small>
              </div>
            </article>
          ))}
        </div>
      )}

      {!readOnly && (
        <>
          <div className="date-scene-options">
            {options.map((option) => (
              <button
                type="button"
                key={option.id}
                className={selectedOptionId === option.id ? "date-scene-option selected" : "date-scene-option"}
                aria-pressed={selectedOptionId === option.id}
                onClick={() => { setSelectedOptionId(option.id); setError(null); }}
                disabled={saving}
              >
                <strong>{option.title}</strong>
                <span>{option.description}</span>
              </button>
            ))}
          </div>

          {selectedOption && (
            <div className="date-scene-selected">
              <p>{selectedOption.beat}</p>
              <label htmlFor="date-scene-note">Add a detail (optional)</label>
              <textarea id="date-scene-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="A tiny detail you want to remember…" />
              <button type="button" className="date-scene-save" disabled={saving} onClick={() => void makeMoment()}>
                {saving ? "Keeping this moment…" : "Keep this moment"}
              </button>
            </div>
          )}
          {error && <p className="date-scene-error" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
