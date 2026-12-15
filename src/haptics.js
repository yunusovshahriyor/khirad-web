// Ларзиши сабук ҳангоми гузариш байни менюҳо.
// Android: navigator.vibrate. iPhone (Safari 18+): ларзиши системавии
// калиди <input switch>, зеро Safari navigator.vibrate надорад.

let iosSwitch = null

const getIosSwitch = () => {
  if (iosSwitch || typeof document === 'undefined') return iosSwitch
  const label = document.createElement('label')
  label.setAttribute('aria-hidden', 'true')
  label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  input.tabIndex = -1
  label.appendChild(input)
  document.body.appendChild(label)
  iosSwitch = label
  return iosSwitch
}

export const tapHaptic = () => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8)
      return
    }
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (isIos) getIosSwitch()?.click()
  } catch {
    // Ларзиш дастгирӣ намешавад — ҳеҷ кор намекунем
  }
}
