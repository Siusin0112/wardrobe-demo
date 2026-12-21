export async function request<T = void>(path: string, body?: object, method = 'POST'): Promise<T> {
  const res = await fetch(
    '/api/' + path,
    body
      ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  )
  if (!res.ok) throw res.status
  return res.status === 204 ? (undefined as T) : res.json()
}
export async function authenticate(username: string, password: string, register: boolean) {
  const credentials = { username, password }
  if (register) await request('auth/register', credentials)
  await request('auth/login', credentials)
}
