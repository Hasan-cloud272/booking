import {
  CLOSE, OPEN, STEP,
  addDays, conflict, freeSlot, iso, isPast, parseIso, resources, time
} from '../../shared/logic.js'

export * from '../../shared/logic.js'

export const DURS = [[30, '30 мин'], [60, '1 час'], [90, '1,5 ч'], [120, '2 ч'], [180, '3 ч']]

export function plural(n, one, few, many) {
  const x = Math.abs(n) % 100
  const y = x % 10
  if (x > 10 && x < 20) return many
  if (y > 1 && y < 5) return few
  if (y === 1) return one
  return many
}

export function fmtDur(m) {
  m = Math.round(m)
  const h = Math.floor(m / 60)
  const min = m % 60
  if (h && min) return h + ' ч ' + min + ' мин'
  if (h) return h + ' ч'
  return min + ' мин'
}

export function whenLabel(date, now = new Date()) {
  const today = iso(now)
  const tomorrow = iso(addDays(now, 1))
  if (date === today) return 'сегодня'
  if (date === tomorrow) return 'завтра'
  return parseIso(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

export function fullDate(s) {
  return parseIso(s).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function dots(s) {
  const [y, m, d] = s.split('-')
  return d + '.' + m + '.' + y
}

export function rangeLabel(a, b) {
  const mon = d => d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '').trim()
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return a.getDate() + '–' + b.getDate() + ' ' + mon(b) + ' ' + b.getFullYear()
  }
  if (a.getFullYear() === b.getFullYear()) {
    return a.getDate() + ' ' + mon(a) + ' – ' + b.getDate() + ' ' + mon(b) + ' ' + b.getFullYear()
  }
  return a.getDate() + ' ' + mon(a) + ' ' + a.getFullYear() + ' – ' + b.getDate() + ' ' + mon(b) + ' ' + b.getFullYear()
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function roundUpNow(now = new Date()) {
  let date = iso(now)
  let m = Math.ceil((now.getHours() * 60 + now.getMinutes()) / STEP) * STEP
  if (m < OPEN) m = OPEN
  if (m >= CLOSE) {
    date = iso(addDays(now, 1))
    m = OPEN
  }
  return { date, m }
}

export function upcomingCount(days, id, now = new Date()) {
  let n = 0
  for (const key in days) {
    if (!key.startsWith(id + '_')) continue
    const date = key.slice(id.length + 1)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    for (const b of days[key]) if (new Date(date + 'T' + time(b.to)) > now) n++
  }
  return n
}

export function fitEnd(days, res, date, from, len) {
  let to = Math.min(from + len, CLOSE)
  if (to <= from) to = Math.min(from + STEP, CLOSE)
  const hit = (days[res + '_' + date] || []).slice().sort((a, b) => a.from - b.from).find(b => from < b.from && b.from < to)
  return hit ? hit.from : to
}

export function nextSlots(days, res, len, now = new Date()) {
  const all = []
  for (let i = 0; i < 14; i++) {
    const date = iso(addDays(now, i))
    const list = days[res + '_' + date] || []
    for (let s = OPEN; s + len <= CLOSE; s += STEP) {
      if (!isPast(date, s) && !conflict(list, s, s + len)) {
        all.push({ date, from: s, to: s + len })
        s += Math.max(len, 60) - STEP
      }
    }
  }
  const picked = []
  for (const slot of all) {
    if (picked.length >= 3) break
    const prev = picked[picked.length - 1]
    if (!prev || slot.date !== prev.date || slot.from >= prev.from + 120) picked.push(slot)
  }
  if (picked.length < 3) {
    for (const slot of all) {
      if (picked.length >= 3) break
      if (!picked.some(p => p.date === slot.date && p.from === slot.from)) picked.push(slot)
    }
  }
  return picked
}

export function conflictText(days, res, date, from, to) {
  const list = days[res + '_' + date] || []
  const hit = conflict(list, from, to)
  if (!hit) return ''
  const len = to - from
  const slot = freeSlot(list, len, date, from)
  return 'Занято ' + time(hit.from) + '–' + time(hit.to) + ' (' + hit.who + '). ' + (
    slot == null ? 'Свободного окна такой длины в этот день нет.' : 'Ближайшее: ' + time(slot) + '–' + time(slot + len) + '.'
  )
}

export function pickStatus({ resource, date, from, to, prefLen, days }) {
  const dur = to - from
  const sum = !resource || !date || !(dur > 0)
    ? 'Выберите время в календаре или ближайшее свободное окно.'
    : resource.name + ' · ' + whenLabel(date) + ' · ' + time(from) + '–' + time(to) + ' · ' + fmtDur(dur)
  let bad = ''
  let info = ''
  if (!date) bad = 'Выберите дату.'
  else if (!(dur > 0)) bad = 'Конец должен быть позже начала.'
  else if (isPast(date, from)) bad = 'Это время уже прошло.'
  else {
    bad = conflictText(days, resource.id, date, from, to)
    if (!bad && dur < prefLen) {
      info = to >= CLOSE ? 'До конца дня здесь только ' + fmtDur(dur) + '.' : 'Дальше занято — сюда помещается ' + fmtDur(dur) + '.'
    }
  }
  return { sum, hint: bad || info, bad: !!bad }
}

export function listRows(days, custom, query, now = new Date()) {
  const q = query.trim().toLowerCase()
  const rows = []
  for (const key in days) {
    const split = key.lastIndexOf('_')
    const res = key.slice(0, split)
    const date = key.slice(split + 1)
    const name = (resources(custom).find(r => r.id === res) || { name: res }).name
    for (const b of days[key]) {
      if (new Date(date + 'T' + time(b.to)) > now && (name + ' ' + b.who + ' ' + b.why).toLowerCase().includes(q)) {
        rows.push({ ...b, key, date, name })
      }
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.from - b.from)
  return rows
}

export function allRows(days, custom, query, resourceId, now = new Date()) {
  const q = query.trim().toLowerCase()
  const rows = []
  for (const key in days) {
    const split = key.lastIndexOf('_')
    const res = key.slice(0, split)
    const date = key.slice(split + 1)
    if (resourceId && res !== resourceId) continue
    const name = (resources(custom).find(r => r.id === res) || { name: res }).name
    for (const b of days[key]) {
      if ((b.who + ' ' + b.why + ' ' + name).toLowerCase().includes(q)) {
        rows.push({ ...b, key, date, name, past: new Date(date + 'T' + time(b.to)) <= now })
      }
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.from - a.from)
}

export function downloadCsv(rows) {
  const safe = value => {
    let v = String(value)
    if (/^[=+\-@]/.test(v)) v = "'" + v
    return '"' + v.replace(/"/g, '""') + '"'
  }
  const lines = [['Дата', 'Начало', 'Конец', 'Ресурс', 'ФИО', 'Цель'].map(safe).join(';')]
  for (const b of rows.slice().reverse()) {
    lines.push([b.date, time(b.from), time(b.to), b.name, b.who, b.why].map(safe).join(';'))
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  a.download = 'bookings-' + iso(new Date()) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function getSeen() {
  try { return +localStorage.getItem('booking-seen') || 0 } catch { return 0 }
}

export function setSeen(t) {
  try { localStorage.setItem('booking-seen', String(t)) } catch { /* ignore */ }
}
