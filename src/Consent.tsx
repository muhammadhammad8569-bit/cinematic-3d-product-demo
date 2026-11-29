import { useEffect, useState } from 'react'
import { savedPreferences, setPreferences } from './analytics'

export function Consent() {
  const [visible, setVisible] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)
  useEffect(() => {
    const saved = savedPreferences()
    if (saved) {
      setPreferences(saved, false)
      setAnalytics(saved.analytics)
      setMarketing(saved.marketing)
    } else setVisible(true)
    const open = () => setVisible(true)
    window.addEventListener('aura:privacy', open)
    return () => window.removeEventListener('aura:privacy', open)
  }, [])

  function save(value: { analytics: boolean; marketing: boolean }) {
    setAnalytics(value.analytics)
    setMarketing(value.marketing)
    setPreferences(value)
    setVisible(false)
  }

  if (!visible) return null
  return (
    <aside className="consent" aria-labelledby="consent-title">
      <h2 id="consent-title">Privacy preferences</h2>
      <p>Essential storage keeps your bag working. Choose whether to allow optional analytics and advertising measurement.</p>
      <details>
        <summary>Choose categories</summary>
        <div className="consent-options">
          <label><input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)} /> Analytics</label>
          <label><input type="checkbox" checked={marketing} onChange={event => setMarketing(event.target.checked)} /> Advertising measurement</label>
          <button className="button button-border" type="button" onClick={() => save({ analytics, marketing })}>Save preferences</button>
        </div>
      </details>
      <div className="consent-actions">
        <button className="button button-dark" type="button" onClick={() => save({ analytics: false, marketing: false })}>Essential only</button>
        <button className="button button-border" type="button" onClick={() => save({ analytics: true, marketing: true })}>Allow optional</button>
        <a href="/privacy/">Privacy policy</a>
      </div>
    </aside>
  )
}
