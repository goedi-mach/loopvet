import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { applyTheme, cachedSettings, refreshSettings, SettingsContext, type OrgSettings } from '../lib/settings'

// Shows this device's last-known settings right away, then loads the current ones
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<OrgSettings>(cachedSettings)
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    try {
      setSettings(await refreshSettings())
    } catch (err) {
      console.warn('Could not load organization settings:', err)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect -- false alarm: reload() only sets state after the request returns
    reload()
  }, [reload])

  useEffect(() => {
    applyTheme(settings)
    document.title = `${settings.org_name} - LoopVet`
  }, [settings])

  return <SettingsContext.Provider value={{ settings, loaded, reload }}>{children}</SettingsContext.Provider>
}
