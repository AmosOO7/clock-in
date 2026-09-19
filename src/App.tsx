import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoadingScreen from './components/LoadingScreen';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import OwnerDashboard from './pages/OwnerDashboard';
import OwnerWorkerDetail from './pages/OwnerWorkerDetail';
import WorkerDashboard from './pages/WorkerDashboard';
import NotFound from './pages/NotFound';

function HomeRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/auth" replace />;
  if (profile?.role === 'owner') return <Navigate to="/owner" replace />;
  if (profile?.role === 'worker') return <Navigate to="/worker" replace />;
  // Signed in but profile still loading — hold on the spinner
  return <LoadingScreen label="Loading profile…" />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/owner"
        element={
          <ProtectedRoute role="owner">
            <OwnerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/worker/:workerId"
        element={
          <ProtectedRoute role="owner">
            <OwnerWorkerDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/worker"
        element={
          <ProtectedRoute role="worker">
            <WorkerDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}