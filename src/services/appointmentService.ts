/**
 * @file src/services/appointmentService.ts
 * @description Centralized Appointment Scheduling & Double-Booking Prevention Engine
 * 
 * FOR BEGINNERS:
 * This file contains our core business logic for appointment booking in Nepal:
 * 1. Double-Booking Prevention: Before booking, we query all existing appointments
 *    matching (doctor_id, appointment_date, slot_time). If an active appointment already
 *    exists for that slot, the system rejects it and keeps the slot locked!
 * 2. Persistence: Stores and synchronizes records in localStorage and MySQL database.
 */

import { Appointment, Doctor, AppointmentStatus, UserProfile, UserRole, CancellationEmailReceipt } from '../types';
import { INITIAL_DOCTORS, INITIAL_APPOINTMENTS } from '../data/mockData';
import { checkCancellationEligibility } from '../utils/cancellationPolicy';
import {
  notifyAppointmentBooked,
  notifyAppointmentCancelled,
  notifyAppointmentCompleted,
} from './notificationService';

const LOCAL_STORAGE_APPOINTMENTS_KEY = 'clinicbook_appointments_v1';
const LOCAL_STORAGE_DOCTORS_KEY = 'clinicbook_doctors_v1';

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function getCachedDoctors(): Doctor[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_DOCTORS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return INITIAL_DOCTORS;
}

function enrichAppointmentDoctor(apt: Appointment, doctors: Doctor[]): Appointment {
  const matchedDoc = doctors.find(
    (d) =>
      d.id === apt.doctor_id ||
      d.profile_id === apt.doctor_id ||
      (apt.doctor?.profile?.email &&
        d.profile?.email &&
        normalizeEmail(d.profile.email) === normalizeEmail(apt.doctor.profile.email))
  );

  if (!matchedDoc) {
    return apt;
  }

  return {
    ...apt,
    doctor: {
      ...matchedDoc,
      ...apt.doctor,
      id: matchedDoc.id,
      profile_id: apt.doctor?.profile_id || matchedDoc.profile_id || matchedDoc.profile?.id || matchedDoc.id,
      profile: {
        ...matchedDoc.profile,
        ...apt.doctor?.profile,
        id:
          apt.doctor?.profile?.id ||
          apt.doctor?.profile_id ||
          matchedDoc.profile?.id ||
          matchedDoc.profile_id ||
          matchedDoc.id,
        full_name: apt.doctor?.profile?.full_name || matchedDoc.profile?.full_name || 'Dr. Specialist',
        email: apt.doctor?.profile?.email || matchedDoc.profile?.email || 'doctor@clinicbook.np',
        role: 'doctor',
        phone: apt.doctor?.profile?.phone || matchedDoc.profile?.phone || '',
      },
    },
  };
}

/**
 * Get all active clinic doctors.
 * Automatically synchronizes doctors from MySQL 'doctors' table,
 * 'profiles' table (for any registered users with role='doctor'),
 * and Nepal clinic seed data.
 */
export async function getDoctors(): Promise<Doctor[]> {
  // 1. Check local MySQL / Express backend API first
  let apiDoctors: Doctor[] = [];
  try {
    const res = await fetch('/api/doctors');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        apiDoctors = data as Doctor[];
      }
    }
  } catch (_e) {
    // Backend API not reachable
  }

  // 2. Read locally registered doctors from Local Storage
  const saved = localStorage.getItem(LOCAL_STORAGE_DOCTORS_KEY);
  let localDoctors: Doctor[] = [];
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        localDoctors = parsed;
      }
    } catch {
      // Fallback
    }
  }

  // 3. Merge: Combine MySQL doctors with any local doctors (deduplicated by email/id)
  const baseList = apiDoctors.length > 0 ? apiDoctors : (localDoctors.length > 0 ? localDoctors : INITIAL_DOCTORS);
  const merged: Doctor[] = [...baseList];

  for (const loc of localDoctors) {
    const exists = merged.some(
      (m) =>
        m.id === loc.id ||
        (m.profile?.email && loc.profile?.email && normalizeEmail(m.profile.email) === normalizeEmail(loc.profile.email))
    );
    if (!exists) {
      merged.push(loc);
    }
  }

  localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(merged));
  return merged;
}

