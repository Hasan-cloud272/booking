import crypto from 'crypto'
import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { commit, present, read } from './store.js'
import {
  BASE, TYPES,
  conflict, freeSlot, isPast, resources, ruShort, time, validDate, validSlot
} from '../shared/logic.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT) || 3001
const sessions = new Map()

app.use(express.json({ limit: '1mb' }))

function sha(password) {
  return crypto.createHash('sha256').update('bk:' + password).digest('hex')
}

function tokenOf(req) {
  const header = req.get('authorization') || ''
  return header.startsWith('Bearer ') ? header.slice(7) : ''
}

function tokenOk(req) {
  const token = tokenOf(req)
  const exp = sessions.get(token)
  if (!exp || exp < Date.now()) {
    sessions.delete(token)
    return false
  }
  return true
}

function issue() {
  const token = crypto.randomBytes(24).toString('hex')
  sessions.set(token, Date.now() + 12 * 60 * 60 * 1000)
  return token
}

function pushNote(data, type, text) {
  data.notes.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    t: Date.now(),
    type,
    text
  })
  if (data.notes.length > 500) data.notes = data.notes.slice(-500)
}

function knownResource(data, id) {
  return resources(data.custom).some(r => r.id === id)
}

app.get('/api/state', (req, res) => {
  res.json(present(read()))
})

app.get('/api/admin/session', (req, res) => {
  res.json({ ok: tokenOk(req) })
})

app.post('/api/admin/setup', (req, res) => {
  const data = read()
  if (data.adminHash) return res.status(400).json({ error: 'Пароль уже создан.' })
  const password = String(req.body?.password || '')
  const confirm = String(req.body?.confirm || '')
  if (password.length < 4) return res.status(400).json({ error: 'Минимум 4 символа.' })
  if (password !== confirm) return res.status(400).json({ error: 'Пароли не совпадают.' })
  const next = structuredClone(data)
  next.adminHash = sha(password)
  commit(next)
  res.json({ token: issue(), state: present(next) })
})

app.post('/api/admin/login', (req, res) => {
  const data = read()
  if (!data.adminHash) return res.status(400).json({ error: 'Сначала создайте пароль.' })
  if (sha(String(req.body?.password || '')) !== data.adminHash) {
    return res.status(401).json({ error: 'Неверный пароль.' })
  }
  res.json({ token: issue(), state: present(data) })
})

app.post('/api/admin/logout', (req, res) => {
  sessions.delete(tokenOf(req))
  res.json({ ok: true })
})

app.post('/api/bookings', (req, res) => {
  const resourceId = String(req.body?.resourceId || '')
  const date = String(req.body?.date || '')
  const from = Number(req.body?.from)
  const to = Number(req.body?.to)
  const who = String(req.body?.who || '').trim()
  const why = String(req.body?.why || '').trim()
  const data = read()
  if (!knownResource(data, resourceId)) return res.status(400).json({ error: 'Выберите ресурс.' })
  if (!validDate(date)) return res.status(400).json({ error: 'Выберите дату.' })
  if (!validSlot(from, to)) return res.status(400).json({ error: 'Конец должен быть позже начала.' })
  if (isPast(date, from)) return res.status(400).json({ error: 'Нельзя бронировать прошедшее время.' })
  if (!who || who.length > 60 || !why || why.length > 100) return res.status(400).json({ error: 'Заполните ФИО и цель.' })
  const key = resourceId + '_' + date
  const list = data.days[key] || []
  const hit = conflict(list, from, to)
  if (hit) {
    const len = to - from
    const slot = freeSlot(list, len, date, from)
    const tail = slot == null
      ? 'Свободного окна такой длины в этот день нет.'
      : 'Ближайшее свободное окно: ' + time(slot) + '–' + time(slot + len) + '.'
    return res.status(409).json({
      error: 'Конфликт: занято ' + time(hit.from) + '–' + time(hit.to) + ' (' + hit.who + '). ' + tail
    })
  }
  const next = structuredClone(data)
  const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from, to, who, why }
  next.days[key] = (next.days[key] || []).concat(item)
  const name = resources(next.custom).find(r => r.id === resourceId).name
  pushNote(next, 'book', 'Новая бронь: ' + name + ', ' + ruShort(date) + ', ' + time(from) + '–' + time(to) + ' — ' + who + ' (' + why + ')')
  commit(next)
  res.json({ state: present(next), booking: item })
})

