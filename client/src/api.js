const TOKEN = 'booking-token'

export function authToken() {
  try { return sessionStorage.getItem(TOKEN) || '' } catch { return '' }
}

export function saveToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN, token)
    else sessionStorage.removeItem(TOKEN)
  } catch { /* private mode */ }
}

async function request(url, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
  const token = authToken()
  if (token) headers.Authorization = 'Bearer ' + token
  let res
  try {
    res = await fetch(url, { ...options, headers })
  } catch {
    throw new Error('Нет связи с сервером.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Не удалось сохранить.')
  return data
}

export const getState = () => request('/api/state')
export const session = () => request('/api/admin/session')

export function setupAdmin(password, confirm) {
  return request('/api/admin/setup', { method: 'POST', body: JSON.stringify({ password, confirm }) })
    .then(data => { saveToken(data.token); return data })
}

export function login(password) {
  return request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })
    .then(data => { saveToken(data.token); return data })
}

export function logout() {
  return request('/api/admin/logout', { method: 'POST' }).finally(() => saveToken(''))
}

export function book(body) {
  return request('/api/bookings', { method: 'POST', body: JSON.stringify(body) })
}

export function cancelBooking(key, id) {
  return request('/api/bookings', { method: 'DELETE', body: JSON.stringify({ key, id }) })
}

export function addResource(body) {
  return request('/api/resources', { method: 'POST', body: JSON.stringify(body) })
}

export function clearNotes() {
  return request('/api/notes', { method: 'DELETE' })
}

function emptyState(state) {
  return !state.hasAdmin && !state.custom?.length && !state.notes?.length && !Object.keys(state.days || {}).length
}

let boot

export function loadInitial() {
  if (!boot) {
    boot = loadOnce().catch(err => {
      boot = null
      throw err
    })
  }
  return boot
}

async function loadOnce() {
  const remote = await getState()
  if (!emptyState(remote) || localStorage.getItem('booking-imported') === '1') return remote
  const raw = localStorage.getItem('booking-v1')
  if (!raw) return remote
  const imported = await request('/api/import', { method: 'POST', body: raw })
  localStorage.setItem('booking-imported', '1')
  return imported.state
}
