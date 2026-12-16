import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@nous-research/ui/ui/components/button";
import { X } from "lucide-react";
import { useI18n } from "@/i18n";
import { cn, themedBody } from "@/lib/utils";

interface Props {
  afterEditor?: ReactNode;
  beforeEditor?: ReactNode;
  canSave: boolean;
  dirty: boolean;
  filename: "SOUL.md" | "MEMORY.md" | "USER.md";
  onClose: () => void;
  onSave: () => void;
  onChange: (value: string) => void;
  profile: string;
  readOnly?: boolean;
  saving: boolean;
  value: string | null;
}

// Dashboard keeps its own text editor. Match the desktop document layout and
// keys without making this separate browser bundle depend on the desktop app.
export function ProfileDocumentDialog({
  afterEditor, beforeEditor, canSave, dirty, filename, onClose, onSave, onChange,
  profile, readOnly = false, saving, value,
}: Props) {
  const { t } = useI18n();
  const modal = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const loaded = value !== null;

  useEffect(() => {
    const dialog = modal.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (loaded) field.current?.focus();
  }, [loaded]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <dialog
      ref={modal}
      aria-labelledby={titleId}
      className={cn(themedBody, "m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[90dvh] overflow-auto border border-border bg-card text-foreground shadow-2xl backdrop:bg-background/85")}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.nativeEvent.isComposing) return;
        if (event.key.toLowerCase() !== "s" && event.key !== "Enter") return;
        event.preventDefault();
        if (canSave && !saving && !event.repeat) onSave();
      }}
    >
      <div>
        <header className="relative border-b border-border px-5 py-4">
          <h2 id={titleId} className="pr-8 font-mondwest text-display text-base tracking-wider">
            {profile ? `${filename} · ${profile}` : filename}
          </h2>
          {!saving && (
            <Button ghost size="icon" onClick={onClose} aria-label={t.common.close}
              className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
              <X />
            </Button>
          )}
        </header>
        <div className="grid gap-3 p-5 text-sm">
          {beforeEditor}
          {value !== null && (
            <textarea ref={field} aria-label={filename} value={value} spellCheck={false}
              readOnly={readOnly || saving} onChange={(event) => onChange(event.target.value)}
              className="h-[min(20rem,50dvh)] min-h-36 w-full resize-y border border-border bg-background p-3 font-mono text-sm" />
          )}
          {afterEditor}
          <div className="flex justify-end gap-2">
            <Button size="sm" ghost disabled={saving} onClick={onClose}>{t.common.cancel}</Button>
            <Button size="sm" disabled={!canSave || saving} onClick={onSave}>
              {saving ? t.common.saving : t.common.save}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
