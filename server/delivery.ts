import type { Env } from './config'

export async function sendEmail(env: Env, to: string, subject: string, text: string) {
  if (!env.RESEND_API_KEY || !env.AURA_EMAIL_FROM || !to) return 'unconfigured'
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.AURA_EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(5000),
    })
    return response.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}

export async function sendCRM(env: Env, data: Record<string, unknown>) {
  if (!env.CRM_WEBHOOK_URL) return 'unconfigured'
  try {
    const target = new URL(env.CRM_WEBHOOK_URL)
    if (target.protocol !== 'https:') return 'invalid_config'
    const headers = new Headers({ 'Content-Type': 'application/json' })
    if (env.CRM_WEBHOOK_SECRET) headers.set('Authorization', `Bearer ${env.CRM_WEBHOOK_SECRET}`)
    const response = await fetch(target, {
      method: 'POST', headers, body: JSON.stringify(data), signal: AbortSignal.timeout(5000), redirect: 'error',
    })
    return response.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}
