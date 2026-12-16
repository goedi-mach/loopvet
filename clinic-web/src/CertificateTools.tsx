import { Link } from 'react-router-dom'
import ClinicNav from './components/ClinicNav'
import './Intake.css'

// Staff Home → Certificate Management: everything to do with rabies certificates in one place
export default function CertificateTools() {
  return (
    <div className="intake">
      <ClinicNav active="certs" />
      <div className="records-main">
        <div className="records-head">
          <div>
            <div className="page-title">📄 Certificate Management</div>
            <div className="bc-sub">Rabies certificates and the state rabies vaccination file.</div>
          </div>
        </div>
        <div className="sh-tiles">
          <Link to="/tools/batch-certs" className="sh-tile">
            <div className="sh-tile-icon">🗂️</div>
            <div className="sh-tile-label">Batch Certificates</div>
            <div className="sh-tile-sub">Download all rabies certificates from a clinic date</div>
          </Link>
          <Link to="/tools/rabies-submission" className="sh-tile">
            <div className="sh-tile-icon">🏛️</div>
            <div className="sh-tile-label">State Rabies File</div>
            <div className="sh-tile-sub">Rabies vaccines in the state’s electronic format</div>
          </Link>
        </div>
      </div>
    </div>
  )
}
