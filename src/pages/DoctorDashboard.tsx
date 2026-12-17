/**
 * @file src/pages/DoctorDashboard.tsx
 * @description Doctor Daily OPD Schedule & Consultation Queue
 * 
 * FOR BEGINNERS:
 * This component is protected for users with role='doctor'.
 * - Doctors view their scheduled patients for today and upcoming dates.
 * - They can change the consultation status (e.g. from 'confirmed' to 'completed').
 * - They can review patient symptoms and manage their daily OPD flow.
 */

import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  Phone, 
  FileText, 
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Activity,
  MapPin,
  X,
  ShieldAlert,
  Mail
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Appointment, AppointmentStatus, CancellationEmailReceipt, Doctor } from '../types';
import { 
  getAppointmentsByDoctor, 
  getDoctors,
  updateAppointmentStatus, 
  cancelAppointment 
} from '../services/appointmentService';
import { getTodayDateString } from '../data/mockData';
import { checkCancellationEligibility } from '../utils/cancellationPolicy';
import { CancelAppointmentModal } from '../components/CancelAppointmentModal';
import { EmailPreviewModal } from '../components/EmailPreviewModal';
import { getCancellationEmailsByAppointmentId } from '../services/emailService';

export const DoctorDashboard: React.FC = () => {
  const { profile } = useAuth();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctorProfile, setDoctorProfile] = useState<Doctor | null>(null);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedAppointmentForNotes, setSelectedAppointmentForNotes] = useState<Appointment | null>(null);

  // Cancellation Modal & Feedback
  const [appointmentToCancel, setAppointmentToCancel] = useState<Appointment | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [doctorToast, setDoctorToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewEmailModalOpen, setPreviewEmailModalOpen] = useState<boolean>(false);
  const [selectedReceipts, setSelectedReceipts] = useState<{
    patientReceipt: CancellationEmailReceipt | null;
    doctorReceipt: CancellationEmailReceipt | null;
  }>({ patientReceipt: null, doctorReceipt: null });

  const handleViewCancellationEmail = (appointmentId: string) => {
    const receipts = getCancellationEmailsByAppointmentId(appointmentId);
    const pat = receipts.find((r) => r.recipient_role === 'patient') || null;
    const doc = receipts.find((r) => r.recipient_role === 'doctor') || null;
    setSelectedReceipts({ patientReceipt: pat, doctorReceipt: doc });
    setPreviewEmailModalOpen(true);
  };

  useEffect(() => {
    loadDoctorAppointments();
  }, [profile]);

  const loadDoctorAppointments = async () => {
    setIsLoading(true);
    try {
      const doctorId = profile?.id || 'doc-001';
      const [data, allDocs] = await Promise.all([
        getAppointmentsByDoctor(doctorId, profile?.email),
        getDoctors(),
      ]);
      setAppointments(data);

      const cleanEmail = (profile?.email || '').trim().toLowerCase();
      const matchedDoc = allDocs.find(
        (d) =>
          d.id === doctorId ||
          d.profile_id === doctorId ||
          d.profile?.id === doctorId ||
          (cleanEmail && d.profile?.email?.trim().toLowerCase() === cleanEmail) ||
          (doctorId.includes('001') && d.id === 'doc-001')
      );
      if (matchedDoc) {
        setDoctorProfile(matchedDoc);
      }
    } catch (err) {
      console.error('Failed to load doctor appointments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (appointmentId: string, newStatus: AppointmentStatus) => {
    if (newStatus === 'cancelled') {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (apt) {
        handleInitiateCancel(apt);
        return;
      }
    }
    await updateAppointmentStatus(appointmentId, newStatus);
    await loadDoctorAppointments();
  };

  const handleInitiateCancel = (apt: Appointment) => {
    setAppointmentToCancel(apt);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancelAppointment = async (appointmentId: string, reason: string) => {
    if (!profile) return;
    const result = await cancelAppointment(
      appointmentId,
      { id: profile.id, name: profile.full_name || 'Dr. Consultant', role: 'doctor' },
      reason
    );

    if (!result.success) {
      setDoctorToast({
        type: 'error',
        message: result.error || 'Failed to cancel appointment.',
      });
    } else {
      setDoctorToast({
        type: 'success',
        message: 'Appointment cancelled. Official cancellation notice was sent to both verified email accounts (doctor & patient), and the slot has been reopened.',
      });
      await loadDoctorAppointments();
    }
  };

  // Filter appointments
  const filteredAppointments = appointments.filter((apt) => {
    const matchesDate = !selectedDateFilter || apt.appointment_date === selectedDateFilter;
    const matchesStatus = statusFilter === 'all' || apt.status === statusFilter;
    return matchesDate && matchesStatus;
  });

  // Calculate quick metrics for doctor
  const todayDate = getTodayDateString(0);
  const todayAppointments = appointments.filter((a) => a.appointment_date === todayDate && a.status !== 'cancelled');
  const completedToday = todayAppointments.filter((a) => a.status === 'completed').length;
  const pendingToday = todayAppointments.filter((a) => a.status === 'confirmed' || a.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Toast Notice Banner */}
      {doctorToast && (
        <div className={`p-4 rounded-2xl flex items-start justify-between gap-3 border shadow-xs ${
          doctorToast.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}>
          <div className="flex items-center gap-3">
            {doctorToast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="text-xs sm:text-sm font-medium">{doctorToast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setDoctorToast(null)}
            className="p-1 rounded-lg hover:bg-slate-200/50 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Cancellation Alerts Section for Doctor */}
      {appointments.filter((a) => a.status === 'cancelled').length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-900 space-y-2">
          <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-amber-950">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Schedule Cancellation Alerts ({appointments.filter((a) => a.status === 'cancelled').length})</span>
            <span className="text-[10px] bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full font-semibold">
              Auto-Synchronized
            </span>
          </div>
          <p className="text-xs text-amber-800">
            Patients or clinic reception who cancelled slots with at least 2 hours advance notice have their slot auto-reopened in your roster.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {appointments.filter((a) => a.status === 'cancelled').slice(0, 4).map((ca) => (
              <div
                key={ca.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-amber-200 rounded-xl text-xs text-slate-800 shadow-2xs"
              >
                <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span className="font-semibold text-slate-900">{ca.patient?.full_name || 'Patient'}</span>
                <span className="text-slate-400">&bull;</span>
                <span className="text-slate-600 font-medium">{ca.appointment_date} @ {ca.slot_time}</span>
                {ca.cancellation_reason && (
                  <span className="text-slate-500 text-[11px] italic max-w-[200px] truncate" title={ca.cancellation_reason}>
                    "{ca.cancellation_reason}"
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. DOCTOR WELCOME BANNER */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-xl shrink-0 border border-teal-200">
            <Stethoscope className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200 mb-1">
              <span>Doctor OPD Portal &bull; Medical Access Clear</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {doctorProfile?.profile?.full_name || profile?.full_name || 'Dr. Medical Consultant'}
            </h1>
            <p className="text-xs text-slate-500">
              Department of {doctorProfile?.specialization || 'Outpatient Care'} &bull; {doctorProfile?.opd_room || 'Kathmandu Polyclinic OPD'}
            </p>
          </div>
        </div>

        {/* Quick Refresh */}
        <button
          onClick={loadDoctorAppointments}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors self-start md:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total OPD Queue Today
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-extrabold text-slate-900">{todayAppointments.length}</span>
            <span className="text-xs text-slate-500">Patients</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-teal-200 bg-teal-50/20 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
            Pending In-Queue
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-extrabold text-teal-700">{pendingToday}</span>
            <span className="text-xs text-teal-600 font-semibold">Waiting</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-emerald-200 bg-emerald-50/20 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Completed Consultations
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-3xl font-extrabold text-emerald-700">{completedToday}</span>
            <span className="text-xs text-emerald-600 font-semibold">Done</span>
          </div>
        </div>
      </div>

      {/* 3. OPD QUEUE & APPOINTMENTS TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
        
        {/* Filters Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">OPD Patient Consultations</h2>
            <p className="text-xs text-slate-500">Live patient queue and clinical notes</p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Date filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Date:</span>
              <select
                value={selectedDateFilter}
                onChange={(e) => setSelectedDateFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white focus:ring-2 focus:ring-teal-500"
              >
                <option value="">All Dates</option>
                <option value={getTodayDateString(0)}>Today ({getTodayDateString(0)})</option>
                <option value={getTodayDateString(1)}>Tomorrow ({getTodayDateString(1)})</option>
                <option value={getTodayDateString(2)}>In 2 Days ({getTodayDateString(2)})</option>
              </select>
            </div>

            {/* Status filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white focus:ring-2 focus:ring-teal-500"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed / Waiting</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {/* Appointment Queue List */}
        {filteredAppointments.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">No appointments found for the selected filter.</p>
            <p className="text-xs text-slate-400">All caught up with consultations!</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredAppointments.map((apt) => (
              <div
                key={apt.id}
                id={`doctor-queue-item-${apt.id}`}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 px-3 rounded-xl transition-colors"
              >
                <div className="flex items-start gap-4">
                  {/* Slot Time Pill */}
                  <div className="px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-center shrink-0">
                    <span className="text-[10px] uppercase font-bold block text-teal-600">Slot</span>
                    <span className="font-extrabold text-xs sm:text-sm">{apt.slot_time}</span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                        {apt.patient?.full_name || 'Walk-in Patient'}
                      </h4>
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
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {apt.appointment_date}
                      </span>
                      {apt.patient?.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {apt.patient.phone}
                        </span>
                      )}
                    </div>

                    {apt.symptoms && (
                      <p className="text-xs text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md inline-block mt-1">
                        <span className="font-semibold text-slate-900">Chief Complaint:</span> {apt.symptoms}
                      </p>
                    )}
                  </div>
                </div>

                {/* Doctor Action Buttons */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(apt.id, 'completed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Mark Completed</span>
                    </button>
                  )}

                  {apt.status === 'completed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Consultation Done</span>
                    </span>
                  )}

                  {apt.status === 'cancelled' && (
                    <div className="text-right flex flex-col items-end gap-1">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                        <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        <span>Cancelled</span>
                      </span>
                      {apt.cancelled_by_name && (
                        <span className="block text-[10px] text-slate-400">
                          By {apt.cancelled_by_name} ({apt.cancelled_by_role})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleViewCancellationEmail(apt.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold"
                      >
                        <Mail className="w-3 h-3" />
                        <span>View Email Notice</span>
                      </button>
                    </div>
                  )}

                  {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                    <button
                      type="button"
                      id={`btn-doctor-cancel-${apt.id}`}
                      onClick={() => handleInitiateCancel(apt)}
                      className="inline-flex items-center gap-1 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors text-xs font-medium"
                      title="Cancel Consultation Slot"
                    >
                      <XCircle className="w-4 h-4" />
                      <span className="hidden sm:inline">Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Cancellation Modal for Doctor */}
      <CancelAppointmentModal
        isOpen={isCancelModalOpen}
        appointment={appointmentToCancel}
        onClose={() => {
          setIsCancelModalOpen(false);
          setAppointmentToCancel(null);
        }}
        onConfirmCancel={handleConfirmCancelAppointment}
        userRole="doctor"
      />

      {/* Dispatched Cancellation Email Inspection Modal */}
      <EmailPreviewModal
        isOpen={previewEmailModalOpen}
        onClose={() => setPreviewEmailModalOpen(false)}
        patientReceipt={selectedReceipts.patientReceipt}
        doctorReceipt={selectedReceipts.doctorReceipt}
      />

    </div>
  );
};
