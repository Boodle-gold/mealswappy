import { NavLink } from 'react-router-dom';

export default function Navbar() {
  return (
    <nav className="bottom-nav">
      <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''} id="nav-dashboard">
        <span className="nav-icon"></span>
        Swaps
      </NavLink>
      <NavLink to="/scanner" className={({ isActive }) => isActive ? 'active' : ''} id="nav-scanner">
        <span className="nav-icon"></span>
        Scanner
      </NavLink>
    </nav>
  );
}
