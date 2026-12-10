import { useEffect, useRef } from 'react'
import {
  CLOSE, OPEN, STEP,
  addDays, iso, isPast, parseIso, plural, rangeLabel, time, whenLabel
} from '../logic.js'

function reveal(sc, el, valign) {
  const s = sc.getBoundingClientRect()
  const c = el.getBoundingClientRect()
  const header = 46
  if (valign === 'center') sc.scrollTop += c.top - s.top - (sc.clientHeight - header) / 2
  else sc.scrollTop += c.top - s.top - header
  if (c.left < s.left + 70 || c.right > s.right - 8) sc.scrollLeft += c.left - s.left - 70
}

export default function CalendarWeek({
  resource, days, week, date, from, to, now, scrollMode, onScrollDone,
  onPrev, onNext, onToday, onBack, onPick, onShow
}) {
  const scRef = useRef(null)
  const dates = [...Array(7)].map((_, i) => iso(addDays(week, i)))
  const todayIso = iso(now)
  const occ = {}
  dates.forEach(d => {
    occ[d] = {}
    ;(days[resource.id + '_' + d] || []).slice().sort((a, b) => a.from - b.from).forEach(b => {
      const end = Math.min(b.to, CLOSE)
      let s0 = Math.max(b.from, OPEN)
      if ((s0 - OPEN) % STEP) s0 = OPEN + Math.ceil((s0 - OPEN) / STEP) * STEP
      if (s0 >= end) return
      for (let m = s0; m < end; m += STEP) if (occ[d][m] == null) occ[d][m] = m === s0 ? b : 'cont'
    })
  })
  const nm = now.getHours() * 60 + now.getMinutes()
  const weekCount = dates.reduce((sum, d) => sum + (days[resource.id + '_' + d] || []).length, 0)
  const inWeek = dates.includes(date)

  useEffect(() => {
    if (!scrollMode) return
    const sc = scRef.current
    if (!sc) return
    const target = scrollMode === 'sel'
      ? (sc.querySelector('td.sel-first, td.sel') || sc.querySelector('th.picked, th.today'))
      : (sc.querySelector('tr.nowline th') || sc.querySelector('th.today'))
    if (target) reveal(sc, target, scrollMode === 'sel' ? 'center' : 'top')
    else if (scrollMode === 'now' && nm >= CLOSE) sc.scrollTop = sc.scrollHeight
    onScrollDone()
  }, [scrollMode, week, resource.id, date, from, to, nm, onScrollDone])

  const rows = []
  for (let m = OPEN; m < CLOSE; m += STEP) {
    const cells = []
    dates.forEach(d => {
      const mark = occ[d][m]
      if (mark === 'cont') return
      if (mark) {
        let span = 1
        for (let k = m + STEP; k < CLOSE && occ[d][k] === 'cont'; k += STEP) span++
        cells.push({ key: d + m, kind: 'busy', span, booking: mark, date: d })
        return
      }
      const selected = d === date && m >= from && m < to
      cells.push({ key: d + m, kind: isPast(d, m) ? 'past' : 'free', date: d, m, selected, first: selected && m === from, last: selected && m + STEP >= to })
    })
    rows.push({ m, cells, hour: m % 60 === 0, nowline: nm >= m && nm < m + STEP, np: (nm - m) / STEP })
  }

  return (
    <section className="card calcard">
      <div className="caltop">
        <div>
          <h2 id="caltitle">{resource.name}</h2>
          <div className="mut" id="calmeta">
            {resource.type} · {weekCount ? weekCount + ' ' + plural(weekCount, 'бронь', 'брони', 'броней') + ' на неделе' : 'на этой неделе свободно'}
          </div>
        </div>
        <div className="legend" aria-hidden="true">
          <span><i className="sw free" />свободно</span>
          <span><i className="sw busy" />занято</span>
          <span><i className="sw sel" />выбрано</span>
          <span><i className="sw past" />прошло</span>
        </div>
      </div>
      <div className="bar">
        <div className="nav">
          <button type="button" aria-label="Предыдущая неделя" onClick={onPrev}>←</button>
          <button type="button" onClick={onToday}>Сегодня</button>
          <button type="button" aria-label="Следующая неделя" onClick={onNext}>→</button>
        </div>
        <strong id="weeklabel">{rangeLabel(parseIso(dates[0]), parseIso(dates[6]))}</strong>
        <button type="button" id="backsel" hidden={inWeek} onClick={onBack}>К выбору · {whenLabel(date, now)}</button>
        <span className="mut grow">Клик — начало, Shift+клик — конец</span>
      </div>
      <div className="calscroll" id="cals" ref={scRef}>
        <table className="cal" aria-label={'Неделя: ' + resource.name}>
          <thead>
            <tr>
              <th>Время</th>
              {dates.map(d => (
                <th key={d} scope="col" className={(d === todayIso ? 'today ' : '') + (d === date ? 'picked' : '')} aria-current={d === todayIso ? 'date' : undefined}>
                  <div className="dow">{parseIso(d).toLocaleDateString('ru-RU', { weekday: 'short' })}</div>
                  <div className="dnum">{parseIso(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.m} className={(row.hour ? 'hour' : 'half') + (row.nowline ? ' nowline' : '')} style={row.nowline ? { '--np': String(row.np) } : undefined}>
                <th scope="row">{time(row.m)}</th>
                {row.cells.map(cell => {
                  if (cell.kind === 'busy') {
                    const b = cell.booking
                    return (
                      <td key={cell.key} className={'busy' + (cell.date === todayIso ? ' today' : '')} rowSpan={cell.span > 1 ? cell.span : undefined}>
                        <button
                          type="button"
                          className="bk"
                          title={time(b.from) + '–' + time(b.to) + ' · ' + b.who + ' · ' + b.why}
                          aria-label={'Занято ' + time(b.from) + '–' + time(b.to) + ', ' + b.who + '. Показать в списке'}
                          onClick={() => onShow(b.who)}
                        >
                          <b>{b.who}</b>
                          {cell.span >= 2 && <span>{time(b.from) + '–' + time(b.to)}</span>}
                          {cell.span >= 3 && <span>{b.why}</span>}
                        </button>
                      </td>
                    )
                  }
                  const cls = [cell.kind, cell.date === todayIso ? 'today' : '', cell.selected ? 'sel' : '', cell.first ? 'sel-first' : '', cell.last ? 'sel-last' : ''].filter(Boolean).join(' ')
                  return (
                    <td key={cell.key} className={cls}>
                      <button
                        type="button"
                        disabled={cell.kind === 'past'}
                        tabIndex={cell.kind === 'past' ? -1 : 0}
                        aria-pressed={cell.selected ? 'true' : 'false'}
                        aria-label={(cell.selected ? 'Выбрано ' : cell.kind === 'past' ? 'Прошло ' : 'Свободно ') + whenLabel(cell.date, now) + ' ' + time(cell.m)}
                        onClick={e => cell.kind === 'free' && onPick(cell.date, cell.m, e.shiftKey)}
                      >
                        {cell.kind === 'free' ? time(cell.m) : ''}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
