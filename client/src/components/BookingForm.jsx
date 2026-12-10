import { useEffect, useRef } from 'react'
import {
  CLOSE, DURS, OPEN, STEP,
  daysInMonth, dots, fmtDur, fullDate, iso, isPast, parseIso, resources, time, upcomingCount, whenLabel
} from '../logic.js'

const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

export default function BookingForm({
  data, now, ready, busy, resId, date, from, to, who, why, prefLen, status, msg,
  focusWho, focusWhy,
  onRes, onDate, onFrom, onTo, onWho, onWhy, onLen, onQuick, onSubmit
}) {
  const whoRef = useRef(null)
  const whyRef = useRef(null)
  const parsed = parseIso(date)
  const year = parsed.getFullYear()
  const month = parsed.getMonth()
  const day = parsed.getDate()
  const dim = daysInMonth(year, month)
  const todayIso = iso(now)
  const years = []
  for (let y = now.getFullYear(); y <= now.getFullYear() + 1; y++) years.push(y)
  if (!years.includes(year)) years.push(year)
  years.sort((a, b) => a - b)

  useEffect(() => { if (focusWho) whoRef.current?.focus() }, [focusWho])
  useEffect(() => { if (focusWhy) whyRef.current?.focus() }, [focusWhy])

  function commit(nextYear, nextMonth, nextDay) {
    const max = daysInMonth(nextYear, nextMonth)
    onDate(iso(new Date(nextYear, nextMonth, Math.min(nextDay, max))))
  }

  const all = resources(data.custom)
  const types = [...new Set(all.map(r => r.type))]
  const slots = []
  for (let m = OPEN; m <= CLOSE; m += STEP) slots.push(m)

  return (
    <form className="card" id="form" onSubmit={onSubmit}>
      <div className="form-body">
        <h2>Новая бронь</h2>
        <div className="row">
          <label>Ресурс
            <select value={resId} onChange={e => onRes(e.target.value)}>
              {types.map(type => (
                <optgroup key={type} label={type}>
                  {all.filter(r => r.type === type).map(r => {
                    const n = upcomingCount(data.days, r.id, now)
                    return <option key={r.id} value={r.id}>{r.name}{n ? ' (' + n + ')' : ''}</option>
                  })}
                </optgroup>
              ))}
            </select>
          </label>
          <label>Дата
            <span className="dates">
              <select aria-label="День" value={day} onChange={e => commit(year, month, Number(e.target.value))}>
                {Array.from({ length: dim }, (_, i) => i + 1).map(n => {
                  const value = iso(new Date(year, month, n))
                  return <option key={n} value={n} disabled={value < todayIso}>{n}</option>
                })}
              </select>
              <select aria-label="Месяц" value={month} onChange={e => commit(year, Number(e.target.value), day)}>
                {SHORT_MONTHS.map((name, i) => {
                  const last = iso(new Date(year, i, daysInMonth(year, i)))
                  return <option key={name} value={i} disabled={last < todayIso}>{name}</option>
                })}
              </select>
              <select aria-label="Год" value={year} onChange={e => commit(Number(e.target.value), month, day)}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </span>
          </label>
        </div>
        <div className="datedisp" id="datedisp">{dots(date)} · {fullDate(date)}</div>
        <div className="row">
          <label>Начало
            <select value={from} onChange={e => onFrom(Number(e.target.value))}>
              {slots.filter(m => m < CLOSE).map(m => (
                <option key={m} value={m} disabled={isPast(date, m)}>{time(m)}</option>
              ))}
            </select>
          </label>
          <label>Конец
            <select value={to} onChange={e => onTo(Number(e.target.value))}>
              {slots.filter(m => m > OPEN).map(m => (
                <option key={m} value={m} disabled={m <= from}>{time(m)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row">
          <label>ФИО
            <input ref={whoRef} value={who} required maxLength={60} placeholder="Фамилия и имя" autoComplete="name" spellCheck={false} onChange={e => onWho(e.target.value)} onBlur={() => { const v = who.trim(); if (v) localStorage.setItem('booking-who', v) }} />
          </label>
          <label>Цель
            <input ref={whyRef} value={why} required maxLength={100} placeholder="Занятие, встреча" onChange={e => onWhy(e.target.value)} />
          </label>
        </div>
        <div className="block">
          <span className="kicker">Длительность</span>
          <div className="durs">
            {DURS.map(([len, label]) => (
              <button key={len} type="button" className={prefLen === len ? 'on' : ''} aria-pressed={prefLen === len} onClick={() => onLen(len)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="block">
          <span className="kicker">Ближайшее свободное</span>
          <div className="quick" id="quick">
            {status.slots.length ? status.slots.map(s => (
              <button key={s.date + s.from} type="button" title={fullDate(s.date) + ', ' + time(s.from) + '–' + time(s.to)} onClick={() => onQuick(s)}>
                {whenLabel(s.date, now)} {time(s.from)}
              </button>
            )) : <span className="mut">Нет свободных {fmtDur(prefLen)} на ближайшие 2 недели</span>}
          </div>
        </div>
      </div>
      <div className="form-foot">
        <div id="sum" className="sum">{status.sum}</div>
        <div id="hint" className={status.bad ? 'err' : 'mut'} aria-live="polite">{status.hint}</div>
        <button className="main" id="submit" disabled={!ready || busy || status.bad}>Забронировать</button>
        <div id="msg" role="status" className={msg.text ? (msg.ok ? 'ok pop' : 'err pop') : ''}>{msg.text}</div>
      </div>
    </form>
  )
}
