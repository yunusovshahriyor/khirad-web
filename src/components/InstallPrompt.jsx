import { useEffect, useState } from 'react'
import { isIos, isStandalone, onInstallAvailable, promptInstall } from '../pwa'
import '../styles/InstallPrompt.css'

const DISMISS_KEY = 'khirad-install-dismissed'
const DISMISS_DAYS = 7

function recentlyDismissed() {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0)
  return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000
}

/** Пешниҳоди насби сайт ҳамчун барнома (PWA) — танҳо дар телефон ва агар ҳанӯз насб нашуда бошад */
const InstallPrompt = () => {
  const [canPrompt, setCanPrompt] = useState(false)
  const [hidden, setHidden] = useState(() => isStandalone() || recentlyDismissed())
  const ios = isIos()

  useEffect(() => onInstallAvailable((event) => setCanPrompt(Boolean(event))), [])

  if (hidden || (!canPrompt && !ios)) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setHidden(true)
  }

  const install = async () => {
    const outcome = await promptInstall()
    if (outcome !== 'accepted') dismiss()
    else setHidden(true)
  }

  return (
    <div className="install-prompt" role="dialog" aria-label="Насби барнома">
      <img className="install-prompt-icon" src="/icons/icon-192.png" alt="" />
      <div className="install-prompt-text">
        <strong>Барномаи «Хирад»-ро насб кунед</strong>
        {ios ? (
          <span>
            Тугмаи <b>«Поделиться»</b> <span aria-hidden="true">⎋</span>-ро пахш кунед ва{' '}
            <b>«На экран „Домой“»</b>-ро интихоб кунед.
          </span>
        ) : (
          <span>Бе Play Market — мисли барномаи оддӣ аз экрани асосӣ кушода мешавад.</span>
        )}
      </div>
      <div className="install-prompt-actions">
        {!ios && (
          <button type="button" className="install-prompt-btn" onClick={install}>
            Насб
          </button>
        )}
        <button type="button" className="install-prompt-close" onClick={dismiss} aria-label="Пӯшидан">
          ✕
        </button>
      </div>
    </div>
  )
}

export default InstallPrompt
