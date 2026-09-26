/**
 * @file src/pages/Home.tsx
 * @description ClinicBook Landing Page & Project Overview
 * 
 * FOR BEGINNERS:
 * This is the public homepage of ClinicBook for our local clinic in Nepal.
 * It introduces patients to the online booking portal, showcases clinic specialties,
 * highlights how automated slot booking eliminates manual register queues, and provides
 * quick links to the Patient, Doctor, and Admin portals.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { 
  CalendarCheck, 
  Clock, 
  Shield, 
  UserCheck, 
  HeartHandshake, 
  ArrowRight,
  Sparkles,
  MapPin,
  Phone,
  CheckCircle2,
  Stethoscope
} from 'lucide-react';

export const Home: React.FC = () => {
  return (
    <div className="space-y-12 pb-16">
      
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/80 via-white to-slate-50 pt-12 pb-16 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Hero Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Digitized Healthcare Scheduling &bull; Nepal</span>
              </div>
              
              <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Smart, Centralized <br className="hidden sm:inline" />
                <span className="text-blue-600">Clinic Scheduling</span> for Nepal
              </h1>
              
              <p className="text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                ClinicBook replaces slow, error-prone manual paper registers with an automated,
                real-time slot reservation system. Connect patients with specialized doctors
                and eliminate double bookings effortlessly.
              </p>

              {/* Action Call-to-Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Link
                  to="/patient"
                  id="hero-book-appointment-btn"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base shadow-lg shadow-blue-500/25 transition-all transform hover:-translate-y-0.5"
                >
                  <CalendarCheck className="w-5 h-5" />
                  <span>Book an Appointment</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>

                <Link
                  to="/login"
                  id="hero-login-btn"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-base border border-slate-300 shadow-xs transition-all"
                >
                  <UserCheck className="w-5 h-5 text-slate-500" />
                  <span>Staff & Doctor Portal</span>
                </Link>
              </div>

              {/* Trust Indicators */}
              <div className="pt-6 border-t border-slate-200/80 grid grid-cols-3 gap-4 text-center lg:text-left">
                <div>
                  <div className="text-2xl font-bold text-slate-900">0 min</div>
                  <div className="text-xs text-slate-500">Double Booking Risk</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-600">100%</div>
                  <div className="text-xs text-slate-500">Digital Queue</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900">24/7</div>
                  <div className="text-xs text-slate-500">Online Access</div>
                </div>
              </div>

            </div>

            {/* Hero Right Visual Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6 sm:p-8 space-y-6 relative">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Community Health Center</h3>
                      <p className="text-xs text-slate-500">Bagmati Province, Nepal</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Live Status
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Three Role-Based Dashboards
                  </div>

                  {/* Patient role */}
                  <Link 
                    to="/patient"
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/70 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">Patient Dashboard</h4>
                        <span className="text-xs text-blue-600 font-medium group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">Search doctors, view availability, and book verified time slots.</p>
                    </div>
                  </Link>

                  {/* Doctor role */}
                  <Link 
                    to="/doctor"
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-teal-50/60 border border-slate-200/70 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-900 group-hover:text-teal-700">Doctor Schedule</h4>
                        <span className="text-xs text-teal-600 font-medium group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">View real-time patient queue, manage consultation logs, and confirm appointments.</p>
                    </div>
                  </Link>

                  {/* Admin role */}
                  <Link 
                    to="/admin"
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/70 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">Admin Desk</h4>
                        <span className="text-xs text-indigo-600 font-medium group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">Manage doctor roster, clinic departments, and monitor scheduling analytics.</p>
                    </div>
                  </Link>
                </div>

                <div className="text-center pt-2">
                  <p className="text-xs text-slate-400">
                    Built for Nepal Healthcare &bull; University Capstone Project
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. CORE SYSTEM PILLARS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Why ClinicBook Solves Traditional Clinic Bottlenecks
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Designed specifically to modernize reception desks in polyclinics and community hospitals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Card 1 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Zero Double Bookings</h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Every slot is tied to a specific doctor and timestamp in PostgreSQL. Once booked, it instantly locks out conflicting reservations.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-500">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Real-time slot locking</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Automated slot release on cancellation</li>
            </ul>
          </div>

          {/* Card 2 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Digital Patient Register</h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Patients can view doctor specializations, consultation fees in NPR (रु), and track their appointment history digitally.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-500">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Transparent fee structure</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Instant digital booking pass</li>
            </ul>
          </div>

          {/* Card 3 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Role-Based Security</h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Supabase Auth and PostgreSQL row-level policies ensure patients only see their data while staff manage schedules safely.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-500">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Granular access rules</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Reliable cloud persistence</li>
            </ul>
          </div>

        </div>
      </section>

      {/* 3. CLINIC CONTACT INFO FOOTER BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-xl font-bold">Kathmandu Central Health & Polyclinic</h3>
            <p className="text-slate-400 text-sm flex items-center justify-center md:justify-start gap-4 flex-wrap">
              <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-blue-400" /> New Baneshwor, Kathmandu, Nepal</span>
              <span className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-blue-400" /> +977-1-4498765</span>
            </p>
          </div>
          <Link
            to="/patient"
            id="footer-get-started-btn"
            className="px-6 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-semibold text-sm transition-colors shrink-0"
          >
            Start Scheduling Now
          </Link>
        </div>
      </section>

    </div>
  );
};
