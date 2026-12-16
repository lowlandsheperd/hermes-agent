import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useI18n } from '@/i18n'

import { CodeEditor } from './code-editor'

interface ProfileDocumentDialogProps {
  afterEditor?: ReactNode
  beforeEditor?: ReactNode
  canSave: boolean
  filename: 'MEMORY.md' | 'SOUL.md' | 'USER.md'
  initialValue: null | string
  onChange: (value: string) => void
  onClose: () => void
  onSave: () => void
  profileLabel?: string
  readOnly?: boolean
  saving: boolean
}

// All three profile documents use the same chrome and editor. The caller owns
// its storage, revision policy and when a close may discard an unsaved draft.
export function ProfileDocumentDialog({
  afterEditor,
  beforeEditor,
  canSave,
  filename,
  initialValue,
  onChange,
  onClose,
  onSave,
  profileLabel,
  readOnly = false,
  saving
}: ProfileDocumentDialogProps) {
  const { t } = useI18n()

  const requestSave = () => {
    if (canSave && !saving) onSave()
  }

  return (
    <Dialog onOpenChange={open => !open && onClose()} open>
      <DialogContent aria-describedby={undefined} className="max-w-2xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{profileLabel ? `${filename} · ${profileLabel}` : filename}</DialogTitle>
        </DialogHeader>
        {beforeEditor}
        {initialValue !== null && (
          <div className="h-[min(20rem,50dvh)]">
            <CodeEditor
              ariaLabel={filename}
              disabled={readOnly || saving}
              filePath={filename}
              framed
              initialValue={initialValue}
              onChange={onChange}
              onSave={requestSave}
            />
          </div>
        )}
        {afterEditor}
        <DialogFooter>
          <Button disabled={saving} onClick={onClose} type="button" variant="ghost">
            {t.common.cancel}
          </Button>
          <Button disabled={!canSave || saving} onClick={requestSave} type="button">
            {saving ? t.common.saving : t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
