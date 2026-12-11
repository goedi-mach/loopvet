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
  return role === 'staff' || role === 'admin' ? '/staff-home' : '/clinic'
}

export default function Login() {
  const { settings } = useSettings()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).get('expired') === '1'
      ? 'Your session has expired. Please sign in again.'
      : ''
  )

  // Runs once on load: skip the form if already signed in
  useEffect(() => {
    const saved = localStorage.getItem('loopvet_token')
    if (saved) navigate(pageForRole(getRoleFromToken(saved)), { replace: true })
  }, [navigate])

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
      navigate(pageForRole(getRoleFromToken(data.access_token)), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
      setLoading(false)
    }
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