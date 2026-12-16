import { useStore } from '@nanostores/react'
import { useEffect, useState } from 'react'

import { $apiRequestScope } from '@/api/client'
import { Button } from '@/components/ui/button'
import {
  getMemoryDocument,
  type MemoryDocument,
  type MemoryTarget,
  resolveOwnerNow,
  saveMemoryDocument
} from '@/hermes'
import { useI18n } from '@/i18n'
import { confirm } from '@/store/confirm'
import { refreshMemoryStatus } from '@/store/memory-status'

export function MemoryDocumentEditor({ onClose, target }: { onClose: (saved: boolean) => void; target: MemoryTarget }) {
  const { t } = useI18n()
  const m = t.settings.memoryLayers
  const [owner] = useState(() => resolveOwnerNow())
  const scope = useStore($apiRequestScope)
  const moved = scope.connectionId !== owner.connectionId || scope.profile !== owner.profile
  const [base, setBase] = useState<MemoryDocument | null>(null)
  const [latest, setLatest] = useState<MemoryDocument | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = target === 'memory' ? 'MEMORY.md' : 'USER.md'

  useEffect(() => {
    let cancelled = false
    void getMemoryDocument(owner, target)
      .then(doc => {
        if (!cancelled) {
          setBase(doc)
          setDraft(doc.content)
        }
      })
      .catch(err => {
        if (!cancelled) setError(String(err))
      })
    return () => {
      cancelled = true
    }
  }, [owner, target])

  const dirty = !!base && draft !== base.content
  const content = draft
    .split('\n§\n')
    .map(s => s.trim())
    .filter(Boolean)
    .join('\n§\n')
  const chars = Array.from(content).length
  const rest = content.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu, '')
  const tokens = chars - Array.from(rest).length + Math.ceil(new TextEncoder().encode(rest).length / 4)

  async function save() {
    if (!base || busy || moved || latest) return
    setBusy(true)
    setError('')
    try {
      await saveMemoryDocument(owner, target, base.revision, draft)
      refreshMemoryStatus()
      onClose(true)
    } catch (err) {
      // Browser and Electron do not transport errors identically. Compare revisions
      // rather than assuming an HTTP status survives the IPC boundary.
      const current = await getMemoryDocument(owner, target).catch(() => null)
      if (current && current.revision !== base.revision) {
        setLatest(current)
      } else {
        setError(t.preview.saveFailed(String(err)))
      }
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!dirty || (await confirm({ destructive: true, title: m.editorDiscard }))) onClose(false)
  }

  return (
    <div className="flex flex-col gap-2 py-2 text-sm">
      {moved ? (
        <p role="alert">{t.preview.saveScopeChanged}</p>
      ) : (
        <>
          <span>
            {label} · {owner.profile} {base && ` · ${chars} / ${base.limit} ${m.editorChars} · ≈ ${tokens} tokens`}
          </span>
          {base ? (
            <>
              <textarea
                aria-label={label}
                className="min-h-44 w-full resize-y rounded-lg border border-(--ui-border) bg-transparent p-3 font-mono text-sm"
                onChange={e => setDraft(e.target.value)}
                readOnly={busy || !base.enabled}
                spellCheck={false}
                value={draft}
              />
              <p className="text-xs text-(--ui-text-tertiary)">{base.enabled ? m.editorHint : m.off}</p>
            </>
          ) : (
            !error && <p>{t.common.loading}</p>
          )}
          {error && (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          )}
          {latest && (
            <>
              <p role="alert">
                {t.preview.diskChangedTitle}. {m.editorConflict}
              </p>
              <pre className="max-h-44 overflow-auto whitespace-pre-wrap">{latest.content}</pre>
              <Button
                onClick={() => {
                  setBase(latest)
                  setLatest(null)
                }}
                size="xs"
                variant="text"
              >
                {m.editorReviewed}
              </Button>
            </>
          )}
        </>
      )}
      <div className="flex justify-end gap-2">
        <Button disabled={busy} onClick={() => void cancel()} size="xs" variant="text">
          {t.common.cancel}
        </Button>
        <Button
          disabled={moved || busy || !!latest || !dirty || !base?.enabled || !chars || chars > base.limit}
          onClick={() => void save()}
          size="xs"
          variant="textStrong"
        >
          {busy ? t.common.saving : t.common.save}
        </Button>
      </div>
    </div>
  )
}
