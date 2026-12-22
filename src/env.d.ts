interface ImportMetaEnv {
  readonly VITE_POSTHOG_PROJECT_TOKEN?: string
  readonly VITE_POSTHOG_HOST?: string
}

interface Window {
  // Safari before 14.1.
  webkitAudioContext: typeof AudioContext
}
