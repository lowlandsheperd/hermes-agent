import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { getMemoryDocument, saveMemoryDocument, setApiRequestConnection, setApiRequestProfile } from '@/hermes'

import { MemoryDocumentEditor } from './memory-document-editor'

vi.mock('@/hermes', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hermes')>()),
  getMemoryDocument: vi.fn(),
  saveMemoryDocument: vi.fn()
}))

afterEach(() => {
  cleanup()
  setApiRequestConnection(null)
  setApiRequestProfile(null)
  vi.clearAllMocks()
})

it('pins the machine and profile, preserves a stale draft, and requires review before retrying', async () => {
  setApiRequestConnection('office')
  setApiRequestProfile('beta')
  const doc = { content: 'before', enabled: true, limit: 15, revision: 'old' }
  vi.mocked(getMemoryDocument)
    .mockResolvedValueOnce(doc)
    .mockResolvedValueOnce({
      ...doc,
      content: 'agent entry',
      revision: 'new'
    })
  vi.mocked(saveMemoryDocument).mockRejectedValueOnce(new Error('409: stale')).mockResolvedValueOnce({ ok: true })
  const onClose = vi.fn()
  render(<MemoryDocumentEditor onClose={onClose} target="user" />)
  const area = await screen.findByRole('textbox', { name: 'USER.md' })
  const owner = { connectionId: 'office', profile: 'beta' }
  expect(getMemoryDocument).toHaveBeenCalledWith(owner, 'user')
  fireEvent.change(area, { target: { value: '中文🧭' } })
  expect(screen.getByText(/3 \/ 15/)).toBeTruthy()
  act(() => setApiRequestProfile('gamma'))
  expect(screen.queryByRole('textbox')).toBeNull()
  act(() => setApiRequestProfile('beta'))
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
  fireEvent.click(save)
  await screen.findByText('agent entry')
  expect(screen.getByDisplayValue('中文🧭')).toBeTruthy()
  expect(save.disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'agent entry+me' } })
  fireEvent.click(screen.getByRole('button', { name: 'Reviewed latest version' }))
  fireEvent.click(save)
  await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
  expect(saveMemoryDocument).toHaveBeenLastCalledWith(owner, 'user', 'new', 'agent entry+me')
})
