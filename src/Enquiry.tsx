import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { editions } from './catalog'
import type { EditionId } from './catalog'

export type EnquiryRequest = { edition?: EditionId }

type EnquiryFields = { name: string; email: string; edition: EditionId | ''; message: string }
type EnquiryStep = { view: 'edit' | 'review'; fields: EnquiryFields }

function formatDraft({ name, email, edition, message }: EnquiryFields) {
  const watch = editions.find(({ id }) => id === edition)?.name ?? 'General enquiry'
  const lines = ['Aura enquiry', '', `Name: ${name.trim()}`, `Email: ${email.trim()}`, `Watch: ${watch}`]
  if (message.trim()) lines.push('', message.trim())
  return lines.join('\n')
}

export function Enquiry({ request, onClose }: {
  request: EnquiryRequest | null
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const summary = useRef<HTMLHeadingElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const statusRevision = useRef(0)
  const [step, setStep] = useState<EnquiryStep | null>(null)
  const [status, setStatus] = useState('')
  const draft = step?.view === 'review' ? formatDraft(step.fields) : ''

  useEffect(() => {
    if (request && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [request])

  useEffect(() => {
    if (step?.view === 'review') summary.current?.focus()
    if (step?.view === 'edit') nameField.current?.focus()
  }, [step])

  const close = () => dialog.current?.close()

  function clearStatus() {
    statusRevision.current++
    setStatus('')
  }

  function reset() {
    setStep(null)
    clearStatus()
    onClose()
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const edition = editions.find(({ id }) => id === form.get('edition'))
    setStep({
      view: 'review',
      fields: {
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        edition: edition?.id ?? '',
        message: String(form.get('message') ?? ''),
      },
    })
    clearStatus()
  }

  async function copyDraft() {
    const revision = ++statusRevision.current
    let message = 'Draft copied.'
    try {
      await navigator.clipboard.writeText(draft)
    } catch {
      message = 'Select the draft text to copy it, or download a copy.'
    }
    if (revision === statusRevision.current) setStatus(message)
  }

  function downloadDraft() {
    statusRevision.current++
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
          {step?.view === 'review' ? (
            <>
              <h2 ref={summary} id="enquiry-title" tabIndex={-1}>Draft ready to share</h2>
              <p>Copy or download your enquiry to share it.</p>
              <textarea className="draft-text" aria-label="Your enquiry draft" readOnly value={draft} rows={7} />
              <div className="dialog-actions">
                <button className="button button-dark" type="button" onClick={copyDraft}>Copy draft</button>
                <button className="button button-border" type="button" onClick={downloadDraft}>Download</button>
                <button className="button button-border" type="button" onClick={() => {
                  setStep({ view: 'edit', fields: step.fields })
                  clearStatus()
                }}>Edit draft</button>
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
                  <input ref={nameField} name="name" autoComplete="name" required maxLength={100} pattern=".*\S.*"
                    defaultValue={step?.fields.name} autoFocus />
                </label>
                <label>
                  Email
                  <input name="email" type="email" autoComplete="email" required maxLength={254}
                    defaultValue={step?.fields.email} />
                </label>
                <label>
                  Watch
                  <select name="edition" defaultValue={step?.fields.edition ?? request.edition ?? ''}>
                    <option value="">General enquiry</option>
                    {editions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
                <label>
                  Message <span className="optional">(optional)</span>
                  <textarea name="message" maxLength={1500} rows={3} defaultValue={step?.fields.message} />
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
