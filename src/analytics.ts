const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
const host = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com'

interface Events {
  keyboard_viewed: { keyboard: string; brand: string }
  sound_selected: { keyboard: string; sound: string }
  sound_previewed: { keyboard: string }
  demo_played: { keyboard: string }
  text_typed: { keyboard: string }
}

// Loads separately so analytics never delays the first paint. Without a token nothing is loaded.
const client = token
  ? import('posthog-js')
      .then(({ default: posthog }) => {
        posthog.init(token, {
          api_host: host,
          defaults: '2026-08-30',
          // People type freely here, and replays cannot show the WebGL scene anyway.
          disable_session_recording: true,
        })
        return posthog
      })
      // Ad blockers can block the chunk. The app works the same without it.
      .catch(() => undefined)
  : undefined

export function track<Name extends keyof Events>(name: Name, properties: Events[Name]) {
  void client?.then((posthog) => posthog?.capture(name, properties))
}
