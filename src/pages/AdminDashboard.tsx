/**
 * @file src/pages/AdminDashboard.tsx
 * @description Centralized Clinic Administration Desk & Master Scheduler
 * 
 * FOR BEGINNERS:
 * This component is strictly protected for users with role='admin'.
 * It provides clinic administrators with:
 * 1. Global appointment overview across all doctors and departments.
 * 2. Doctor roster onboarding (registering new doctors, setting consultation fees).
 * 3. Real-time RBAC Security & Audit logs demonstrating how role barriers protect patient privacy.
 */

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Calendar, 
  Stethoscope, 
  Banknote, 
  Plus, 
  Search, 
  Filter, 
  Lock, 
  CheckCircle2, 
  X, 
  AlertCircle,
  Eye,
  Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Doctor, Appointment, AppointmentStatus } from '../types';
import { 
  getAllAppointments, 
  getDoctors, 
  addDoctor, 
  updateAppointmentStatus 
} from '../services/appointmentService';

export const AdminDashboard: React.FC = () => {
  const { profile } = useAuth();

  const [activeTab, setActiveTab] = useState<'appointments' | 'doctors' | 'rbac-logs'>('appointments');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDoctorFilter, setSelectedDoctorFilter] = useState<string>('all');

  // Add Doctor Modal
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState<boolean>(false);
  const [docName, setDocName] = useState<string>('');
  const [docEmail, setDocEmail] = useState<string>('');
  const [docPhone, setDocPhone] = useState<string>('');
  const [docSpecialty, setDocSpecialty] = useState<string>('General Physician');
  const [docExp, setDocExp] = useState<number>(5);
  const [docFee, setDocFee] = useState<number>(700);
  const [docBio, setDocBio] = useState<string>('');
  const [docRoom, setDocRoom] = useState<string>('OPD Room 104');
  const [addDocSuccess, setAddDocSuccess] = useState<boolean>(false);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    setIsLoading(true);
    try {
      const [apts, docs] = await Promise.all([
        getAllAppointments(),
        getDoctors(),
      ]);
      setAppointments(apts);
      setDoctors(docs);
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: AppointmentStatus) => {
    await updateAppointmentStatus(id, status);
    await loadAdminData();
  };

  const handleAddDoctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName || !docEmail) return;

    await addDoctor({
      fullName: docName,
      email: docEmail,
      phone: docPhone,
      specialization: docSpecialty,
      experience: Number(docExp),
      consultationFee: Number(docFee),
      bio: docBio || `Consultant ${docSpecialty} at Kathmandu Clinic.`,
      opdRoom: docRoom,
    });

    setAddDocSuccess(true);
    setTimeout(() => {
      setIsAddDocModalOpen(false);
      setAddDocSuccess(false);
      // Reset form
      setDocName('');
      setDocEmail('');
      setDocPhone('');
      setDocBio('');
      loadAdminData();
    }, 1200);
  };

  // Metrics
  const totalAppointments = appointments.length;
  const activeConfirmedAppointments = appointments.filter((a) => a.status === 'confirmed').length;
  const totalRevenueNpr = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + (a.doctor?.consultation_fee || 700), 0);

  // Filtered appointments
  const filteredAppointments = appointments.filter((apt) => {
    const matchesSearch =
      apt.patient?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.doctor?.profile?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.symptoms?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDoctor = selectedDoctorFilter === 'all' || apt.doctor_id === selectedDoctorFilter;
    return matchesSearch && matchesDoctor;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* 1. ADMIN HEADER */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xl shrink-0 border border-indigo-200">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-1">
              <Lock className="w-3 h-3" />
              <span>Clinic Administration &bull; Level 3 RBAC Clearance</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Admin Management Desk
            </h1>
            <p className="text-xs text-slate-500">
              Logged in as: <span className="font-semibold text-slate-700">{profile?.email || 'admin@clinicbook.np'}</span>
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-xl self-start md:self-auto shrink-0 flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'appointments'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Master Schedule ({appointments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('doctors')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'doctors'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Doctor Roster ({doctors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rbac-logs')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'rbac-logs'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            RBAC Security Log
          </button>
        </div>
      </div>

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Appointments
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-extrabold text-slate-900">{totalAppointments}</span>
            <span className="text-xs text-slate-500">Bookings</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-blue-200 bg-blue-50/20 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            Active Confirmed
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-extrabold text-blue-700">{activeConfirmedAppointments}</span>
            <span className="text-xs text-blue-600 font-semibold">In Pipeline</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Active Doctors
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-extrabold text-slate-900">{doctors.length}</span>
            <span className="text-xs text-slate-500">Consultants</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-emerald-200 bg-emerald-50/20 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Est. OPD Throughput
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-extrabold text-emerald-700">रु {totalRevenueNpr}</span>
            <span className="text-xs text-emerald-600 font-semibold">NPR</span>
          </div>
        </div>
      </div>

      {/* 3. TAB 1: MASTER SCHEDULE */}
      {activeTab === 'appointments' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Clinic-Wide Master Schedule</h2>
              <p className="text-xs text-slate-500">View and oversee all bookings across all medical branches</p>
            </div>

            {/* Filter controls */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search patient, doctor, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <select
                value={selectedDoctorFilter}
                onChange={(e) => setSelectedDoctorFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.profile?.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Master Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[10px] border-y border-slate-200">
                <tr>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Assigned Doctor</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Fee (NPR)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      <div>{apt.patient?.full_name || 'Walk-in Patient'}</div>
                      <div className="text-[11px] text-slate-400 font-normal">{apt.patient?.phone || apt.patient?.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{apt.doctor?.profile?.full_name || 'Dr. Specialist'}</div>
                      <div className="text-[11px] text-indigo-600">{apt.doctor?.specialization}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-800">{apt.appointment_date}</div>
                      <div className="text-[11px] text-blue-600 font-semibold">{apt.slot_time}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-700">
                      रु {apt.doctor?.consultation_fee || 600}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                          apt.status === 'confirmed'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : apt.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {apt.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1">
                      {apt.status !== 'completed' && (
                        <button
                          onClick={() => handleUpdateStatus(apt.id, 'completed')}
                          className="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded border border-emerald-200 font-semibold text-[11px]"
                        >
                          Complete
                        </button>
                      )}
                      {apt.status !== 'cancelled' && (
                        <button
                          onClick={() => handleUpdateStatus(apt.id, 'cancelled')}
                          className="px-2 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded border border-rose-200 font-semibold text-[11px]"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* 4. TAB 2: DOCTOR ROSTER MANAGEMENT */}
      {activeTab === 'doctors' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Clinic Doctors Roster</h2>
              <p className="text-xs text-slate-500">Manage specialist physicians, OPD room allocations, and fees</p>
            </div>

            <button
              onClick={() => setIsAddDocModalOpen(true)}
              id="btn-add-new-doctor"
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ Register New Doctor</span>
            </button>
          </div>

          {/* Doctors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {doctors.map((doc) => (
              <div key={doc.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{doc.profile?.full_name}</h3>
                    <p className="text-xs text-indigo-600 font-semibold">{doc.specialization}</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    रु {doc.consultation_fee}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">{doc.bio}</p>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{doc.opd_room || 'OPD Room 101'}</span>
                  <span>{doc.experience}+ Yrs Exp</span>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* 5. TAB 3: RBAC SECURITY AUDIT LOG */}
      {activeTab === 'rbac-logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">Role-Based Access Control (RBAC) Security Architecture</h2>
            <p className="text-xs text-slate-500">System policies preventing medical data leakage and unauthorized route escalation</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Patient Role Rule */}
            <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                <span>Role: Patient</span>
              </div>
              <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
                <li>Authorized Route: <code className="text-blue-700 font-bold">/patient</code></li>
                <li>Can browse active doctors and reserve 30-min OPD slots.</li>
                <li>Can only access and view their own appointments (Row-Level Security).</li>
                <li><strong className="text-rose-600">Blocked:</strong> Cannot view doctor queue or admin panel.</li>
              </ul>
            </div>

            {/* Doctor Role Rule */}
            <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200 space-y-2">
              <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600"></span>
                <span>Role: Doctor</span>
              </div>
              <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
                <li>Authorized Route: <code className="text-teal-700 font-bold">/doctor</code></li>
                <li>Can view scheduled patients assigned to their OPD queue.</li>
                <li>Can update consultation statuses to 'Completed' and record patient symptoms.</li>
                <li><strong className="text-rose-600">Blocked:</strong> Cannot access clinic financial settings or admin desks.</li>
              </ul>
            </div>

            {/* Admin Role Rule */}
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2">
              <div className="flex items-center gap-2 text-indigo-900 font-bold text-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                <span>Role: Admin</span>
              </div>
              <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
                <li>Authorized Route: <code className="text-indigo-700 font-bold">/admin</code></li>
                <li>Master clinic schedule access across all physicians.</li>
                <li>Can onboard new physicians, configure consultation pricing (NPR), and audit access logs.</li>
                <li>Full administrative oversight.</li>
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <span className="font-bold text-slate-800 block">Automated Route Guard (`ProtectedRoute.tsx`):</span>
            <p>
              Any attempt by a standard patient or unauthenticated guest to access <code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800 font-mono">/doctor</code> or <code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800 font-mono">/admin</code> triggers an instantaneous 403 Forbidden interceptor, completely shielding medical records from unauthorized tampering.
            </p>
          </div>
        </div>
      )}

      {/* 6. ADD DOCTOR MODAL */}
      {isAddDocModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-6 animate-in fade-in zoom-in-95">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">Onboard New Doctor</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddDocModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addDocSuccess ? (
              <div className="text-center py-6 space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="text-base font-bold text-slate-900">Doctor Registered!</h4>
                <p className="text-xs text-slate-500">The doctor is now available for patient bookings.</p>
              </div>
            ) : (
              <form onSubmit={handleAddDoctorSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Pratik Shrestha"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      placeholder="doctor@clinicbook.np"
                      value={docEmail}
                      onChange={(e) => setDocEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="text"
                      placeholder="+977-9800000000"
                      value={docPhone}
                      onChange={(e) => setDocPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Specialization</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Neurologist, ENT"
                      value={docSpecialty}
                      onChange={(e) => setDocSpecialty(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Consultation Fee (रु NPR)</label>
                    <input
                      type="number"
                      required
                      min={100}
                      value={docFee}
                      onChange={(e) => setDocFee(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Years of Experience</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={docExp}
                      onChange={(e) => setDocExp(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">OPD Room Number</label>
                    <input
                      type="text"
                      placeholder="OPD Room 201"
                      value={docRoom}
                      onChange={(e) => setDocRoom(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bio / Qualifications</label>
                  <textarea
                    rows={2}
                    placeholder="Short summary of medical background and clinical focus..."
                    value={docBio}
                    onChange={(e) => setDocBio(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors"
                >
                  Save & Register Doctor
                </button>
              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
};
