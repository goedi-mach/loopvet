import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SettingsProvider } from './components/SettingsProvider'

// Browser storage used to have older names. Clear them so no old sign-in lingers.
for (const key of ['php_token', 'php_refresh_token', 'php_email', 'php_help_lang', 'loopy_settings']) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage can be unavailable (e.g. some private browsing modes)
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
)
