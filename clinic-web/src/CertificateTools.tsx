import { Link } from 'react-router-dom'
import BatchCertsPanel from './BatchCerts'
import ClinicNav from './components/ClinicNav'
import StateFilePanel from './RabiesSubmission'
import './Intake.css'

// Staff Home → Certificate Management: rabies certificates (left) and the state rabies file
// (right) side by side, each with its own dates and download. The state file's review table
// shows underneath, full width.
export default function CertificateTools() {
  return (
    <div className="intake">
      <ClinicNav active="certs" />
      <div className="records-main">
        <div className="records-head">
          <div>
            <Link to="/staff-home" className="cm-back">← Staff Home</Link>
            <div className="page-title">Certificate Management</div>
            <div className="bc-sub">Get the rabies certificates for a clinic, and the file Animal Control needs, from one page.</div>
          </div>
        </div>
        <div className="cm-grid">
          <BatchCertsPanel />
          <StateFilePanel />
        </div>
      </div>
    </div>
  )
}
