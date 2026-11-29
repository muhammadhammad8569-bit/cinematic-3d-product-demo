export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : undefined)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'The service is temporarily unavailable. Please try again.')
  return data as T
}

export function formValues(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form))
}

export function requestMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again shortly.'
}
