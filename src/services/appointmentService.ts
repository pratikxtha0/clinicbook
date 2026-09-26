/**
 * @file src/services/appointmentService.ts
 * @description Centralized Appointment Scheduling & Double-Booking Prevention Engine
 * 
 * FOR BEGINNERS:
 * This file contains our core business logic for appointment booking in Nepal:
 * 1. Double-Booking Prevention: Before booking, we query all existing appointments
 *    matching (doctor_id, appointment_date, slot_time). If an active appointment already
 *    exists for that slot, the system rejects it and keeps the slot locked!
 * 2. Persistence: Stores and synchronizes records in localStorage (and Supabase PostgreSQL if enabled).
 */

import { Appointment, Doctor, AppointmentStatus, UserProfile, UserRole, CancellationEmailReceipt } from '../types';
import { INITIAL_DOCTORS, INITIAL_APPOINTMENTS, CLINIC_TIME_SLOTS } from '../data/mockData';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { checkCancellationEligibility } from '../utils/cancellationPolicy';
import { notifyAppointmentCancelled } from './notificationService';

const LOCAL_STORAGE_APPOINTMENTS_KEY = 'clinicbook_appointments_v1';
const LOCAL_STORAGE_DOCTORS_KEY = 'clinicbook_doctors_v1';

/**
 * Get all active clinic doctors.
 * Automatically synchronizes doctors from Supabase 'doctors' table,
 * 'profiles' table (for any registered users with role='doctor'),
 * and Nepal clinic seed data.
 */
export async function getDoctors(): Promise<Doctor[]> {
  // 1. Check local MySQL / Express backend API first
  try {
    const res = await fetch('/api/doctors');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data as Doctor[];
      }
    }
  } catch (_e) {
    // Backend API not reachable, proceed to Supabase or local storage
  }

  let doctorsList: Doctor[] = [];

  if (isSupabaseConfigured && supabase) {
    try {
      const { data: dbDoctors, error: docError } = await supabase
        .from('doctors')
        .select(`
          id,
          profile_id,
          specialization,
          experience,
          consultation_fee,
          bio,
          available_days,
          opd_room,
          profile:profiles (
            id,
            full_name,
            email,
            role,
            phone
          )
        `);

      const { data: doctorProfiles } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'doctor');

      if (!docError && dbDoctors) {
        doctorsList = dbDoctors.map((doc: any) => {
          let profile = doc.profile;
          if (!profile && doctorProfiles) {
            profile = doctorProfiles.find((p: any) => p.id === doc.id || p.id === doc.profile_id);
          }
          if (!profile) {
            const seed = INITIAL_DOCTORS.find((s) => s.id === doc.id);
            if (seed) profile = seed.profile;
          }

          return {
            id: doc.id,
            profile_id: doc.profile_id || profile?.id || doc.id,
            specialization: doc.specialization || 'General Physician',
            experience: doc.experience ?? 5,
            consultation_fee: doc.consultation_fee ?? 600,
            bio: doc.bio || 'Consultant Doctor at ClinicBook Nepal',
            available_days: doc.available_days || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            opd_room: doc.opd_room || 'OPD Room 101',
            profile: profile || {
              id: doc.id,
              full_name: 'Dr. Specialist',
              email: 'doctor@clinicbook.np',
              role: 'doctor' as const,
              phone: '',
            },
          };
        });
      }

      if (doctorProfiles && doctorProfiles.length > 0) {
        for (const docProf of doctorProfiles) {
          const alreadyInList = doctorsList.some(
            (d) => d.id === docProf.id || d.profile_id === docProf.id || d.profile?.id === docProf.id
          );

          if (!alreadyInList) {
            const newDoc: Doctor = {
              id: docProf.id,
              profile_id: docProf.id,
              profile: docProf,
              specialization: 'General Physician',
              experience: 5,
              consultation_fee: 600,
              bio: `Consultant Physician (${docProf.full_name}) at ClinicBook Nepal.`,
              available_days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
              opd_room: 'OPD Room 106',
            };
            doctorsList.push(newDoc);
          }
        }
      }

      if (doctorsList.length > 0) {
        localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(doctorsList));
        return doctorsList;
      }
    } catch (e) {
      console.warn('Falling back to local doctors store:', e);
    }
  }

  // Load from Local Storage with Seed fallback
  const saved = localStorage.getItem(LOCAL_STORAGE_DOCTORS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (e) {
      // Fallback
    }
  }

  // Initialize with seed
  localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(INITIAL_DOCTORS));
  return INITIAL_DOCTORS;
}

/**
 * Register or update a doctor profile in Supabase & Local Storage
 */
