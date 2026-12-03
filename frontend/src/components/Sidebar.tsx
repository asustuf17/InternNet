import { NavLink } from 'react-router-dom'
import Brand from './Brand'
export default function Sidebar() {
  return <aside className="sidebar">
    <div className="sidebar-brand"><Brand /></div>
    <div className="sidebar-label">WORKSPACE</div>
    <nav className="side-nav">
      <NavLink to="/" end><i className="bi bi-grid-1x2-fill" />Dashboard</NavLink>
      <NavLink to="/resources"><i className="bi bi-journals" />Resources</NavLink>
    </nav>
    <div className="sidebar-bottom">
      <div className="support-card"><div className="support-icon"><i className="bi bi-headset" /></div><strong>Need a hand?</strong><span>Reach out to the InternNet team.</span><a href="mailto:support@internnet.cv">Contact support <i className="bi bi-arrow-up-right" /></a></div>
      <div className="profile-mini"><div className="avatar">AS</div><div><strong>Aarav Sharma</strong><span>Intern account</span></div><button aria-label="Account options"><i className="bi bi-three-dots" /></button></div>
    </div>
  </aside>
}
