/**
 * @file src/components/Navbar.tsx
 * @description ClinicBook Navigation Bar with Dynamic Role-Based Access Badging
 * 
 * FOR BEGINNERS:
 * This component displays the top navigation bar:
 * - Highlights the user's current role (Patient / Doctor / Admin).
 * - Shows accessible dashboard links.
 * - Provides a quick demo role switcher for university testers and reviewers to test RBAC!
 */

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Activity, 
  Menu, 
  X, 
  User, 
  Stethoscope, 
  ShieldCheck, 
  Home as HomeIcon,
  LogIn,
  LogOut,
  Sparkles,
  Lock,
  ChevronDown,
  RotateCcw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { NotificationBell } from './NotificationBell';

export const Navbar: React.FC = () => {
  const { profile, signOut, demoLogin } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => location.pathname === path;

  // Determine badge styling based on user role
  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'doctor':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'admin':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setIsMobileMenuOpen(false);
    setIsRoleDropdownOpen(false);
    navigate('/');
  };

  const handleSwitchRole = (role: UserRole) => {
    demoLogin(role);
    setIsRoleDropdownOpen(false);
    setIsMobileMenuOpen(false);
    if (role === 'patient') navigate('/patient');
    else if (role === 'doctor') navigate('/doctor');
    else if (role === 'admin') navigate('/admin');
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* 1. BRAND LOGO */}
          <Link 
            to="/" 
            className="flex items-center gap-3 group transition-transform active:scale-95"
            id="brand-logo-link"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:bg-blue-700 transition-colors">
              <Activity className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base sm:text-lg text-slate-900 tracking-tight">ClinicBook</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 bg-blue-50 text-blue-700 rounded border border-blue-200/60">
                  Nepal
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">Centralized Healthcare Scheduling</p>
            </div>
          </Link>

          {/* 2. DESKTOP NAVIGATION LINKS WITH RBAC VISIBILITY */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
            <Link
              to="/"
              id="nav-link-home"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive('/')
                  ? 'bg-blue-50 text-blue-700 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <HomeIcon className="w-4 h-4" />
              <span>Home</span>
            </Link>

            {/* Patient Portal Link */}
            <Link
              to="/patient"
              id="nav-link-patient"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive('/patient')
                  ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <User className="w-4 h-4 text-blue-600" />
              <span>Patient Portal</span>
            </Link>

            {/* Doctor Dashboard Link */}
            <Link
              to="/doctor"
              id="nav-link-doctor"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive('/doctor')
                  ? 'bg-teal-50 text-teal-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <Stethoscope className="w-4 h-4 text-teal-600" />
              <span>Doctor Queue</span>
              {profile?.role !== 'doctor' && (
                <Lock className="w-3 h-3 text-slate-400 ml-0.5" title="Requires Doctor Role" />
              )}
            </Link>

            {/* Admin Desk Link */}
            <Link
              to="/admin"
              id="nav-link-admin"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive('/admin')
                  ? 'bg-indigo-50 text-indigo-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>Admin Desk</span>
              {profile?.role !== 'admin' && (
                <Lock className="w-3 h-3 text-slate-400 ml-0.5" title="Requires Admin Role" />
              )}
            </Link>
          </nav>

          {/* 3. RIGHT SIDE AUTH & DEMO ROLE SWITCHER */}
          <div className="hidden md:flex items-center gap-3">
            
            {/* Notification Bell with Dropdown Tray */}
            <NotificationBell />

            {/* Quick RBAC Role Switcher Pill for Evaluation */}
            <div className="relative">
              <button
                type="button"
                id="btn-switch-role-dropdown"
                onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors border border-slate-200"
                title="Switch test role"
              >
                <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                <span>Role: <strong className="capitalize">{profile?.role || 'Guest'}</strong></span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {isRoleDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 text-xs animate-in fade-in zoom-in-95">
                  <div className="px-3 py-1 font-bold text-[10px] text-slate-400 uppercase tracking-wider">
                    Switch Active Role
                  </div>
                  <button
                    onClick={() => handleSwitchRole('patient')}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 text-slate-700 hover:text-blue-700 flex items-center justify-between font-medium"
                  >
                    <span>Patient (Aarav Sharma)</span>
                    <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">PATIENT</span>
                  </button>
                  <button
                    onClick={() => handleSwitchRole('doctor')}
                    className="w-full text-left px-3 py-2 hover:bg-teal-50 text-slate-700 hover:text-teal-700 flex items-center justify-between font-medium"
                  >
                    <span>Doctor (Dr. Anjali)</span>
                    <span className="text-[10px] bg-teal-100 text-teal-700 px-1.5 py-0.5 rounded font-bold">DOCTOR</span>
                  </button>
                  <button
                    onClick={() => handleSwitchRole('admin')}
                    className="w-full text-left px-3 py-2 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 flex items-center justify-between font-medium"
                  >
                    <span>Clinic Admin</span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-bold">ADMIN</span>
                  </button>
                </div>
              )}
            </div>

            {/* Profile / Login */}
            {profile ? (
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-900 truncate max-w-[130px]">
                    {profile.full_name}
                  </div>
                  <span className={`text-[10px] font-bold uppercase px-1.5 py-0.2 rounded border ${getRoleBadge(profile.role)}`}>
                    {profile.role}
                  </span>
                </div>

                <button
                  onClick={handleSignOut}
                  id="desktop-logout-button"
                  className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-slate-200"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                id="desktop-login-button"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
            )}
          </div>

          {/* 4. MOBILE HAMBURGER BUTTON & NOTIFICATIONS */}
          <div className="flex md:hidden items-center gap-2">
            <NotificationBell />
            {profile && (
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${getRoleBadge(profile.role)}`}>
                {profile.role}
              </span>
            )}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              id="mobile-menu-toggle-btn"
              type="button"
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* 5. MOBILE MENU */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
          {profile && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-900">{profile.full_name}</div>
                <div className="text-[11px] text-slate-500">{profile.email}</div>
              </div>
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${getRoleBadge(profile.role)}`}>
                {profile.role}
              </span>
            </div>
          )}

          {/* Switch Role on Mobile */}
          <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Switch Test Role:</span>
            <div className="grid grid-cols-3 gap-1 text-xs">
              <button
                onClick={() => handleSwitchRole('patient')}
                className="py-1.5 px-2 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200 text-center"
              >
                Patient
              </button>
              <button
                onClick={() => handleSwitchRole('doctor')}
                className="py-1.5 px-2 rounded-lg bg-teal-50 text-teal-700 font-bold border border-teal-200 text-center"
              >
                Doctor
              </button>
              <button
                onClick={() => handleSwitchRole('admin')}
                className="py-1.5 px-2 rounded-lg bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 text-center"
              >
                Admin
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <Link
              to="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 font-medium"
            >
              <HomeIcon className="w-4 h-4 text-slate-400" />
              <span>Home</span>
            </Link>
            <Link
              to="/patient"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 font-medium"
            >
              <User className="w-4 h-4 text-blue-600" />
              <span>Patient Portal</span>
            </Link>
            <Link
              to="/doctor"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 font-medium"
            >
              <Stethoscope className="w-4 h-4 text-teal-600" />
              <span>Doctor Queue</span>
            </Link>
            <Link
              to="/admin"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 font-medium"
            >
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>Admin Desk</span>
            </Link>
          </div>

          <div className="pt-2 border-t border-slate-100">
            {profile ? (
              <button
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold text-xs border border-rose-200"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-xs shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>Login / Register</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
