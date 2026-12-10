import { iso, listRows, time, whenLabel } from '../logic.js'
import ConfirmButton from './ConfirmButton.jsx'

export default function UpcomingList({ data, now, query, onQuery, onCancel, listRef, searchRef }) {
  const rows = listRows(data.days, data.custom, query, now)
  const today = iso(now)
  return (
    <section className="card listcard" id="listcard" ref={listRef}>
      <div className="bar">
        <h2 id="listtitle">{(query.trim() ? 'Найдено' : 'Предстоящие') + ' · ' + rows.length}</h2>
        <input id="q" ref={searchRef} value={query} placeholder="Поиск: ФИО, ресурс, цель" aria-label="Поиск бронирований" onChange={e => onQuery(e.target.value)} />
      </div>
      <div className="scroll">
        <table className="list">
          {rows.length ? (
            <>
              <thead>
                <tr>{['Когда', 'Время', 'Ресурс', 'Кто', 'Цель', ''].map(h => <th key={h || 'act'}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(b => (
                  <tr key={b.key + b.id} className={b.date === today ? 'today-row' : ''}>
                    <td>{whenLabel(b.date, now)}</td>
                    <td>{time(b.from)}–{time(b.to)}</td>
                    <td>{b.name}</td>
                    <td>{b.who}</td>
                    <td>{b.why}</td>
                    <td><ConfirmButton className="danger" label="Отменить" armedLabel="Отменить?" onConfirm={() => onCancel(b)} /></td>
                  </tr>
                ))}
              </tbody>
            </>
          ) : (
            <tbody>
              <tr>
                <td className="empty" colSpan={6}>
                  {query.trim() ? 'Ничего не найдено по этому запросу' : 'Пока нет предстоящих броней. Выберите свободное время в календаре.'}
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>
    </section>
  )
}
