import { Link, useNavigate } from 'react-router-dom'
import { clearSession, getRole } from '../lib/auth'
import { useSettings } from '../lib/settings'

type Active = 'clinic' | 'records' | 'reports' | 'staff' | 'batch' | 'certs' | 'merge' | 'users' | 'reminders' | 'settings'

const TITLES: Record<Active, string> = {
  clinic: 'Clinic',
  records: 'Records',
  reports: 'Reports',
  staff: 'Staff',
  batch: 'Batch Certificates',
  certs: 'Certificates',
  merge: 'Merge Tool',
  users: 'Users',
  reminders: 'Reminders',
  settings: 'Settings',
}

export default function ClinicNav({ active }: { active?: Active }) {
  const navigate = useNavigate()
  const { settings } = useSettings()
  const email = localStorage.getItem('loopvet_email')
  const isStaff = ['staff', 'admin'].includes(getRole() || '')
  const title = active ? TITLES[active] : 'Client Profile'

  function logout() {
    clearSession()
    navigate('/login')
  }

  const cls = (name: Active) => (active === name ? 'nav-link active' : 'nav-link')

  return (
    <nav className="topnav">
      <div className="topnav-brand">🐾 {title} — {settings.org_name}</div>
      <div className="topnav-right">
        {email && <div className="topnav-user">👋 {email}</div>}
        <Link to="/clinic" className={cls('clinic')}>🏥 Clinic</Link>
        <Link to="/records" className={cls('records')}>📋 Records</Link>
        {isStaff && <Link to="/reports" className={cls('reports')}>📊 Reports</Link>}
        {isStaff && <Link to="/staff-home" className={cls('staff')}>🏠 Staff Home</Link>}
        <button type="button" className="btn-logout" onClick={logout}>Sign Out</button>
      </div>
    </nav>
  )
}