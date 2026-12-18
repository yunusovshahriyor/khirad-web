import { useState } from 'react'
import { startCommand, openTelegram } from '../lib/telegram'
import '../styles/TelegramFallback.css'

// Агар Telegram худ ба худ кушода нашавад: роҳи дастӣ (фармони /start-ро нусха гирифтан)
const TelegramFallback = ({ bot, start, onClose }) => {
  const [copied, setCopied] = useState(false)
  const command = startCommand(start)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = command
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy') } catch { /* холӣ */ }
      ta.remove()
    }
    setCopied(true)
  }

  return (
    <div className="tg-fallback-backdrop" onClick={onClose}>
      <div className="tg-fallback" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Telegram кушода нашуд?</h3>
        <ol>
          <li>Telegram-ро кушоед ва <b>@{bot}</b>-ро ёбед.</li>
          <li>Ин фармонро нусха гиред ва ба бот фиристед:</li>
        </ol>
        <code className="tg-fallback-cmd">{command}</code>
        <div className="tg-fallback-actions">
          <button type="button" className="tg-fallback-primary" onClick={copy}>
            {copied ? 'Нусха гирифта шуд ✓' : 'Нусха гирифтан'}
          </button>
          <button type="button" onClick={() => openTelegram(bot, { start })}>Боз кӯшиш</button>
          <button type="button" onClick={onClose}>Пӯшидан</button>
        </div>
      </div>
    </div>
  )
}

export default TelegramFallback