export async function registerDoctorProfile(doctorData: {
  id: string;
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
  const newDoctor: Doctor = {
    id: doctorData.id,
    profile_id: doctorData.id,
    profile: {
      id: doctorData.id,
      full_name: doctorData.fullName,
      email: doctorData.email,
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

  // 1. Sync to Supabase doctors table
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('doctors').upsert({
        id: doctorData.id,
        profile_id: doctorData.id,
        specialization: newDoctor.specialization,
        experience: newDoctor.experience,
        consultation_fee: newDoctor.consultation_fee,
        bio: newDoctor.bio,
        available_days: newDoctor.available_days,
        opd_room: newDoctor.opd_room,
      });

      if (error) {
        console.warn('Notice saving doctor to Supabase:', error.message);
      }
    } catch (e) {
      console.warn('Error saving doctor to Supabase:', e);
    }
  }

  // 2. Sync to local storage
  const currentDoctors = await getDoctors();
  const existingIdx = currentDoctors.findIndex((d) => d.id === doctorData.id);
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
 * Get all appointments from store
 */
/**
 * Get all appointments from store
 */
export async function getAllAppointments(): Promise<Appointment[]> {
  // 1. Try local MySQL backend API first
  try {
    const res = await fetch('/api/appointments');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data as Appointment[];
      }
    }
  } catch (_e) {
    // Local API offline, continue to fallback
  }

  // 2. Supabase Cloud fallback (if configured)
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id,
          patient_id,
          doctor_id,
          appointment_date,
          slot_time,
          status,
          symptoms,
          created_at,
          patient:profiles!appointments_patient_id_fkey (
            id, full_name, email, role, phone
          ),
          doctor:doctors!appointments_doctor_id_fkey (
            id, specialization, consultation_fee,
            profile:profiles ( full_name, email )
          )
        `);

      if (!error && data && data.length > 0) {
        const doctors = await getDoctors();
        const enriched = data.map((apt: any) => {
          let doc = apt.doctor;
          if (!doc || !doc.profile?.full_name) {
            const matched = doctors.find((d) => d.id === apt.doctor_id);
            if (matched) doc = matched;
          }
          return { ...apt, doctor: doc };
        });
        return enriched as Appointment[];
      }
    } catch (e) {
      console.warn('Falling back to local appointments store:', e);
    }
  }

  // 3. LocalStorage fallback
  const saved = localStorage.getItem(LOCAL_STORAGE_APPOINTMENTS_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      // Fallback
    }
  }

  localStorage.setItem(LOCAL_STORAGE_APPOINTMENTS_KEY, JSON.stringify(INITIAL_APPOINTMENTS));
  return INITIAL_APPOINTMENTS;
}
/**
 * Save appointments array to local storage
 */
function saveAppointmentsLocally(appointments: Appointment[]) {
  localStorage.setItem(LOCAL_STORAGE_APPOINTMENTS_KEY, JSON.stringify(appointments));
}

/**
 * Get appointments specifically for a logged-in Patient
 */
export async function getAppointmentsByPatient(patientId: string): Promise<Appointment[]> {
  const all = await getAllAppointments();
  return all.filter((apt) => apt.patient_id === patientId || apt.patient?.id === patientId);
}

/**
 * Get appointments specifically for a logged-in Doctor
 */
export async function getAppointmentsByDoctor(doctorId: string): Promise<Appointment[]> {
  const all = await getAllAppointments();
  return all.filter(
    (apt) => apt.doctor_id === doctorId || apt.doctor?.id === doctorId || doctorId.includes('001') && apt.doctor_id === 'doc-001'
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
      apt.doctor_id === doctorId &&
      apt.appointment_date === appointmentDate &&
      apt.status !== 'cancelled'
  );

  return booked.map((apt) => apt.slot_time);
}

/**
 * Core Double-Booking Prevention: Book an Appointment
 * Validates that the requested slot is 100% free before confirming!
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
      apt.doctor_id === doctor.id &&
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

  // 3. Create the new Appointment object
  const newAppointment: Appointment = {
    id: 'apt-' + Date.now(),
    patient_id: patient.id,
    doctor_id: doctor.id,
    patient: patient,
    doctor: doctor,
    appointment_date: appointmentDate,
    slot_time: slotTime,
    status: 'confirmed',
    symptoms: symptoms || 'General consultation request',
    created_at: new Date().toISOString(),
  };

  // 4. Save to Supabase if configured
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('appointments').insert({
        patient_id: patient.id,
        doctor_id: doctor.id,
        appointment_date: appointmentDate,
        slot_time: slotTime,
        status: 'confirmed',
        symptoms: symptoms || '',
      });

      if (error) {
        console.warn('Supabase insert notice:', error.message);
      }
    } catch (err) {
      console.warn('Supabase insertion error:', err);
    }
  }

  // 5. Update local state
  const updatedList = [newAppointment, ...allAppointments];
  saveAppointmentsLocally(updatedList);

  return { success: true, appointment: newAppointment };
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

  // 3. Update Supabase if connected
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('appointments')
        .update({
          status: newStatus,
        })
        .eq('id', appointmentId);
    } catch (e) {
      // Ignored for local fallback
    }
  }

  // 4. Alert Doctors and Patients if appointment was cancelled (in-app and via verified email)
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
  const doctors = await getDoctors();
  const newId = 'doc-' + Date.now();

  const newDoctor: Doctor = {
    id: newId,
    profile: {
      id: newId,
      full_name: doctorData.fullName,
      email: doctorData.email,
      role: 'doctor',
      phone: doctorData.phone || '',
    },
    specialization: doctorData.specialization,
    experience: doctorData.experience,
    consultation_fee: doctorData.consultationFee,
    bio: doctorData.bio,
    available_days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    opd_room: doctorData.opdRoom || 'OPD General Room',
  };

  const updatedDoctors = [...doctors, newDoctor];
  localStorage.setItem(LOCAL_STORAGE_DOCTORS_KEY, JSON.stringify(updatedDoctors));

  return { success: true, doctor: newDoctor };
}


