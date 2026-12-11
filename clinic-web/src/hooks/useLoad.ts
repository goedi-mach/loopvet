import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import { errText } from '../lib/api'

interface Loaded<T> {
  from: () => Promise<T> // the loader that produced data/error
  data: T | null
  error: string
}

// Loads data when a screen opens, and again whenever `loader` changes.
// Wrap the loader in useCallback with the values it depends on:
//
//   const { data, error, reload } = useLoad(useCallback(() => sbGet(`lots?type=eq.${type}`), [type]))
//
// - data is null while loading. When the loader changes (another client, another tab),
//   data goes back to null until the new answer arrives, so nothing from before is shown.
// - reload() loads again without blanking the screen, and can be awaited (e.g. after saving).
// - If requests overlap, only the newest answer is kept.
// - On an error, data from the same loader stays on screen next to the message.
// - setData changes what's shown right away (e.g. after an edit), until the next load.
// - reloadOn: a value that, when it changes, means "load again" (e.g. a counter the parent bumps).
export function useLoad<T>(loader: () => Promise<T>, fallbackError = 'Something went wrong', reloadOn?: unknown) {
  const [state, setState] = useState<Loaded<T>>(() => ({ from: loader, data: null, error: '' }))
  const latest = useRef(0)

  const reload = useCallback(() => {
    const id = ++latest.current
    return loader().then(
      (data) => {
        if (id === latest.current) setState({ from: loader, data, error: '' })
      },
      (err: unknown) => {
        if (id !== latest.current) return
        setState((s) => ({ from: loader, data: s.from === loader ? s.data : null, error: errText(err, fallbackError) }))
      }
    )
  }, [loader, fallbackError])

  useEffect(() => {
    reload()
  }, [reload, reloadOn])

  const setData = useCallback((update: SetStateAction<T | null>) => {
    setState((s) => ({
      ...s,
      data: typeof update === 'function' ? (update as (prev: T | null) => T | null)(s.data) : update,
    }))
  }, [])

  const current = state.from === loader
  return { data: current ? state.data : null, error: current ? state.error : '', reload, setData }
}
