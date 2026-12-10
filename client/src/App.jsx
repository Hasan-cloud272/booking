import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from './api.js'
import AddResource from './components/AddResource.jsx'
import AdminDialog from './components/AdminDialog.jsx'
import BookingForm from './components/BookingForm.jsx'
import CalendarWeek from './components/CalendarWeek.jsx'
import UpcomingList from './components/UpcomingList.jsx'
import {
  CLOSE, STEP,
  addDays, fitEnd, freeSlot, getSeen, iso, monday, nextSlots, parseIso, pickStatus,
  plural, resources, roundUpNow, setSeen, time, whenLabel
} from './logic.js'

export default function App() {
  const start = useState(() => roundUpNow())[0]
  const [data, setData] = useState({ days: {}, custom: [], notes: [], hasAdmin: false })
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState('Подключение…')
  const [bootError, setBootError] = useState('')
  const [resId, setResId] = useState('a101')
  const [date, setDate] = useState(start.date)
  const [from, setFrom] = useState(start.m)
  const [to, setTo] = useState(Math.min(start.m + 60, CLOSE))
  const [who, setWho] = useState(() => { try { return localStorage.getItem('booking-who') || '' } catch { return '' } })
  const [why, setWhy] = useState('')
  const [prefLen, setPrefLen] = useState(60)
  const [week, setWeek] = useState(() => monday(parseIso(start.date)))
  const [scrollMode, setScrollMode] = useState('now')
  const [query, setQuery] = useState('')
  const [msg, setMsg] = useState({ text: '', ok: false, n: 0 })
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [adminOpen, setAdminOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [seen, setSeenState] = useState(getSeen)
  const [focusWho, setFocusWho] = useState(0)
  const [focusWhy, setFocusWhy] = useState(0)
  const [toast, setToast] = useState({ text: '', id: 0 })
  const known = useRef(Date.now())
  const listRef = useRef(null)
  const searchRef = useRef(null)
  const clearScroll = useCallback(() => setScrollMode(null), [])

  useEffect(() => {
    let alive = true
    setMode('Подключение…')
    api.loadInitial()
      .then(async state => {
        if (!alive) return
        setData(state)
        setReady(true)
        setBootError('')
        setMode('Данные хранятся в файле на сервере.')
        if (api.authToken()) {
          const session = await api.session()
          if (!alive) return
          setIsAdmin(session.ok)
          if (!session.ok) api.saveToken('')
        }
      })
      .catch(err => {
        if (!alive) return
        setReady(false)
        setBootError(err.message || 'Не удалось подключиться к серверу.')
      })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!ready) return
    const id = setInterval(() => { api.getState().then(setData).catch(() => {}) }, 15000)
    return () => clearInterval(id)
  }, [ready])

  useEffect(() => {
    if (!toast.text) return
    const id = setTimeout(() => setToast({ text: '', id: 0 }), 5000)
    return () => clearTimeout(id)
  }, [toast.id, toast.text])

  useEffect(() => {
    if (!isAdmin) return
    const newest = data.notes.reduce((best, n) => n.t > best.t ? n : best, { t: 0, text: '' })
    if (newest.t > known.current) {
      known.current = newest.t
      setToast({ text: newest.text, id: newest.t })
    }
  }, [data.notes, isAdmin])

  useEffect(() => {
    let frame = 0
    const move = e => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        document.body.style.setProperty('--mx', e.clientX + 'px')
        document.body.style.setProperty('--my', e.clientY + 'px')
      })
    }
    const click = e => {
      const button = e.target.closest?.('button.main')
      if (!button || button.disabled) return
      const rect = button.getBoundingClientRect()
      const d = Math.max(rect.width, rect.height) / 4
      const span = document.createElement('span')
      span.className = 'ripple'
      span.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - rect.left - d / 2) + 'px;top:' + (e.clientY - rect.top - d / 2) + 'px'
      button.append(span)
      setTimeout(() => span.remove(), 600)
    }
    addEventListener('pointermove', move)
    document.addEventListener('click', click)
    return () => {
      removeEventListener('pointermove', move)
      document.removeEventListener('click', click)
      cancelAnimationFrame(frame)
    }
  }, [])

  const all = resources(data.custom)
  const resource = all.find(r => r.id === resId) || all[0]
  const status = {
    ...pickStatus({ resource, date, from, to, prefLen, days: data.days }),
    slots: resource ? nextSlots(data.days, resource.id, prefLen, now) : []
  }

  function clearMsg() { setMsg({ text: '', ok: false, n: 0 }) }

  function changeRes(id) {
    setResId(id)
    setTo(fitEnd(data.days, id, date, from, prefLen))
    setScrollMode('sel')
    clearMsg()
  }

  function changeDate(next) {
    let startAt = from
    if (next !== date) {
      const fresh = roundUpNow(now)
      if (fresh.date === next) startAt = Math.max(from, fresh.m)
    }
    setDate(next)
    setFrom(startAt)
    setTo(fitEnd(data.days, resId, next, startAt, prefLen))
    setWeek(monday(parseIso(next)))
    setScrollMode('sel')
    clearMsg()
  }

  function changeFrom(value) {
    setFrom(value)
    setTo(fitEnd(data.days, resId, date, value, prefLen))
    setScrollMode('sel')
    clearMsg()
  }

  function changeTo(value) {
    setTo(value)
    if (value > from) setPrefLen(value - from)
    setScrollMode('sel')
    clearMsg()
  }

  function changeLen(len) {
    setPrefLen(len)
    setTo(fitEnd(data.days, resId, date, from, len))
    setScrollMode('sel')
    clearMsg()
  }

  function pickQuick(slot) {
    setDate(slot.date)
    setFrom(slot.from)
    setTo(slot.to)
    setWeek(monday(parseIso(slot.date)))
    setScrollMode('sel')
    setFocusWho(n => n + 1)
    clearMsg()
  }

  function pickCell(d, minute, shift) {
    if (shift && d === date) {
      const startAt = Math.min(from, minute)
      const end = Math.min(Math.max(from, minute) + STEP, CLOSE)
      setFrom(startAt)
      setTo(end)
      if (end > startAt) setPrefLen(end - startAt)
    } else {
      setDate(d)
      setFrom(minute)
      setTo(fitEnd(data.days, resId, d, minute, prefLen))
      setWeek(monday(parseIso(d)))
      setFocusWho(n => n + 1)
    }
    setScrollMode('sel')
    clearMsg()
  }

  async function submit(e) {
    e.preventDefault()
    if (!ready || busy || status.bad) return
    const person = who.trim()
    const purpose = why.trim()
    if (!person || !purpose) {
      setMsg({ text: 'Заполните ФИО и цель.', ok: false, n: Date.now() })
      return
    }
    setBusy(true)
    try {
      const res = await api.book({ resourceId: resId, date, from, to, who: person, why: purpose })
      const days = res.state.days
      let nextDate = date
      let nextFrom = from
      let nextTo = to
      const direct = freeSlot(days[resId + '_' + date] || [], prefLen, date, to, true)
      if (direct != null) {
        nextFrom = direct
        nextTo = fitEnd(days, resId, date, direct, prefLen)
      } else {
        const slot = nextSlots(days, resId, prefLen, now)[0]
        if (slot) {
          nextDate = slot.date
          nextFrom = slot.from
          nextTo = slot.to
        }
      }
      setData(res.state)
      setWhy('')
      setDate(nextDate)
      setFrom(nextFrom)
      setTo(nextTo)
      setWeek(monday(parseIso(nextDate)))
      setScrollMode('sel')
      setMsg({ text: 'Забронировано: ' + whenLabel(date, now) + ', ' + time(from) + '–' + time(to), ok: true, n: Date.now() })
      try { localStorage.setItem('booking-who', person) } catch { /* ignore */ }
      setFocusWhy(n => n + 1)
    } catch (err) {
      setMsg({ text: err.message, ok: false, n: Date.now() })
    } finally {
      setBusy(false)
    }
  }

  async function cancel(b) {
    try {
      const res = await api.cancelBooking(b.key, b.id)
      setData(res.state)
      setMsg({ text: 'Бронь отменена', ok: true, n: Date.now() })
    } catch (err) {
      setMsg({ text: err.message, ok: false, n: Date.now() })
      throw err
    }
  }

  async function addResource(name, type) {
    const res = await api.addResource({ name, type })
    setData(res.state)
    setResId(res.resource.id)
    setTo(fitEnd(res.state.days, res.resource.id, date, from, prefLen))
    setScrollMode('sel')
  }

  async function login(password, confirm) {
    const res = data.hasAdmin ? await api.login(password) : await api.setupAdmin(password, confirm)
    known.current = res.state.notes.reduce((m, n) => Math.max(m, n.t), known.current)
    setData(res.state)
    setIsAdmin(true)
  }

  async function logout() {
    await api.logout()
    setIsAdmin(false)
    setAdminOpen(false)
  }

  async function clearNotes() {
    try {
      const res = await api.clearNotes()
      setData(res.state)
      remember(0)
    } catch (err) {
      setToast({ text: err.message, id: Date.now() })
      if (/администратор/i.test(err.message)) setIsAdmin(false)
    }
  }

  function remember(t) {
    setSeen(t)
    setSeenState(t)
  }

  function jump() {
    listRef.current?.scrollIntoView({ block: 'nearest' })
    searchRef.current?.focus()
  }

  let todayCount = 0
  let nextCount = 0
  const todayIso = iso(now)
  for (const key in data.days) {
    const day = key.slice(key.lastIndexOf('_') + 1)
    for (const b of data.days[key]) {
      if (new Date(day + 'T' + time(b.to)) > now) nextCount++
      if (day === todayIso) todayCount++
    }
  }
  const unread = isAdmin ? data.notes.filter(n => n.t > seen).length : 0

  return (
    <>
      <main>
        <header className="top">
          <div>
            <h1>Бронирование ресурсов</h1>
            <div className="mut">Аудитории, оборудование и другие ресурсы. <span id="mode" className={bootError ? 'err' : ''}>{bootError || mode}</span></div>
          </div>
          <div className="adm">
            <button type="button" id="adm" onClick={() => setAdminOpen(true)}>
              {isAdmin ? '🔓 Админ ' : '🔒 Админ '}
              {unread > 0 && <span className="badge">{unread}</span>}
            </button>
          </div>
        </header>
        <div className="stats">
          <div className="chip" title="Брони на сегодняшнюю дату по всем ресурсам"><b>{todayCount}</b><span>{plural(todayCount, 'бронь сегодня', 'брони сегодня', 'броней сегодня')}</span></div>
          <button type="button" className="chip" title="Перейти к списку и поиску" onClick={jump}><b>{nextCount}</b><span>{plural(nextCount, 'предстоящая', 'предстоящие', 'предстоящих')}</span></button>
          <div className="chip" title="Сколько ресурсов можно забронировать"><b>{all.length}</b><span>{plural(all.length, 'ресурс', 'ресурса', 'ресурсов')}</span></div>
        </div>
        <div className="grid">
          <div className="side">
            <BookingForm
              data={data} now={now} ready={ready} busy={busy} resId={resource?.id || resId}
              date={date} from={from} to={to} who={who} why={why} prefLen={prefLen}
              status={status} msg={msg} focusWho={focusWho} focusWhy={focusWhy}
              onRes={changeRes} onDate={changeDate} onFrom={changeFrom} onTo={changeTo}
              onWho={setWho} onWhy={setWhy} onLen={changeLen} onQuick={pickQuick} onSubmit={submit}
            />
            <AddResource ready={ready} onAdd={addResource} />
          </div>
          {resource && (
            <CalendarWeek
              resource={resource} days={data.days} week={week} date={date} from={from} to={to} now={now}
              scrollMode={scrollMode} onScrollDone={clearScroll}
              onPrev={() => setWeek(w => addDays(w, -7))}
              onNext={() => setWeek(w => addDays(w, 7))}
              onToday={() => { setWeek(monday(now)); setScrollMode('now') }}
              onBack={() => { setWeek(monday(parseIso(date))); setScrollMode('sel') }}
              onPick={pickCell}
              onShow={name => { setQuery(name); jump() }}
            />
          )}
          <UpcomingList data={data} now={now} query={query} onQuery={setQuery} onCancel={cancel} listRef={listRef} searchRef={searchRef} />
        </div>
      </main>
      <AdminDialog
        open={adminOpen} data={data} now={now} isAdmin={isAdmin} seen={seen}
        onClose={() => setAdminOpen(false)}
        onLogin={login} onLogout={logout} onClear={clearNotes} onDelete={cancel} onSeen={remember}
      />
      <div id="toast" role="status" className={toast.text ? 'show' : ''}>{toast.text}</div>
    </>
  )
}
