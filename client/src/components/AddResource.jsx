import { useState } from 'react'
import { TYPES } from '../logic.js'

export default function AddResource({ ready, onAdd }) {
  const [name, setName] = useState('')
  const [type, setType] = useState(TYPES[0])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ text: '', ok: false })

  async function submit(e) {
    e.preventDefault()
    if (!ready || busy) return
    const title = name.trim()
    if (!title) return setMsg({ text: 'Введите название ресурса.', ok: false })
    setBusy(true)
    try {
      await onAdd(title, type)
      setName('')
      setMsg({ text: 'Ресурс «' + title + '» добавлен и выбран в календаре.', ok: true })
    } catch (err) {
      setMsg({ text: err.message, ok: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="card addres" id="rdetails">
      <summary>Добавить ресурс</summary>
      <form onSubmit={submit}>
        <label>Название
          <input value={name} required maxLength={60} placeholder="Например, Аудитория 303" onChange={e => setName(e.target.value)} />
        </label>
        <label>Тип
          <select value={type} onChange={e => setType(e.target.value)}>
            {TYPES.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <button className="main secondary" disabled={!ready || busy}>Добавить</button>
        <div role="status" className={msg.ok ? 'ok' : 'err'} style={{ marginTop: 8, fontSize: 14 }}>{msg.text}</div>
      </form>
    </details>
  )
}
