const KEY = 'keytone-scene'

// index.html reads the same key, so the page never flashes white at night.
export function loadNight() {
  try {
    return localStorage.getItem(KEY) === 'night'
  } catch {
    return false
  }
}

export function saveNight(night: boolean) {
  try {
    localStorage.setItem(KEY, night ? 'night' : 'day')
  } catch {
    // Storage can be blocked or full. The scene still works until the page is reloaded.
  }
}
