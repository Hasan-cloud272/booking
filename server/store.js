import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'store.json')

function empty() {
  return { days: {}, custom: [], notes: [], adminHash: null }
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    return {
      days: raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days) ? raw.days : {},
      custom: Array.isArray(raw.custom) ? raw.custom : [],
      notes: Array.isArray(raw.notes) ? raw.notes : [],
      adminHash: typeof raw.adminHash === 'string' ? raw.adminHash : null
    }
  } catch {
    return empty()
  }
}

let state = load()

export function read() {
  return state
}

export function commit(next) {
  state = next
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2))
  fs.renameSync(tmp, file)
}

export function present(data) {
  return {
    days: data.days,
    custom: data.custom,
    notes: data.notes,
    hasAdmin: !!data.adminHash
  }
}
