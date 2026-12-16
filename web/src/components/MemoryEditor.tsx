import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Button } from "@nous-research/ui/ui/components/button";
import { useI18n } from "@/i18n";
import { en } from "@/i18n/en";
import { api, getManagementProfile, type MemoryDocument, type MemoryTarget } from "@/lib/api";
import { ApiError } from "@/lib/api-error";

const filenames = { memory: "MEMORY.md", user: "USER.md" };
const targets = ["memory", "user"] as const;

// Match MemoryStore's entry boundaries and Unicode code-point budget, not UTF-16 length.
function measure(draft: string) {
  const text = draft.split("\n§\n").map((s) => s.trim()).filter(Boolean).join("\n§\n");
  const chars = Array.from(text).length;
  // Rough estimate only, as in estimate_tokens_rough. The server enforces characters.
  const rest = text.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu, "");
  const tokens = chars - Array.from(rest).length + Math.ceil(new TextEncoder().encode(rest).length / 4);
  return { chars, tokens };
}

type Props = {
  onSaved: () => void;
  onReset: (target: MemoryTarget | "all") => void;
};

export function MemoryEditor({ onSaved, onReset }: Props) {
  const { t } = useI18n();
  const copy = t.systemMemory.editor ?? en.systemMemory.editor!;
  const [target, setTarget] = useState<MemoryTarget | null>(null);
  const [saved, setSaved] = useState(false);

  if (target) {
    return <DocumentForm target={target} onClose={(didSave) => {
      setTarget(null);
      setSaved(didSave);
      if (didSave) onSaved();
    }} />;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {targets.map((key) => (
          <Button key={key} size="sm" onClick={() => setTarget(key)}>
            {copy.edit} {filenames[key]}
          </Button>
        ))}
        <Link to="/profiles" className="text-xs underline">SOUL.md → {t.app.nav.profiles}</Link>
        <div className="ml-auto flex flex-wrap gap-1">
          {([...targets, "all"] as const).map((key) => (
            <Button key={key} size="sm" ghost className="text-destructive" onClick={() => {
              setSaved(false);
              onReset(key);
            }}>
              {key === "all" ? copy.resetAll : `${copy.reset} ${filenames[key]}`}
            </Button>
          ))}
        </div>
      </div>
      {saved && <p role="status" className="text-xs text-muted-foreground">{copy.saved}</p>}
    </div>
  );
}

function DocumentForm({ target, onClose }: { target: MemoryTarget; onClose: (saved: boolean) => void }) {
  const { t } = useI18n();
  const copy = t.systemMemory.editor ?? en.systemMemory.editor!;
  // The router remounts on profile change. Pin requests as well, including conflict reads.
  const [profile] = useState(getManagementProfile);
  const [base, setBase] = useState<MemoryDocument | null>(null);
  const [latest, setLatest] = useState<MemoryDocument | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    api.getMemoryDocument(target, profile).then((doc) => {
      if (ignore) return;
      setBase(doc);
      setDraft(doc.content);
    }).catch((e: Error) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [profile, target]);

  const { chars, tokens } = measure(draft);
  const dirty = base !== null && draft !== base.content;
  const over = base !== null && chars > base.limit;

  async function save() {
    if (!base || busy || latest) return;
    setBusy(true);
    setError("");
    try {
      await api.saveMemoryDocument(target, profile, base.revision, draft);
      onClose(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        try {
          setLatest(await api.getMemoryDocument(target, profile));
        } catch (refreshError) {
          setError(String(refreshError));
        }
      } else {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="font-mono">{filenames[target]}</strong>
        <span className="text-xs text-muted-foreground">{profile}</span>
        {base && <span className={`ml-auto text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
          {chars} / {base.limit} {copy.chars} · ≈ {tokens} tokens
        </span>}
      </div>
      {base ? (
        <>
          <textarea aria-label={filenames[target]} value={draft} spellCheck={false}
            readOnly={!base.enabled || busy} onChange={(e) => setDraft(e.target.value)}
            className="min-h-48 w-full resize-y border border-border bg-background p-3 font-mono text-sm" />
          <p className="text-xs text-muted-foreground">
            {!base.enabled ? t.common.disabled : dirty && !chars ? copy.clear : copy.hint}
          </p>
        </>
      ) : !error && <p role="status">{t.common.loading}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {latest && (
        <div className="flex flex-col items-start gap-2 border border-border p-3">
          <p role="alert">{copy.conflict}</p>
          <strong>{copy.latest}</strong>
          <pre className="max-h-48 w-full overflow-auto whitespace-pre-wrap break-words">{latest.content}</pre>
          <Button size="sm" ghost onClick={() => { setBase(latest); setLatest(null); }}>
            {copy.reviewed}
          </Button>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" ghost disabled={busy} onClick={() => {
          if (!dirty || window.confirm(copy.discard)) onClose(false);
        }}>{t.common.cancel}</Button>
        <Button size="sm" disabled={!dirty || !base?.enabled || !chars || over || busy || !!latest}
          onClick={() => void save()}>{busy ? t.common.saving : t.common.save}</Button>
      </div>
    </div>
  );
}