/**
 * Register or update a doctor profile in MySQL & Local Storage
 */
export async function registerDoctorProfile(doctorData: {
  id: string;
  profile_id?: string;
  fullName: string;
  email: string;
  phone?: string;
  specialization?: string;
  experience?: number;
  consultationFee?: number;
  bio?: string;
  availableDays?: string[];
  opdRoom?: string;
}): Promise<{ success: boolean; doctor?: Doctor; error?: string }> {
  const cleanEmail = normalizeEmail(doctorData.email);
  let newDoctor: Doctor = {
    id: doctorData.id,
    profile_id: doctorData.profile_id || doctorData.id,
    profile: {
      id: doctorData.profile_id || doctorData.id,
      full_name: doctorData.fullName,
      email: cleanEmail,
      role: 'doctor',
      phone: doctorData.phone || '',
    },
    specialization: doctorData.specialization || 'General Physician',
    experience: doctorData.experience ?? 5,
    consultation_fee: doctorData.consultationFee ?? 600,
    bio: doctorData.bio || 'Consultant Specialist at ClinicBook Nepal.',
    available_days: doctorData.availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opd_room: doctorData.opdRoom || 'OPD Room 106',
  };

  // 1. Sync to local MySQL / Express backend API
  try {
    const res = await fetch('/api/doctors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: doctorData.id,
        profile_id: doctorData.profile_id || doctorData.id,
        fullName: doctorData.fullName,
        email: cleanEmail,
        phone: doctorData.phone,
        specialization: newDoctor.specialization,
        experience: newDoctor.experience,
        consultationFee: newDoctor.consultation_fee,
        bio: newDoctor.bio,
        opdRoom: newDoctor.opd_room,
        availableDays: newDoctor.available_days,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.doctor) {
        newDoctor = data.doctor;
      }
    }
  } catch (err) {
    console.warn('Notice saving doctor to /api/doctors:', err);
  }

  // 2. Sync to local storage (deduplicate by id or email)
  const currentDoctors = await getDoctors();
  const existingIdx = currentDoctors.findIndex(
    (d) => d.id === newDoctor.id || (cleanEmail && normalizeEmail(d.profile?.email) === cleanEmail)
  );
  let updatedDoctors: Doctor[];
  if (existingIdx >= 0) {
    updatedDoctors = [...currentDoctors];
    updatedDoctors[existingIdx] = newDoctor;
  } else {
    updatedDoctors = [...currentDoctors, newDoctor];
  }
  localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(updatedDoctors));

  return { success: true, doctor: newDoctor };
}

/**
 * Get all appointments from MySQL/backend & localStorage fallback, merged and enriched with doctor data
 */
export async function getAllAppointments(): Promise<Appointment[]> {
  let localAppointments: Appointment[] = [];
  const saved = localStorage.getItem(LOCAL_STORAGE_APPOINTMENTS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        localAppointments = parsed;
      }
    } catch {
      // Fallback
    }
  }

  let serverAppointments: Appointment[] | null = null;
  try {
    const res = await fetch('/api/appointments');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        serverAppointments = data as Appointment[];
      }
    }
  } catch (_e) {
    // Backend API not reachable, proceed to local storage fallback
  }

  const doctors = getCachedDoctors();

  if (serverAppointments !== null) {
    // Merge server + any locally booked appointments not yet present on server (e.g. from offline session)
    const mergedMap = new Map<string, Appointment>();
    for (const loc of localAppointments) {
      mergedMap.set(loc.id, loc);
    }
    for (const srv of serverAppointments) {
      const prev = mergedMap.get(srv.id);
      mergedMap.set(srv.id, {
        ...prev,
        ...srv,
        doctor: srv.doctor?.profile?.full_name ? srv.doctor : prev?.doctor || srv.doctor,
        patient: srv.patient?.full_name ? srv.patient : prev?.patient || srv.patient,
      });
    }

    const mergedList = Array.from(mergedMap.values())
      .map((apt) => enrichAppointmentDoctor(apt, doctors))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

    saveAppointmentsLocally(mergedList);
    return mergedList;
  }

  if (localAppointments.length > 0) {
    return localAppointments.map((apt) => enrichAppointmentDoctor(apt, doctors));
  }

  const initialEnriched = INITIAL_APPOINTMENTS.map((apt) => enrichAppointmentDoctor(apt, doctors));
  saveAppointmentsLocally(initialEnriched);
  return initialEnriched;
}

