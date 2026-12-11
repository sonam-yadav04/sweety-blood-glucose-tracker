import { NavLink, useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';

function Navbar() {
  const navigate = useNavigate();

  function handleLogout() {
    localStorage.removeItem('token');
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar-brand">
        <span className="brand-dot" aria-hidden="true" />
        Sweety – Blood Glucose Tracker
      </div>

      <nav className="navbar-links" aria-label="Main navigation">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            isActive ? 'nav-link nav-link-active' : 'nav-link'
          }
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/readings"
          className={({ isActive }) =>
            isActive ? 'nav-link nav-link-active' : 'nav-link'
          }
        >
          Readings
        </NavLink>
        <NavLink
          to="/reports"
          className={({ isActive }) =>
            isActive ? 'nav-link nav-link-active' : 'nav-link'
          }
        >
          Reports
        </NavLink>
      </nav>

      <div className="navbar-actions">
        <ThemeToggle />
        <button type="button" className="btn-logout" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}

export default Navbar;
