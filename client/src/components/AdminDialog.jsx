import { useEffect, useRef, useState } from 'react'
import { allRows, downloadCsv, resources, ruShort, time } from '../logic.js'
import ConfirmButton from './ConfirmButton.jsx'

export default function AdminDialog({ open, data, now, isAdmin, seen, onClose, onLogin, onLogout, onClear, onDelete, onSeen }) {
  const ref = useRef(null)
  const [tab, setTab] = useState('notes')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  const notes = data.notes.slice().sort((a, b) => b.t - a.t)
  const unread = isAdmin ? notes.filter(n => n.t > seen).length : 0
  const rows = allRows(data.days, data.custom, query, filter, now)
  const all = resources(data.custom)

  async function submit(e) {
    e.preventDefault()
    setMsg('')
    setBusy(true)
    try {
      await onLogin(password, confirm)
      setPassword('')
      setConfirm('')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  function finish(mark) {
    if (mark && isAdmin) onSeen(notes.reduce((m, n) => Math.max(m, n.t), 0))
    onClose()
  }

  return (
    <dialog
      id="adlg"
      ref={ref}
      onClose={() => finish(true)}
      onClick={e => { if (e.target === ref.current) ref.current.close() }}
    >
      <div className="dh">
        <h2>{isAdmin ? 'Панель администратора' : (data.hasAdmin ? 'Вход администратора' : 'Создайте пароль администратора')}</h2>
        <button type="button" id="adclose" aria-label="Закрыть" onClick={() => ref.current?.close()}>✕</button>
      </div>
      {!isAdmin && (
        <form id="alogin" onSubmit={submit}>
          <label>Пароль
            <input type="password" value={password} autoComplete={data.hasAdmin ? 'current-password' : 'new-password'} onChange={e => setPassword(e.target.value)} />
          </label>
          {!data.hasAdmin && (
            <label>Повторите пароль
              <input type="password" value={confirm} autoComplete="new-password" onChange={e => setConfirm(e.target.value)} />
            </label>
          )}
          <button className="main" disabled={busy}>{data.hasAdmin ? 'Войти' : 'Создать пароль'}</button>
          <div className="err" style={{ marginTop: 8 }}>{msg}</div>
        </form>
      )}
      {isAdmin && (
        <div id="apanel">
          <div className="bar tabs">
            <button type="button" className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>Уведомления {unread > 0 && <span className="badge">{unread}</span>}</button>
            <button type="button" className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>Все брони</button>
            <button type="button" style={{ marginLeft: 'auto' }} onClick={onLogout}>Выйти</button>
          </div>
          {tab === 'notes' ? (
            <div>
              <div className="bar">
                <span className="mut" style={{ flex: 1 }}>Новые брони, отмены и добавленные ресурсы</span>
                <button type="button" onClick={onClear}>Очистить</button>
              </div>
              <ul id="nlist">
                {notes.length ? notes.map(n => (
                  <li key={n.id} className={n.type}>
                    <span className="dot" />
                    <span>{n.text}</span>
                    <time>{new Date(n.t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                  </li>
                )) : <li>Уведомлений пока нет</li>}
              </ul>
            </div>
          ) : (
            <div>
              <div className="bar">
                <input value={query} placeholder="Поиск: ФИО, цель" style={{ flex: 1 }} onChange={e => setQuery(e.target.value)} />
                <select value={filter} onChange={e => setFilter(e.target.value)}>
                  <option value="">Все ресурсы</option>
                  {all.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <button type="button" onClick={() => downloadCsv(rows)}>Скачать CSV</button>
              </div>
              <div className="mut" style={{ marginBottom: 8 }}>Записей: {rows.length} (предстоящих: {rows.filter(r => !r.past).length})</div>
              <div id="tall"><div className="scroll">
                <table className="list">
                  {rows.length ? (
                    <>
                      <thead>
                        <tr>{['Дата', 'Время', 'Ресурс', 'Кто', 'Цель', ''].map(h => <th key={h || 'act'}>{h}</th>)}</tr>
                      </thead>
                      <tbody>
                        {rows.map(b => (
                          <tr key={b.key + b.id} className={b.past ? 'past-row' : ''}>
                            <td>{ruShort(b.date)}{b.past ? ' ✓' : ''}</td>
                            <td>{time(b.from)}–{time(b.to)}</td>
                            <td>{b.name}</td>
                            <td>{b.who}</td>
                            <td>{b.why}</td>
                            <td><ConfirmButton className="danger" label="Удалить" armedLabel="Удалить?" onConfirm={() => onDelete(b)} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </>
                  ) : (
                    <tbody><tr><td className="empty" colSpan={6}>Ничего не найдено</td></tr></tbody>
                  )}
                </table>
              </div></div>
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
