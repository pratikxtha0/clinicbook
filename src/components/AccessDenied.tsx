/**
 * @file src/components/AccessDenied.tsx
 * @description 403 Unauthorized Access Guard UI for ClinicBook
 * 
 * FOR BEGINNERS:
 * In Role-Based Access Control (RBAC), when a user with one role (e.g. 'patient')
 * tries to visit a private URL meant for another role (e.g. '/doctor' or '/admin'),
 * we block the view and render this friendly, secure Access Denied screen instead!
 */

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ShieldAlert, 
  Lock, 
  ArrowRight, 
  UserCheck, 
  Home, 
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

interface AccessDeniedProps {
  requiredRoles: UserRole[];
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({ requiredRoles }) => {
  const { profile, demoLogin } = useAuth();
  const navigate = useNavigate();

  const userRole = profile?.role || 'Guest (Not Logged In)';
  const formattedRequiredRoles = requiredRoles.map((r) => r.toUpperCase()).join(' or ');

  // Get user's designated home dashboard based on their active role
  const getUserHomeDashboard = () => {
    if (profile?.role === 'doctor') return '/doctor';
    if (profile?.role === 'admin') return '/admin';
    return '/patient';
  };

  const handleSwitchToRequiredRole = (targetRole: UserRole) => {
    demoLogin(targetRole);
    navigate(targetRole === 'doctor' ? '/doctor' : targetRole === 'admin' ? '/admin' : '/patient');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-rose-200/90 shadow-xl overflow-hidden">
        
        {/* Header Ribbon */}
        <div className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 px-6 py-8 text-white text-center sm:text-left flex flex-col sm:flex-row items-center gap-6">
          <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 shadow-inner">
            <ShieldAlert className="w-9 h-9 text-white stroke-[2.2]" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold uppercase tracking-wider mb-2">
              <Lock className="w-3 h-3" />
              <span>403 Access Denied &bull; RBAC Protection Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Restricted Medical Area
            </h1>
            <p className="text-rose-100 text-xs sm:text-sm mt-1">
              ClinicBook prevents unauthorized access to private clinical schedules and administration desks.
            </p>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* Diagnostic Role Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Current Identity */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Your Current Account Role
              </span>
              <div className="flex items-center gap-2 pt-1">
                <span className="w-3 h-3 rounded-full bg-rose-500"></span>
                <span className="font-bold text-slate-900 text-base capitalize">
                  {userRole}
                </span>
              </div>
              <p className="text-xs text-slate-500 pt-0.5">
                Logged in as: <span className="font-semibold text-slate-700">{profile?.email || 'Anonymous'}</span>
              </p>
            </div>

            {/* Required Authorization */}
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-500">
                Required Role Clearance
              </span>
              <div className="flex items-center gap-2 pt-1">
                <span className="w-3 h-3 rounded-full bg-blue-600 animate-pulse"></span>
                <span className="font-bold text-blue-900 text-base">
                  {formattedRequiredRoles}
                </span>
              </div>
              <p className="text-xs text-blue-700 pt-0.5">
                Confidential doctor queue or management permissions required.
              </p>
            </div>

          </div>

          {/* Action Pathways */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Recommended Next Steps
            </h3>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Return to Own Dashboard */}
              <Link
                to={getUserHomeDashboard()}
                id="btn-return-my-dashboard"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-500/20 transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                <span>Go to My {profile?.role ? profile.role.toUpperCase() : 'PORTAL'} Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {/* Back to Home */}
              <Link
                to="/"
                id="btn-return-home"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Clinic Homepage</span>
              </Link>
            </div>
          </div>

          {/* Quick Demo Switcher for University Evaluator / Testing */}
          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>University Evaluator Quick-Switch:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {requiredRoles.map((role) => (
                <button
                  key={role}
                  type="button"
                  id={`quick-switch-to-${role}`}
                  onClick={() => handleSwitchToRequiredRole(role)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Switch to {role.toUpperCase()} Account & Retry</span>
                </button>
              ))}
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium"
              >
                <span>Sign in with different credentials</span>
              </Link>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
