export const BASE = [
  { id: 'a101', name: 'Аудитория 101', type: 'Аудитория' },
  { id: 'a205', name: 'Компьютерный класс 205', type: 'Аудитория' },
  { id: 'proj', name: 'Проектор Epson', type: 'Оборудование' },
  { id: 'lap', name: 'Ноутбук №1', type: 'Оборудование' },
  { id: 'hall', name: 'Конференц-зал', type: 'Другое' }
]

export const TYPES = ['Аудитория', 'Оборудование', 'Другое']
export const OPEN = 8 * 60
export const CLOSE = 20 * 60
export const STEP = 30

export const pad = n => String(n).padStart(2, '0')
export const time = m => pad((m / 60) | 0) + ':' + pad(m % 60)
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
export const parseIso = s => new Date(s + 'T00:00')
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const monday = d => addDays(d, -((d.getDay() + 6) % 7))
export const isPast = (date, m) => new Date(date + 'T' + time(m)) < new Date()

export function resources(custom) {
  return BASE.concat(Array.isArray(custom) ? custom : [])
}

export function conflict(list, from, to) {
  return (list || []).find(b => from < b.to && b.from < to)
}

export function freeSlot(list, len, date, want, preferAfter) {
  let best = null
  let score = Infinity
  for (let s = OPEN; s + len <= CLOSE; s += STEP) {
    if (isPast(date, s) || conflict(list, s, s + len)) continue
    const sc = Math.abs(s - want) + (preferAfter && s < want ? 100000 : 0)
    if (sc < score) { best = s; score = sc }
  }
  return best
}

export function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = parseIso(s)
  return !Number.isNaN(d.getTime()) && iso(d) === s
}

export function validSlot(from, to) {
  return Number.isInteger(from) && Number.isInteger(to)
    && from >= OPEN && to <= CLOSE && to > from
    && from % STEP === 0 && to % STEP === 0
}

export function ruShort(s) {
  return parseIso(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