/**
 * Save appointments array to local storage
 */
function saveAppointmentsLocally(appointments: Appointment[]) {
  localStorage.setItem(LOCAL_STORAGE_APPOINTMENTS_KEY, JSON.stringify(appointments));
}

/**
 * Get appointments specifically for a logged-in Patient (matches ID or email)
 */
export async function getAppointmentsByPatient(
  patientId: string,
  patientEmail?: string
): Promise<Appointment[]> {
  const all = await getAllAppointments();
  const cleanEmail = normalizeEmail(patientEmail);
  return all.filter(
    (apt) =>
      apt.patient_id === patientId ||
      apt.patient?.id === patientId ||
      (cleanEmail !== '' && normalizeEmail(apt.patient?.email) === cleanEmail)
  );
}

/**
 * Get appointments specifically for a logged-in Doctor
 * Matches doctor_id, doctor.id, doctor.profile_id, doctor.profile.id, doctor email, and demo alias ('doc-001')
 */
export async function getAppointmentsByDoctor(
  doctorId: string,
  doctorEmail?: string
): Promise<Appointment[]> {
  const all = await getAllAppointments();
  const cleanEmail = normalizeEmail(doctorEmail);

  return all.filter(
    (apt) =>
      apt.doctor_id === doctorId ||
      apt.doctor?.id === doctorId ||
      apt.doctor?.profile_id === doctorId ||
      apt.doctor?.profile?.id === doctorId ||
      (cleanEmail !== '' && normalizeEmail(apt.doctor?.profile?.email) === cleanEmail) ||
      (doctorId.includes('001') && apt.doctor_id === 'doc-001')
  );
}

/**
 * Check which time slots are already booked for a specific doctor on a given date.
 * Returns an array of booked slot time strings (e.g. ["10:00 AM", "11:00 AM"]).
 */
export async function getBookedSlotsForDoctor(
  doctorId: string,
  appointmentDate: string
): Promise<string[]> {
  const all = await getAllAppointments();
  const booked = all.filter(
    (apt) =>
      (apt.doctor_id === doctorId || apt.doctor?.id === doctorId || apt.doctor?.profile_id === doctorId) &&
      apt.appointment_date === appointmentDate &&
      apt.status !== 'cancelled'
  );

  return booked.map((apt) => apt.slot_time);
}

/**
 * Core Double-Booking Prevention: Book an Appointment
 * Validates that the requested slot is 100% free before confirming and dispatches notifications!
 */
