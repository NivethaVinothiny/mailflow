import { NavLink, useNavigate } from 'react-router-dom';
import { clearToken } from '../services/api.js';

export default function Navbar() {
  const navigate = useNavigate();

  function logout() {
    clearToken();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <span className="brand">MailFlow</span>
      <nav>
        <NavLink to="/compose">Compose Mail</NavLink>
        <NavLink to="/history">Email History</NavLink>
      </nav>
      <button type="button" className="button secondary" onClick={logout}>
        Log out
      </button>
    </header>
  );
}
