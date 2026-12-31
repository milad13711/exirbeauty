"use client";
import { useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import { crm } from "@/lib/crmApi";
import { errorText } from "@/lib/api";
import { setLiveBrand } from "@/lib/liveBrand";
import { THEMES, themeByColor } from "@/lib/themes";
import { ErrorNote } from "./ui";

/** One tap applies the palette at once and saves it for the whole salon. */
export function ThemePicker({ saved, canEdit, onSaved }: { saved: string | null; canEdit: boolean; onSaved: () => void }) {
  const [current, setCurrent] = useState(saved);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const active = current ? themeByColor(current)?.id : THEMES[0].id;

  async function pick(color: string) {
    const before = current;
    setErr(""); setBusy(true); setCurrent(color); setLiveBrand(color);
    try { await crm.patchTenant({ brandColor: color }); onSaved(); } catch (e) { setCurrent(before); setLiveBrand(before); setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <div>
      <div role="radiogroup" aria-label="ترکیب رنگ" className="form-grid">
        {THEMES.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={active === t.id} disabled={!canEdit || busy} onClick={() => void pick(t.color)}
            className={clsx("press cursor-pointer rounded-card border-2 bg-surface p-3 text-right disabled:cursor-default", active === t.id ? "border-rose" : "border-line")}>
            <span aria-hidden className="block h-14 rounded-2xl border border-line" style={{ background: `linear-gradient(120deg, ${t.a}, ${t.c} 50%, ${t.b})` }} />
            <span className="mt-2 flex items-center justify-between gap-2">
              <span><b className="block text-[13.5px]">{t.name}</b><span className="text-xs text-ink3">{t.hint}</span></span>
              {active === t.id && <span className="grid size-6 shrink-0 place-items-center rounded-full bg-rose text-white"><Check size={14} /></span>}
            </span>
          </button>
        ))}
      </div>
      {err && <div className="mt-3"><ErrorNote message={err} /></div>}
    </div>
  );
}