export async function bookAppointment(params: {
  patient: UserProfile;
  doctor: Doctor;
  appointmentDate: string;
  slotTime: string;
  symptoms?: string;
}): Promise<{ success: boolean; appointment?: Appointment; error?: string }> {
  const { patient, doctor, appointmentDate, slotTime, symptoms } = params;

  // 1. Validation Checks
  if (!patient || !doctor || !appointmentDate || !slotTime) {
    return { success: false, error: 'Missing required appointment details.' };
  }

  // 2. Fetch all active appointments to detect double-booking conflict
  const allAppointments = await getAllAppointments();

  const isSlotTaken = allAppointments.some(
    (apt) =>
      (apt.doctor_id === doctor.id || (doctor.profile_id && apt.doctor?.profile_id === doctor.profile_id)) &&
      apt.appointment_date === appointmentDate &&
      apt.slot_time === slotTime &&
      apt.status !== 'cancelled'
  );

  if (isSlotTaken) {
    return {
      success: false,
      error: `Conflict: ${doctor.profile?.full_name || 'The Doctor'} is already booked for ${slotTime} on ${appointmentDate}. Please choose another time slot.`,
    };
  }

  // 3. Create the new Appointment object (preserving profile_id for doctor linking)
  const canonicalProfileId = doctor.profile_id || doctor.profile?.id || doctor.id;
  const newAppointment: Appointment = {
    id: 'apt-' + Date.now(),
    patient_id: patient.id,
    doctor_id: doctor.id,
    patient: patient,
    doctor: {
      ...doctor,
      profile_id: canonicalProfileId,
      profile: {
        id: canonicalProfileId,
        full_name: doctor.profile?.full_name || 'Dr. Specialist',
        email: doctor.profile?.email || 'doctor@clinicbook.np',
        role: 'doctor',
        phone: doctor.profile?.phone || '',
      },
    },
    appointment_date: appointmentDate,
    slot_time: slotTime,
    status: 'confirmed',
    symptoms: symptoms || 'General consultation request',
    created_at: new Date().toISOString(),
  };

  let savedAppointment: Appointment = newAppointment;

  // 4. Save to local MySQL / Express backend API
  try {
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newAppointment.id,
        doctor_id: doctor.id,
        patient_id: patient.id,
        appointment_date: appointmentDate,
        slot_time: slotTime,
        symptoms: symptoms || '',
        patient: {
          id: patient.id,
          full_name: patient.full_name,
          email: patient.email,
          phone: patient.phone || '',
          role: 'patient',
        },
        doctor: newAppointment.doctor,
      }),
    });

    if (res.status === 409) {
      const conflictData = await res.json();
      return {
        success: false,
        error: conflictData.error || 'This slot was just booked. Please select another time slot.',
      };
    }

    if (res.ok) {
      const data = await res.json();
      if (data.appointment) {
        savedAppointment = {
          ...newAppointment,
          ...data.appointment,
          doctor: data.appointment.doctor?.profile?.full_name ? data.appointment.doctor : newAppointment.doctor,
          patient: data.appointment.patient?.full_name ? data.appointment.patient : newAppointment.patient,
        };
      }
    }
  } catch (err) {
    console.warn('Notice saving appointment to /api/appointments:', err);
  }

  // 5. Update local state
  const updatedList = [savedAppointment, ...allAppointments.filter((a) => a.id !== savedAppointment.id)];
  saveAppointmentsLocally(updatedList);

  // 6. Dispatch notifications to both Patient and Doctor (works for demo & newly registered users)
  try {
    await notifyAppointmentBooked(savedAppointment);
  } catch (err) {
    console.warn('Booking notification error:', err);
  }

  return { success: true, appointment: savedAppointment };
}

export interface UpdateStatusOptions {
  cancelledBy?: {
    id?: string;
    name: string;
    role: UserRole;
  };
  reason?: string;
  bypassTwoHourCheck?: boolean;
}

/**
 * Update an appointment status (e.g. 'completed', 'cancelled', 'confirmed')
 * Strictly enforces that cancellations must be made 2 or more hours before the slot time.
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: AppointmentStatus,
  options?: UpdateStatusOptions
): Promise<{ 
  success: boolean; 
  error?: string; 
  appointment?: Appointment;
  emailReceipts?: {
    patientReceipt?: CancellationEmailReceipt;
    doctorReceipt?: CancellationEmailReceipt;
  };
}> {
  const allAppointments = await getAllAppointments();
  const targetApt = allAppointments.find((apt) => apt.id === appointmentId);

  if (!targetApt) {
    return { success: false, error: 'Appointment record could not be found.' };
  }

  // 1. Enforce 2-Hour Cancellation Rule
  if (newStatus === 'cancelled') {
    if (targetApt.status === 'cancelled') {
      return { success: false, error: 'This appointment is already cancelled.' };
    }

    if (!options?.bypassTwoHourCheck) {
      const eligibility = checkCancellationEligibility(
        targetApt.appointment_date,
        targetApt.slot_time
      );

      if (!eligibility.canCancel) {
        return {
          success: false,
          error:
            eligibility.reason ||
            'Appointments can only be cancelled at least 2 hours prior to the scheduled slot.',
        };
      }
    }
  }

  // 2. Prepare updated appointment record
  const updatedApt: Appointment = {
    ...targetApt,
    status: newStatus,
    ...(newStatus === 'cancelled'
      ? {
          cancellation_reason: options?.reason,
          cancelled_by_name: options?.cancelledBy?.name || 'Clinic System',
          cancelled_by_role: options?.cancelledBy?.role || 'admin',
          cancelled_at: new Date().toISOString(),
        }
      : {}),
  };

  const updatedList = allAppointments.map((apt) =>
    apt.id === appointmentId ? updatedApt : apt
  );

  saveAppointmentsLocally(updatedList);

  // 3. Update MySQL backend API
  try {
    await fetch(`/api/appointments/${appointmentId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        reason: options?.reason,
        cancelledBy: options?.cancelledBy?.role || 'admin',
        cancelledByName: options?.cancelledBy?.name || 'Clinic System',
      }),
    });
  } catch (e) {
    console.warn('Notice updating appointment on /api/appointments:', e);
  }

  // 4. Alert Doctors and Patients on cancellation or completion
  let emailReceipts: {
    patientReceipt?: CancellationEmailReceipt;
    doctorReceipt?: CancellationEmailReceipt;
  } | undefined = undefined;

  if (newStatus === 'cancelled') {
    const canceller = options?.cancelledBy || {
      name: 'Clinic Administration',
      role: 'admin' as UserRole,
    };
    try {
      const emailResult = await notifyAppointmentCancelled(updatedApt, canceller, options?.reason);
      emailReceipts = {
        patientReceipt: emailResult.patientReceipt,
        doctorReceipt: emailResult.doctorReceipt,
      };
    } catch (e) {
      console.warn('Cancellation notification error:', e);
    }
  } else if (newStatus === 'completed') {
    try {
      await notifyAppointmentCompleted(updatedApt);
    } catch (e) {
      console.warn('Completion notification error:', e);
    }
  }

  return { success: true, appointment: updatedApt, emailReceipts };
}

/**
 * Convenience helper to cancel an appointment with validation and notifications
 */
