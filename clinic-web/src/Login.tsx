import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PasswordField from './components/PasswordField'
import { cityName, useSettings } from './lib/settings'
import './Login.css'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

// Read the user's role out of the token (used only to pick which page to open)
function getRoleFromToken(token: string) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return payload.app_metadata?.role || 'volunteer'
  } catch {
    return 'volunteer'
  }
}

function pageForRole(role: string) {
  return role === 'staff' || role === 'admin' ? 'staff-home.html' : 'clinic.html'
}

// Pages already rebuilt in React. Anything not listed here still lives in the old HTML site.

const REACT_ROUTES: Record<string, string> = {
  'clinic.html': '/clinic',
}

export default function Login() {
  const { settings } = useSettings()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [destination, setDestination] = useState('')
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).get('expired') === '1'
      ? 'Your session has expired. Please sign in again.'
      : ''
  )

  // React pages: navigate inside the app.
  // Not converted yet: on localhost just show where we would go, otherwise load the old page.
  function goTo(page: string) {
    const route = REACT_ROUTES[page]
    if (route) {
      navigate(route, { replace: true })
    } else if (import.meta.env.DEV) {
      setDestination(page)
    } else {
      window.location.href = page
    }
  }

  // Runs once on load: skip the form if already signed in
  useEffect(() => {
    const saved = localStorage.getItem('loopvet_token')
    if (saved) goTo(pageForRole(getRoleFromToken(saved)))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error_description || data.msg || 'Login failed')

      localStorage.setItem('loopvet_token', data.access_token)
      localStorage.setItem('loopvet_refresh_token', data.refresh_token)
      localStorage.setItem('loopvet_email', email.trim())
      goTo(pageForRole(getRoleFromToken(data.access_token)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
      setLoading(false)
    }
  }

  function devSignOut() {
    localStorage.removeItem('loopvet_token')
    localStorage.removeItem('loopvet_refresh_token')
    localStorage.removeItem('loopvet_email')
    setDestination('')
    setLoading(false)
  }

  // Local-testing screen (only reachable when running on localhost)
  if (destination) {
    return (
      <div className="login-card">
        <h1>🐾 LoopVet</h1>
        <p className="login-subtitle">Signed in (local test)</p>
        <p className="login-note">
          In the real app you would now be sent to <strong>{destination}</strong>.
        </p>
        <button className="btn-login" onClick={devSignOut}>Sign out (test only)</button>
      </div>
    )
  }

  return (
    <div className="login-card">
      <h1>🐾 LoopVet</h1>
      <p className="login-subtitle">
        {settings.org_name}
        {cityName(settings) && <> — {cityName(settings)}</>}
      </p>
      <form onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor="loginEmail">Email</label>
          <input
            id="loginEmail"
            type="email"
            value={email}
            placeholder="you@example.org"
            autoComplete="username"
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <PasswordField
          id="loginPassword"
          label="Password"
          placeholder="••••••••"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <button className="btn-login" type="submit" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign In'}
        </button>
        <p className="error-msg">{error}</p>
      </form>
    </div>
  )
}