app.delete('/api/bookings', (req, res) => {
  const key = String(req.body?.key || '')
  const id = String(req.body?.id || '')
  const data = read()
  const list = data.days[key]
  const item = list?.find(b => b.id === id)
  if (!item) return res.status(404).json({ error: 'Бронь уже удалена.' })
  const next = structuredClone(data)
  next.days[key] = list.filter(b => b.id !== id)
  if (!next.days[key].length) delete next.days[key]
  const split = key.lastIndexOf('_')
  const resId = key.slice(0, split)
  const date = key.slice(split + 1)
  const name = (resources(next.custom).find(r => r.id === resId) || { name: resId }).name
  const whoDid = tokenOk(req) ? 'Админ удалил бронь: ' : 'Отмена брони: '
  pushNote(next, 'cancel', whoDid + name + ', ' + ruShort(date) + ', ' + time(item.from) + '–' + time(item.to) + ' — ' + item.who)
  commit(next)
  res.json({ state: present(next) })
})

app.post('/api/resources', (req, res) => {
  const name = String(req.body?.name || '').trim()
  const type = String(req.body?.type || '')
  if (!name || name.length > 60) return res.status(400).json({ error: 'Введите название ресурса.' })
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Выберите тип ресурса.' })
  const data = read()
  if (resources(data.custom).some(r => r.name.toLowerCase() === name.toLowerCase())) {
    return res.status(400).json({ error: 'Ресурс с таким названием уже есть.' })
  }
  const next = structuredClone(data)
  const resource = { id: 'r' + Date.now().toString(36), name, type }
  next.custom.push(resource)
  pushNote(next, 'res', 'Добавлен ресурс: ' + name + ' (' + type + ')')
  commit(next)
  res.json({ state: present(next), resource })
})

app.delete('/api/notes', (req, res) => {
  if (!tokenOk(req)) return res.status(401).json({ error: 'Нужно войти как администратор.' })
  const next = structuredClone(read())
  next.notes = []
  commit(next)
  res.json({ state: present(next) })
})

app.post('/api/import', (req, res) => {
  const current = read()
  const empty = !current.adminHash && !current.custom.length && !current.notes.length && !Object.keys(current.days).length
  if (!empty) return res.json({ imported: false, state: present(current) })
  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const names = new Set(BASE.map(r => r.name.toLowerCase()))
  const ids = new Set(BASE.map(r => r.id))
  const custom = []
  for (const item of Array.isArray(body.custom) ? body.custom : []) {
    const name = String(item?.name || '').trim().slice(0, 60)
    const id = String(item?.id || '').trim().slice(0, 40)
    const type = String(item?.type || '')
    if (!name || !TYPES.includes(type) || names.has(name.toLowerCase()) || ids.has(id) || !/^r[a-z0-9]+$/i.test(id)) continue
    names.add(name.toLowerCase())
    ids.add(id)
    custom.push({ id, name, type })
  }
  const known = new Set(resources(custom).map(r => r.id))
  const days = {}
  const sourceDays = body.days && typeof body.days === 'object' ? body.days : {}
  for (const [key, list] of Object.entries(sourceDays)) {
    const split = key.lastIndexOf('_')
    const resId = key.slice(0, split)
    const date = key.slice(split + 1)
    if (!known.has(resId) || !validDate(date) || !Array.isArray(list)) continue
    const clean = []
    for (const b of list) {
      const from = Number(b?.from)
      const to = Number(b?.to)
      const who = String(b?.who || '').trim().slice(0, 60)
      const why = String(b?.why || '').trim().slice(0, 100)
      if (!validSlot(from, to) || !who || !why) continue
      clean.push({ id: String(b.id || Date.now().toString(36)).slice(0, 40), from, to, who, why })
    }
    if (clean.length) days[resId + '_' + date] = clean
  }
  const notes = []
  for (const n of (Array.isArray(body.notes) ? body.notes : []).slice(-500)) {
    const text = String(n?.text || '').trim().slice(0, 300)
    if (!text) continue
    notes.push({
      id: String(n.id || Date.now().toString(36)).slice(0, 40),
      t: Number(n.t) || Date.now(),
      type: ['book', 'cancel', 'res'].includes(n.type) ? n.type : 'book',
      text
    })
  }
  const adminHash = typeof body.adminHash === 'string' && /^[a-f0-9]{64}$/.test(body.adminHash) ? body.adminHash : null
  const next = { days, custom, notes, adminHash }
  commit(next)
  res.json({ imported: true, state: present(next) })
})

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(__dirname, '../dist')
  app.use(express.static(dist))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
    res.sendFile(path.join(dist, 'index.html'))
  })
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  res.status(400).json({ error: 'Некорректный запрос.' })
})

const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'
app.listen(PORT, host, () => {
  console.log('API http://' + host + ':' + PORT)
})