export async function cancelAppointment(
  appointmentId: string,
  cancelledBy: { id?: string; name: string; role: UserRole },
  reason?: string,
  bypassTwoHourCheck: boolean = false
): Promise<{
  success: boolean;
  error?: string;
  appointment?: Appointment;
  emailReceipts?: {
    patientReceipt?: CancellationEmailReceipt;
    doctorReceipt?: CancellationEmailReceipt;
  };
}> {
  return updateAppointmentStatus(appointmentId, 'cancelled', {
    cancelledBy,
    reason,
    bypassTwoHourCheck,
  });
}

/**
 * Add a new Doctor to the clinic roster (Admin function)
 */
export async function addDoctor(doctorData: {
  fullName: string;
  email: string;
  phone?: string;
  specialization: string;
  experience: number;
  consultationFee: number;
  bio: string;
  opdRoom?: string;
}): Promise<{ success: boolean; doctor?: Doctor; error?: string }> {
  const newId = 'doc-' + Date.now();

  const newDoctor: Doctor = {
    id: newId,
    profile_id: newId,
    profile: {
      id: newId,
      full_name: doctorData.fullName,
      email: doctorData.email,
      role: 'doctor',
      phone: doctorData.phone || '',
    },
    specialization: doctorData.specialization || 'General Physician',
    experience: Number(doctorData.experience) || 5,
    consultation_fee: Number(doctorData.consultationFee) || 600,
    bio: doctorData.bio || `Consultant ${doctorData.specialization} at Kathmandu Clinic.`,
    available_days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opd_room: doctorData.opdRoom || 'OPD Room 101',
  };

  // 1. Send to MySQL backend
  try {
    await fetch('/api/doctors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: doctorData.fullName,
        email: doctorData.email,
        phone: doctorData.phone,
        specialization: newDoctor.specialization,
        experience: newDoctor.experience,
        consultationFee: newDoctor.consultation_fee,
        bio: newDoctor.bio,
        opdRoom: newDoctor.opd_room,
        availableDays: newDoctor.available_days,
      }),
    });
  } catch (err) {
    console.warn('Backend API /api/doctors notice:', err);
  }

  // 2. Save in localStorage
  const doctors = await getDoctors();
  const existingIdx = doctors.findIndex((d) => d.id === newId || d.profile?.email === doctorData.email);
  let updatedDoctors: Doctor[];
  if (existingIdx >= 0) {
    updatedDoctors = [...doctors];
    updatedDoctors[existingIdx] = newDoctor;
  } else {
    updatedDoctors = [...doctors, newDoctor];
  }
  localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(updatedDoctors));

  return { success: true, doctor: newDoctor };
}
