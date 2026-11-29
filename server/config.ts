export interface Statement {
  bind(...params: unknown[]): Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  run(): Promise<{ success?: boolean }>
}

export interface Env {
  DB?: { prepare(sql: string): Statement }
  PUBLIC_ORIGIN?: string
  AURA_STORE_MODE?: string
  AURA_OWNER_EMAIL?: string
  AURA_EMAIL_FROM?: string
  RESEND_API_KEY?: string
  CRM_WEBHOOK_URL?: string
  CRM_WEBHOOK_SECRET?: string
  STRIPE_TEST_SECRET?: string
  STRIPE_WEBHOOK_SECRET?: string
  SEND_TEST_ORDER_EMAILS?: string
}

export interface Execution {
  waitUntil(task: Promise<unknown>): void
}
