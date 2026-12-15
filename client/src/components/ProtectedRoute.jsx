import { Navigate, Outlet } from 'react-router-dom';
import { getToken } from '../services/api.js';
import Navbar from './Navbar.jsx';

// This only controls what is shown. The server checks the token on every mail request.
export default function ProtectedRoute() {
  if (!getToken()) return <Navigate to="/login" replace />;

  return (
    <>
      <Navbar />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
