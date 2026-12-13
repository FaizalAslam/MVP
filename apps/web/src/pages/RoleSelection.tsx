import { RoleIcon } from '../components/RoleIcon';
import { UcMark } from '../components/UcHeader';

/** Layout and copy adapted from uploaded provider/1._pro_role_selection/code.html. */
export function RoleSelection() {
  return <main id="main" className="role-main">
    <div className="role-content">
      <div className="role-intro">
        <UcMark large />
        <h1>Choose how you want to continue</h1>
        <p>Select your portal to book home services or manage assigned customer appointments.</p>
      </div>
      <div className="role-grid">
        <a href="/customer/login" className="role-card">
          <div>
            <span className="role-icon"><RoleIcon /></span>
            <h2>Customer — Log in / Sign up</h2>
            <p>Book home services, track live arrival updates, and manage your orders.</p>
          </div>
          <span className="role-cta">Continue as customer <span aria-hidden="true">→</span></span>
        </a>
        <a href="/professional/login" className="role-card role-card-pro">
          <div>
            <span className="role-icon"><RoleIcon professional /></span>
            <h2>Service professional — Log in</h2>
            <p>View assigned bookings, confirm arrival times, and update customers in real time.</p>
          </div>
          <span className="role-cta">Go to Pro login <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </div>
  </main>;
}
