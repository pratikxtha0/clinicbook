/**
 * @file src/components/ProtectedRoute.tsx
 * @description Role-Based Route Guard for ClinicBook
 * 
 * FOR BEGINNERS:
 * In React Router, a "Route Guard" wraps a protected page component:
 * 1. Unauthenticated Check: If the user is not logged in, redirect them to `/login`.
 * 2. Role Check (RBAC): If the user's role (e.g. 'patient') does not have clearance for the
 *    page (e.g. ['doctor'] or ['admin']), it renders the `<AccessDenied />` security screen.
 * 3. Authorized: If all checks pass, it renders the child dashboard component seamlessly!
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { AccessDenied } from './AccessDenied';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { profile, loading, user } = useAuth();
  const location = useLocation();

  // 1. Show loading state while checking authentication
  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-sm font-medium text-slate-500">Verifying role credentials...</p>
      </div>
    );
  }

  // 2. Check if user is logged in
  if (!profile && !user) {
    // Redirect to login page and preserve the attempted URL in state for post-login redirect
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Check if user's role is allowed
  const currentRole = profile?.role;
  if (allowedRoles && currentRole && !allowedRoles.includes(currentRole)) {
    return <AccessDenied requiredRoles={allowedRoles} />;
  }

  // 4. User is authenticated and authorized -> render dashboard
  return <>{children}</>;
};
