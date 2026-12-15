import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ComposeMail from './pages/ComposeMail.jsx';
import EmailHistory from './pages/EmailHistory.jsx';
import Login from './pages/Login.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/compose" element={<ComposeMail />} />
        <Route path="/history" element={<EmailHistory />} />
      </Route>
      <Route path="*" element={<Navigate to="/compose" replace />} />
    </Routes>
  );
}
