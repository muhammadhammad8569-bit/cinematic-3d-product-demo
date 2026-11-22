import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { editions } from './catalog'
import type { EditionId } from './catalog'

export type EnquiryRequest = { edition?: EditionId }

export function Enquiry({ request, onClose }: {
  request: EnquiryRequest | null
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const summary = useRef<HTMLHeadingElement>(null)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (request && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [request])

  useEffect(() => {
    if (draft) summary.current?.focus()
  }, [draft])

  const close = () => dialog.current?.close()

  function reset() {
    setDraft('')
    setStatus('')
    onClose()
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const message = String(form.get('message') ?? '').trim()
    const edition = editions.find(({ id }) => id === form.get('edition'))

    const fields = [`Name: ${name}`, `Email: ${email}`, `Watch: ${edition?.name ?? 'General enquiry'}`]
    if (message) fields.push('', message)
    setDraft(['Aura enquiry', '', ...fields].join('\n'))
    setStatus('')
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft)
      setStatus('Draft copied.')
    } catch {
      setStatus('Select the draft text to copy it, or download a copy.')
    }
  }

  function downloadDraft() {
    const blob = new Blob([draft + '\n'], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'aura-enquiry.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Draft downloaded.')
  }

  return (
    <dialog ref={dialog} className="enquiry-dialog" aria-labelledby={request ? 'enquiry-title' : undefined} onClose={reset}>
      {request && (
        <div className="enquiry-inner">
          <button type="button" className="close-button" onClick={close} aria-label="Close enquiry">
            <span aria-hidden="true" />
          </button>
          {draft ? (
            <>
              <h2 ref={summary} id="enquiry-title" tabIndex={-1}>Draft ready to share</h2>
              <p>Copy or download your enquiry to share it.</p>
              <textarea className="draft-text" aria-label="Your enquiry draft" readOnly value={draft} rows={7} />
              <div className="dialog-actions">
                <button className="button button-dark" type="button" onClick={copyDraft}>Copy draft</button>
                <button className="button button-border" type="button" onClick={downloadDraft}>Download</button>
              </div>
              <p className="form-status" role="status">{status}</p>
            </>
          ) : (
            <>
              <h2 id="enquiry-title">Enquire with Aura</h2>
              <p>Prepare a draft enquiry about a watch or the collection.</p>
              <form className="enquiry-form" onSubmit={prepare}>
                <label>
                  Name
                  <input name="name" autoComplete="name" required maxLength={100} pattern=".*\S.*" autoFocus />
                </label>
                <label>
                  Email
                  <input name="email" type="email" autoComplete="email" required maxLength={254} />
                </label>
                <label>
                  Watch
                  <select name="edition" defaultValue={request.edition ?? ''}>
                    <option value="">General enquiry</option>
                    {editions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <label>
                  Message <span className="optional">(optional)</span>
                  <textarea name="message" maxLength={1500} rows={3} />
                </label>
                <button className="button button-dark" type="submit">Prepare enquiry</button>
              </form>
            </>
          )}
        </div>
      )}
    </dialog>
  )
}
