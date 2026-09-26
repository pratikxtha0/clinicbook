/**
 * @file src/App.tsx
 * @description Main Application Entry with Strict Role-Based Protected Routes
 * 
 * FOR BEGINNERS:
 * In React, `react-router-dom` handles multi-page navigation without reloading the entire website:
 * - `<BrowserRouter>` wraps the whole app to enable URL routing.
 * - `<AuthProvider>` supplies user identity and active roles across all pages.
 * - `<ProtectedRoute allowedRoles={[...]}>` acts as a security checkpoint for each role,
 *   preventing unauthorized users from viewing confidential queues or admin dashboards!
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

// 1. Import Global Authentication Provider
import { AuthProvider } from './context/AuthContext';

// 2. Import Role-Based Route Guard
import { ProtectedRoute } from './components/ProtectedRoute';

// 3. Import Navigation Bar
import { Navbar } from './components/Navbar';

// 4. Import Page Components from src/pages/
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { PatientDashboard } from './pages/PatientDashboard';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { AdminDashboard } from './pages/AdminDashboard';

// 5. Fallback 404 Not Found Page
const NotFound: React.FC = () => (
  <div className="max-w-md mx-auto py-16 px-4 text-center space-y-4">
    <div className="text-6xl font-extrabold text-blue-600">404</div>
    <h2 className="text-xl font-bold text-slate-900">Page Not Found</h2>
    <p className="text-sm text-slate-500">
      The requested clinic portal page does not exist or has been moved.
    </p>
    <Link
      to="/"
      className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors"
    >
      Return to Home
    </Link>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* Outer Application Layout Container */}
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
          
          {/* Persistent Sticky Navbar */}
          <Navbar />

          {/* Dynamic Page Content Area */}
          <main className="flex-1">
            <Routes>
              {/* 1. Public Home Landing Page */}
              <Route path="/" element={<Home />} />

              {/* 2. Authentication Portal (Login / Register / Role Switching) */}
              <Route path="/login" element={<Login />} />

              {/* 3. Protected Role: Patient Appointment Booking Portal */}
              <Route
                path="/patient"
                element={
                  <ProtectedRoute allowedRoles={['patient', 'admin']}>
                    <PatientDashboard />
                  </ProtectedRoute>
                }
              />

              {/* 4. Protected Role: Doctor Daily Queue & Schedule */}
              <Route
                path="/doctor"
                element={
                  <ProtectedRoute allowedRoles={['doctor']}>
                    <DoctorDashboard />
                  </ProtectedRoute>
                }
              />

              {/* 5. Protected Role: Clinic Administrator Management Desk */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* 6. Catch-all 404 Page */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>

          {/* Global ClinicBook Footer */}
          <footer className="bg-white border-t border-slate-200 py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <div>
                &copy; {new Date().getFullYear()} <span className="font-semibold text-slate-700">ClinicBook Nepal</span> &bull; Centralized Healthcare Scheduling System
              </div>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  RBAC Active
                </span>
                <span>Kathmandu &bull; Pokhara &bull; Chitwan</span>
              </div>
            </div>
          </footer>

        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
