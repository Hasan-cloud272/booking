import { useEffect, useRef, useState } from 'react'

export default function ConfirmButton({ label, armedLabel, className = '', onConfirm }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const timer = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function click() {
    if (busy) return
    if (!armed) {
      setArmed(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setArmed(false), 3000)
      return
    }
    clearTimeout(timer.current)
    setBusy(true)
    try {
      await onConfirm()
    } catch {
      /* сообщение показывает страница */
    } finally {
      setBusy(false)
      setArmed(false)
    }
  }

  return (
    <button type="button" className={(className + (armed ? ' armed' : '')).trim()} disabled={busy} onClick={click}>
      {armed ? armedLabel : label}
    </button>
  )
}
