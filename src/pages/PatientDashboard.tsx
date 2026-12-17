/**
 * @file src/pages/PatientDashboard.tsx
 * @description Centralized Patient Booking Portal for ClinicBook Nepal
 * 
 * FOR BEGINNERS:
 * This component allows patients to:
 * 1. Search and filter available doctors by medical specialty.
 * 2. Select an available date and time slot (with instantaneous double-booking lockout).
 * 3. Book consultations and view immediate appointment passes.
 * 4. Manage personal appointment history and cancel slots if needed.
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  User, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Phone, 
  Banknote, 
  CalendarCheck, 
  Stethoscope, 
  Sparkles,
  MapPin,
  ChevronRight,
  ShieldCheck,
  XCircle,
  ShieldAlert,
  Info,
  Mail
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Doctor, Appointment, AppointmentStatus, CancellationEmailReceipt } from '../types';
import { 
  getDoctors, 
  getAppointmentsByPatient, 
  getBookedSlotsForDoctor, 
  bookAppointment, 
  updateAppointmentStatus,
  cancelAppointment
} from '../services/appointmentService';
import { CLINIC_TIME_SLOTS, getTodayDateString } from '../data/mockData';
import { checkCancellationEligibility } from '../utils/cancellationPolicy';
import { CancelAppointmentModal } from '../components/CancelAppointmentModal';
import { EmailPreviewModal } from '../components/EmailPreviewModal';
import { getCancellationEmailsByAppointmentId } from '../services/emailService';

export const PatientDashboard: React.FC = () => {
  const { profile } = useAuth();

  // Active view tab: 'book' | 'my-appointments'
  const [activeTab, setActiveTab] = useState<'book' | 'my-appointments'>('book');

  // Doctor list & search state
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');

  // Patient appointments state
  const [myAppointments, setMyAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Booking Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString(0));
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [symptoms, setSymptoms] = useState<string>('');
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<Appointment | null>(null);

  // Cancellation Modal & Feedback State
  const [appointmentToCancel, setAppointmentToCancel] = useState<Appointment | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [cancellationToast, setCancellationToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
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

  // Load initial data
  useEffect(() => {
    loadDashboardData();
  }, [profile]);

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const docList = await getDoctors();
      setDoctors(docList);

      if (profile?.id) {
        const apts = await getAppointmentsByPatient(profile.id, profile.email);
        setMyAppointments(apts);
      }
    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // When selecting doctor or date, refresh booked slots to prevent double-booking
  useEffect(() => {
    if (selectedDoctor && selectedDate) {
      fetchBookedSlots(selectedDoctor.id, selectedDate);
    }
  }, [selectedDoctor, selectedDate]);

  const fetchBookedSlots = async (doctorId: string, date: string) => {
    const slots = await getBookedSlotsForDoctor(doctorId, date);
    setBookedSlots(slots);
  };

  // Open booking modal for a specific doctor
  const handleOpenBooking = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setSelectedDate(getTodayDateString(0));
    setSelectedSlot('');
    setSymptoms('');
    setBookingError(null);
    setBookingSuccess(null);
    setIsModalOpen(true);
  };

  // Submit appointment booking
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot || !profile) {
      setBookingError('Please choose a time slot.');
      return;
    }

    setIsSubmitting(true);
    setBookingError(null);

    const result = await bookAppointment({
      patient: profile,
      doctor: selectedDoctor,
      appointmentDate: selectedDate,
      slotTime: selectedSlot,
      symptoms: symptoms.trim() || 'General OPD consultation',
    });

    setIsSubmitting(false);

    if (!result.success || !result.appointment) {
      setBookingError(result.error || 'Failed to book slot.');
      // Refresh booked slots in case someone just booked it
      fetchBookedSlots(selectedDoctor.id, selectedDate);
    } else {
      setBookingSuccess(result.appointment);
      // Refresh user's appointment list
      loadDashboardData();
    }
  };

  // Open cancellation modal
  const handleInitiateCancel = (apt: Appointment) => {
    setAppointmentToCancel(apt);
    setIsCancelModalOpen(true);
  };

  // Confirm cancellation with 2-hour policy validation
  const handleConfirmCancelAppointment = async (appointmentId: string, reason: string) => {
    if (!profile) return;
    const result = await cancelAppointment(
      appointmentId,
      { id: profile.id, name: profile.full_name, role: 'patient' },
      reason
    );

    if (!result.success) {
      setCancellationToast({
        type: 'error',
        message: result.error || 'Failed to cancel appointment.',
      });
    } else {
      setCancellationToast({
        type: 'success',
        message: 'Appointment successfully cancelled. Cancellation emails sent to both verified email accounts (doctor & patient), and the OPD slot has been reopened.',
      });
      await loadDashboardData();
    }
  };

  // Filtered doctors list
  const specialties = ['All', ...Array.from(new Set(doctors.map((d) => d.specialization)))];

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSearch =
      doc.profile?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.specialization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.bio.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSpec = selectedSpecialty === 'All' || doc.specialization === selectedSpecialty;
    return matchesSearch && matchesSpec;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Toast Notice Banner for Cancellation */}
      {cancellationToast && (
        <div className={`p-4 rounded-2xl flex items-start justify-between gap-3 border shadow-xs animate-in fade-in ${
          cancellationToast.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}>
          <div className="flex items-start gap-3">
            {cancellationToast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs sm:text-sm font-medium">
              {cancellationToast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCancellationToast(null)}
            className="p-1 rounded-lg hover:bg-slate-200/50 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. WELCOME HEADER BANNER */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <User className="w-3.5 h-3.5" />
            <span>Patient Portal &bull; Verified Access</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {profile?.full_name || 'Patient'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Book certified consultation slots at our clinic in Kathmandu. Real-time availability ensures zero double bookings.
          </p>
        </div>

        {/* Quick Tabs Switcher */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-xl self-start md:self-auto shrink-0">
          <button
            type="button"
            id="tab-book-doctor"
            onClick={() => setActiveTab('book')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'book'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>Book Doctor</span>
          </button>
          <button
            type="button"
            id="tab-my-appointments"
            onClick={() => setActiveTab('my-appointments')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'my-appointments'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>My Bookings</span>
            {myAppointments.filter((a) => a.status !== 'cancelled').length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-600 text-white font-bold">
                {myAppointments.filter((a) => a.status !== 'cancelled').length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 2. TAB: BOOK DOCTOR */}
      {activeTab === 'book' && (
        <div className="space-y-6">
          
          {/* Search & Specialty Filter Controls */}
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              
              {/* Search input */}
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  id="doctor-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctors by name, specialty, or condition..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* Specialty dropdown */}
              <div className="w-full sm:w-64">
                <select
                  id="specialty-filter-select"
                  value={selectedSpecialty}
                  onChange={(e) => setSelectedSpecialty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                >
                  {specialties.map((spec) => (
                    <option key={spec} value={spec}>
                      Specialty: {spec}
                    </option>
                  ))}
                </select>
              </div>

            </div>

            {/* Quick Specialty Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              <span className="text-slate-400 font-semibold uppercase tracking-wider shrink-0 mr-1">
                Quick Filter:
              </span>
              {specialties.map((spec) => (
                <button
                  key={spec}
                  onClick={() => setSelectedSpecialty(spec)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-all ${
                    selectedSpecialty === spec
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>

          {/* Doctors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDoctors.map((doctor) => (
              <div
                key={doctor.id}
                id={`doctor-card-${doctor.id}`}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  
                  {/* Doctor Card Top */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-base shrink-0 border border-blue-100">
                        <Stethoscope className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-base leading-tight">
                          {doctor.profile?.full_name}
                        </h3>
                        <p className="text-xs text-blue-600 font-semibold mt-0.5">
                          {doctor.specialization}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {doctor.bio}
                  </p>

                  {/* Badges / OPD details */}
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Experience</span>
                      <span className="font-bold text-slate-800">{doctor.experience}+ Years</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Fee (NPR)</span>
                      <span className="font-bold text-emerald-700">रु {doctor.consultation_fee}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{doctor.opd_room || 'OPD Room Kathmandu'}</span>
                  </div>

                </div>

                {/* Book Action Button */}
                <button
                  type="button"
                  id={`btn-book-${doctor.id}`}
                  onClick={() => handleOpenBooking(doctor)}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Select Consultation Slot</span>
                </button>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* 3. TAB: MY BOOKINGS */}
      {activeTab === 'my-appointments' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Your Appointment History</h2>
              <p className="text-xs text-slate-500">Track and manage upcoming consultations</p>
            </div>
            <button
              onClick={() => setActiveTab('book')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 self-start"
            >
              <span>+ Book Another Doctor</span>
            </button>
          </div>

          {myAppointments.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <CalendarCheck className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-700">No Appointments Booked Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                You haven't scheduled any doctor consultations. Choose a doctor from our roster to book a slot.
              </p>
              <button
                onClick={() => setActiveTab('book')}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
              >
                Browse Available Doctors
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myAppointments.map((apt) => (
                <div
                  key={apt.id}
                  id={`appointment-item-${apt.id}`}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                      <Stethoscope className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                          {apt.doctor?.profile?.full_name || 'Dr. Specialist'}
                        </h4>
                        <span className="text-xs text-blue-700 font-medium px-2 py-0.5 bg-blue-50 rounded border border-blue-200">
                          {apt.doctor?.specialization || 'Consultation'}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                            apt.status === 'confirmed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : apt.status === 'completed'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : apt.status === 'cancelled'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {apt.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-600 flex-wrap pt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {apt.appointment_date}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-slate-800">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          {apt.slot_time}
                        </span>
                        <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                          <Banknote className="w-3.5 h-3.5" />
                          Fee: रु {apt.doctor?.consultation_fee || 600}
                        </span>
                      </div>

                      {apt.symptoms && (
                        <p className="text-xs text-slate-500 italic pt-1">
                          Notes / Symptoms: "{apt.symptoms}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions & 2-Hour Cancellation Rule Enforcement */}
                  {(() => {
                    const eligibility = checkCancellationEligibility(apt.appointment_date, apt.slot_time);

                    return (
                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 self-end md:self-center shrink-0">
                        {apt.status === 'confirmed' && (
                          eligibility.canCancel ? (
                            <button
                              type="button"
                              id={`btn-cancel-apt-${apt.id}`}
                              onClick={() => handleInitiateCancel(apt)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-bold transition-all shadow-2xs hover:border-rose-300"
                              title="Eligible for cancellation (at least 2 hours before slot)"
                            >
                              <XCircle className="w-3.5 h-3.5 text-rose-500" />
                              <span>Cancel Slot</span>
                              <span className="text-[10px] text-rose-500/80 font-normal">({eligibility.timeRemainingFormatted})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              id={`btn-locked-cancel-${apt.id}`}
                              onClick={() => handleInitiateCancel(apt)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors shadow-2xs"
                              title="Cancellation closed (<2h before slot). Click for details."
                            >
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>Locked</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/60 font-bold">&lt; 2h</span>
                            </button>
                          )
                        )}

                        {apt.status === 'cancelled' && (
                          <div className="text-right flex flex-col items-end gap-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                              <XCircle className="w-3.5 h-3.5 text-rose-500" />
                              <span>Slot Cancelled</span>
                            </span>
                            {apt.cancelled_by_name && (
                              <span className="block text-[10px] text-slate-400">
                                By {apt.cancelled_by_name}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleViewCancellationEmail(apt.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold"
                            >
                              <Mail className="w-3 h-3 text-blue-600" />
                              <span>View Email Notice</span>
                            </button>
                          </div>
                        )}

                        <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                          #{apt.id.slice(0, 8)}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. INTERACTIVE BOOKING MODAL */}
      {isModalOpen && selectedDoctor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Book Consultation Slot</h3>
                  <p className="text-xs text-slate-500">
                    {selectedDoctor.profile?.full_name} &bull; {selectedDoctor.specialization}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              
              {/* If booking was successful */}
              {bookingSuccess ? (
                <div className="text-center py-6 space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-md shadow-emerald-500/20">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-slate-900">Appointment Confirmed!</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Your slot has been locked in the clinic register with zero conflict.
                    </p>
                  </div>

                  {/* Pass details */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2 max-w-md mx-auto">
                    <div className="flex justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-slate-500">Doctor:</span>
                      <span className="font-bold text-slate-900">{selectedDoctor.profile?.full_name}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-slate-500">Date:</span>
                      <span className="font-bold text-slate-900">{bookingSuccess.appointment_date}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-slate-500">Time Slot:</span>
                      <span className="font-bold text-blue-700">{bookingSuccess.slot_time}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Consultation Fee:</span>
                      <span className="font-bold text-emerald-700">रु {selectedDoctor.consultation_fee} (Pay at Clinic Desk)</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        setActiveTab('my-appointments');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
                    >
                      View in My Appointments
                    </button>
                  </div>
                </div>
              ) : (
                /* Booking Form */
                <form onSubmit={handleConfirmBooking} className="space-y-5">
                  
                  {/* Alert Error */}
                  {bookingError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-800 text-xs">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>{bookingError}</div>
                    </div>
                  )}

                  {/* 1. Date Selection */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      1. Select Consultation Date
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map((offset) => {
                        const dateStr = getTodayDateString(offset);
                        const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : 'In 2 Days';
                        const isSelected = selectedDate === dateStr;
                        return (
                          <button
                            key={dateStr}
                            type="button"
                            onClick={() => {
                              setSelectedDate(dateStr);
                              setSelectedSlot('');
                            }}
                            className={`p-2.5 rounded-xl border text-center transition-all ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold ring-2 ring-blue-500/20'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
                            <div className="text-xs font-semibold text-slate-800 mt-0.5">{dateStr}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Slot Selection with Real-time Lockout */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        2. Select 30-Minute Time Slot
                      </label>
                      <span className="text-[11px] text-slate-500">
                        <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1"></span>
                        Red = Locked / Booked
                      </span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {CLINIC_TIME_SLOTS.map((slot) => {
                        const isBooked = bookedSlots.includes(slot);
                        const isSelected = selectedSlot === slot;

                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isBooked}
                            onClick={() => setSelectedSlot(slot)}
                            className={`p-2 rounded-xl text-xs font-semibold transition-all border ${
                              isBooked
                                ? 'bg-rose-50 border-rose-200 text-rose-400 cursor-not-allowed opacity-75 line-through'
                                : isSelected
                                ? 'bg-blue-600 border-blue-600 text-white shadow-sm ring-2 ring-blue-500/30'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50 hover:border-blue-300'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Reason for Visit / Symptoms */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      3. Symptoms / Reason for Visit (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                      placeholder="e.g. Mild fever, chest checkup, routine consultation..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  {/* Summary & Price */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-500">Consultation Fee:</span>
                      <span className="font-bold text-slate-900 ml-1.5">रु {selectedDoctor.consultation_fee} NPR</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Payable at clinic reception</span>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={!selectedSlot || isSubmitting}
                    id="btn-confirm-booking"
                    className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span>Reserving Slot...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm & Lock Appointment</span>
                      </>
                    )}
                  </button>
                </form>
              )}

            </div>

          </div>
        </div>
      )}

      {/* 5. APPOINTMENT CANCELLATION MODAL */}
      <CancelAppointmentModal
        isOpen={isCancelModalOpen}
        appointment={appointmentToCancel}
        onClose={() => {
          setIsCancelModalOpen(false);
          setAppointmentToCancel(null);
        }}
        onConfirmCancel={handleConfirmCancelAppointment}
        userRole="patient"
      />

      {/* 6. EMAIL CANCELLATION NOTICE PREVIEW MODAL */}
      <EmailPreviewModal
        isOpen={previewEmailModalOpen}
        onClose={() => setPreviewEmailModalOpen(false)}
        patientReceipt={selectedReceipts.patientReceipt}
        doctorReceipt={selectedReceipts.doctorReceipt}
      />

    </div>
  );
};
