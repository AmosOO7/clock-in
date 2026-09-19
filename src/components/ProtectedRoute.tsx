import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from './LoadingScreen';
import type { Role } from '../types';

interface Props {
  role: Role;
  children: ReactNode;
}

export default function ProtectedRoute({ role, children }: Props) {
  const { user, profile, loading, addingWorker } = useAuth();

  if (loading || addingWorker) {
    return <LoadingScreen label={addingWorker ? 'Creating worker account…' : 'Loading…'} />;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  if (!profile) {
    // Signed in but the profile is still resolving - hold on the spinner
    return <LoadingScreen label="Loading profile…" />;
  }
  if (profile.role !== role) {
    return <Navigate to={profile.role === 'owner' ? '/owner' : '/worker'} replace />;
  }
  return <>{children}</>;
}