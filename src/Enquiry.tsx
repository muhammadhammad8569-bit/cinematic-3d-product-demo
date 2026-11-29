import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { editions } from './commerce'
import type { EditionId } from './commerce'
import { api, formValues, requestMessage } from './service'
import { track } from './analytics'

export type EnquiryKind = 'enquiry' | 'viewing' | 'availability'
export type EnquiryRequest = { edition?: EditionId; kind?: EnquiryKind }

const labels = {
  enquiry: { title: 'Enquire with Aura', intro: 'Tell us about the finish or design detail you’d like to discuss.', submit: 'Send enquiry' },
  viewing: { title: 'Request a private viewing', intro: 'Share a preferred time and the watch you’d like to see.', submit: 'Request viewing' },
  availability: { title: 'Availability alerts', intro: 'Register your interest in this finish.', submit: 'Register interest' },
}

export function Enquiry({ request, onClose }: { request: EnquiryRequest | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (request && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [request])

  return (
    <dialog ref={dialog} className="enquiry-dialog" aria-labelledby={request ? 'enquiry-title' : undefined} onClose={onClose}>
      {request && (
        <div className="enquiry-inner">
          <button type="button" className="close-button" aria-label="Close enquiry" onClick={() => dialog.current?.close()}>
            <span aria-hidden="true" />
          </button>
          <RequestForm request={request} close={() => dialog.current?.close()} />
        </div>
      )}
    </dialog>
  )
}

function RequestForm({ request, close }: { request: EnquiryRequest; close: () => void }) {
  const kind = request.kind ?? 'enquiry'
  const copy = labels[kind]
  const summary = useRef<HTMLHeadingElement>(null)
  const [result, setResult] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const attempt = useRef({ fingerprint: '', key: '' })
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  useEffect(() => { if (result) summary.current?.focus() }, [result])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values = { ...formValues(event.currentTarget), timezone }
    const fingerprint = JSON.stringify(values)
    if (attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const { reference } = await api<{ reference: string }>(`/api/${kind}`, { ...values, requestKey: attempt.current.key })
      track('generate_lead', { form_type: kind })
      setResult(reference)
    } catch (error) {
      setError(requestMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (result) return (
    <>
      <h2 ref={summary} id="enquiry-title" tabIndex={-1}>Request received</h2>
      <p>{kind === 'viewing' ? 'Your preferred time has been recorded. The viewing is pending confirmation.' : 'Your details have been recorded.'}</p>
      <p className="request-reference">Reference {result.slice(0, 8).toUpperCase()}</p>
      <button className="button button-dark" type="button" onClick={close}>Done</button>
    </>
  )

  return (
    <>
      <h2 id="enquiry-title">{copy.title}</h2>
      <p>{copy.intro}</p>
      <form className="enquiry-form" onSubmit={submit} aria-busy={busy}>
        <label>Name<input name="name" autoComplete="name" required maxLength={100} autoFocus /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Watch<select name="edition" defaultValue={request.edition ?? ''} required={kind === 'availability'}>
          {kind === 'availability' ? <option value="">Select a watch</option> : <option value="">General enquiry</option>}
          {editions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {kind === 'viewing' && (
          <>
            <div className="form-columns">
              <label>Preferred date<input name="date" type="date" min={today} required /></label>
              <label>Preferred time<input name="time" type="time" required /></label>
            </div>
            <p className="form-detail">Times are shown in {timezone.replaceAll('_', ' ')}.</p>
          </>
        )}
        {kind !== 'availability' && <label>Message <span className="optional">(optional)</span><textarea name="message" maxLength={1500} rows={3} /></label>}
        <label className="honey-field" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        <p className="form-detail">We use these details to process your request. <a href="/privacy/">Privacy policy</a></p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Sending…' : copy.submit}</button>
      </form>
    </>
  )
}
