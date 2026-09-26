/**
 * @file src/data/mockData.ts
 * @description Realistic Seed Data for Nepal ClinicBook Demo
 * 
 * FOR BEGINNERS:
 * This file provides initial data representing doctors, appointments, and specialties
 * at a polyclinic in Kathmandu, Nepal.
 * 
 * When Supabase is running locally without a remote seed, this data populates our state
 * seamlessly and is synchronized to browser storage so user actions (like booking a slot
 * or completing an appointment) persist across page refreshes!
 */

import { Doctor, Appointment, UserProfile } from '../types';

// Initial Doctors Roster in Nepal
export const INITIAL_DOCTORS: Doctor[] = [
  {
    id: 'doc-001',
    profile: {
      id: 'doc-001',
      full_name: 'Dr. Anjali Shrestha',
      email: 'anjali.shrestha@clinicbook.np',
      role: 'doctor',
      phone: '+977-9851098765',
    },
    specialization: 'Cardiology',
    experience: 12,
    consultation_fee: 1000, // NPR (रु)
    bio: 'Senior Consultant Cardiologist. Specializes in preventive cardiology, hypertension, and ECG/Echocardiogram diagnostics.',
    available_days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    opd_room: 'OPD Room 101 (1st Floor)',
  },
  {
    id: 'doc-002',
    profile: {
      id: 'doc-002',
      full_name: 'Dr. Bikash Thapa',
      email: 'bikash.thapa@clinicbook.np',
      role: 'doctor',
      phone: '+977-9841345678',
    },
    specialization: 'General Physician',
    experience: 8,
    consultation_fee: 600, // NPR (रु)
    bio: 'Specialist in family medicine, seasonal viral fevers, diabetes management, and routine general health checkups.',
    available_days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opd_room: 'OPD Room 102 (Ground Floor)',
  },
  {
    id: 'doc-003',
    profile: {
      id: 'doc-003',
      full_name: 'Dr. Pooja Manandhar',
      email: 'pooja.manandhar@clinicbook.np',
      role: 'doctor',
      phone: '+977-9812987654',
    },
    specialization: 'Pediatrics (Child Specialist)',
    experience: 10,
    consultation_fee: 800, // NPR (रु)
    bio: 'Dedicated pediatrician caring for newborn care, childhood vaccinations, growth monitoring, and pediatric infections.',
    available_days: ['Sunday', 'Monday', 'Wednesday', 'Friday'],
    opd_room: 'OPD Room 105 (Child Care Wing)',
  },
  {
    id: 'doc-004',
    profile: {
      id: 'doc-004',
      full_name: 'Dr. Sandeep Karki',
      email: 'sandeep.karki@clinicbook.np',
      role: 'doctor',
      phone: '+977-9801876543',
    },
    specialization: 'Orthopedics & Joint Care',
    experience: 15,
    consultation_fee: 1200, // NPR (रु)
    bio: 'Orthopedic surgeon focusing on sports injuries, arthritis management, joint pain, and fracture care.',
    available_days: ['Tuesday', 'Thursday', 'Friday'],
    opd_room: 'OPD Room 204 (2nd Floor)',
  },
  {
    id: 'doc-005',
    profile: {
      id: 'doc-005',
      full_name: 'Dr. Sunita Sharma',
      email: 'sunita.sharma@clinicbook.np',
      role: 'doctor',
      phone: '+977-9849123456',
    },
    specialization: 'Dermatology & Skin Care',
    experience: 7,
    consultation_fee: 900, // NPR (रु)
    bio: 'Clinical dermatologist managing eczema, acne, allergy screenings, and cosmetic skin wellness.',
    available_days: ['Sunday', 'Tuesday', 'Wednesday', 'Friday'],
    opd_room: 'OPD Room 108 (Ground Floor)',
  },
];

// Available Consultation Time Slots for the Clinic (Every 30 Minutes)
export const CLINIC_TIME_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '01:00 PM',
  '01:30 PM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
];

// Helper to get formatted date string (YYYY-MM-DD)
export const getTodayDateString = (offsetDays: number = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
};

// Initial Sample Appointments
export const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: 'apt-001',
    patient_id: 'demo-patient-001',
    doctor_id: 'doc-001', // Dr. Anjali Shrestha
    patient: {
      id: 'demo-patient-001',
      full_name: 'Aarav Sharma',
      email: 'aarav.sharma@gmail.com',
      role: 'patient',
      phone: '+977-9841234567',
    },
    appointment_date: getTodayDateString(0), // Today
    slot_time: '10:00 AM',
    status: 'confirmed',
    symptoms: 'Mild chest tightness after jogging and routine blood pressure follow-up.',
    created_at: new Date().toISOString(),
  },
  {
    id: 'apt-002',
    patient_id: 'pat-002',
    doctor_id: 'doc-001', // Dr. Anjali Shrestha
    patient: {
      id: 'pat-002',
      full_name: 'Maya Gurung',
      email: 'maya.gurung@yahoo.com',
      role: 'patient',
      phone: '+977-9803456789',
    },
    appointment_date: getTodayDateString(0), // Today
    slot_time: '11:00 AM',
    status: 'pending',
    symptoms: 'Follow-up for hypertensive medication adjustment.',
    created_at: new Date().toISOString(),
  },
  {
    id: 'apt-003',
    patient_id: 'pat-003',
    doctor_id: 'doc-002', // Dr. Bikash Thapa
    patient: {
      id: 'pat-003',
      full_name: 'Santosh Neupane',
      email: 'santosh.neupane@outlook.com',
      role: 'patient',
      phone: '+977-9861234567',
    },
    appointment_date: getTodayDateString(0), // Today
    slot_time: '09:30 AM',
    status: 'completed',
    symptoms: 'High grade seasonal fever, body aches, and dry cough for 3 days.',
    created_at: new Date().toISOString(),
  },
  {
    id: 'apt-004',
    patient_id: 'pat-004',
    doctor_id: 'doc-003', // Dr. Pooja Manandhar
    patient: {
      id: 'pat-004',
      full_name: 'Kritika Rijal (Child: Saman)',
      email: 'kritika.rijal@gmail.com',
      role: 'patient',
      phone: '+977-9818765432',
    },
    appointment_date: getTodayDateString(1), // Tomorrow
    slot_time: '10:30 AM',
    status: 'confirmed',
    symptoms: 'Routine 9-month MMR vaccination and infant growth milestone assessment.',
    created_at: new Date().toISOString(),
  },
  {
    id: 'apt-005',
    patient_id: 'demo-patient-001',
    doctor_id: 'doc-004', // Dr. Sandeep Karki
    patient: {
      id: 'demo-patient-001',
      full_name: 'Aarav Sharma',
      email: 'aarav.sharma@gmail.com',
      role: 'patient',
      phone: '+977-9841234567',
    },
    appointment_date: getTodayDateString(2), // 2 days later
    slot_time: '02:00 PM',
    status: 'confirmed',
    symptoms: 'Right knee pain and swelling after soccer match.',
    created_at: new Date().toISOString(),
  },
];
