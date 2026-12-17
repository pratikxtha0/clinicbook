/**
 * @file src/types.ts
 * @description TypeScript Types and Interfaces for ClinicBook
 * 
 * FOR BEGINNERS:
 * In TypeScript, interfaces and types define the "shape" of our data.
 * Think of them as blueprints for our database tables and user state!
 * If we try to access a property that doesn't exist, TypeScript will warn us immediately.
 */

// 1. User Roles available in ClinicBook
export type UserRole = 'patient' | 'doctor' | 'admin';

// 2. Profile Table Model (matches MySQL 'profiles' table)
export interface UserProfile {

  id: string;             // Unique ID linked to MySQL users/profiles table
  full_name: string;      // User's full name (e.g. "Dr. Ramesh Adhikari" or "Sita Sharma")
  email: string;          // User's email address
  role: UserRole;         // 'patient' | 'doctor' | 'admin'
  phone?: string;         // Optional contact phone number in Nepal (e.g. "+977-9801234567")
  created_at?: string;    // Timestamp when user registered
}

// 3. Doctor Table Model (matches MySQL 'doctors' table)
export interface Doctor {
  id: string;                 // FK pointing to profiles.id
  profile_id?: string;        // Profile ID reference in MySQL
  profile?: UserProfile;      // Joined profile information (name, email)
  specialization: string;     // e.g. "Cardiologist", "General Physician", "Pediatrician", "Orthopedic"
  experience: number;         // Years of clinical experience
  consultation_fee: number;   // Fee in Nepalese Rupees (रु / NPR)
  bio: string;                // Short description of qualifications and hospital affiliations
  available_days?: string[];  // e.g. ["Sunday", "Monday", "Wednesday", "Friday"]
  opd_room?: string;          // e.g. "OPD Room 102"
}

// 4. Appointment Statuses
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

// 5. Appointment Table Model (matches MySQL 'appointments' table)

export interface Appointment {
  id: string;                 // Unique UUID for the appointment
  patient_id: string;         // FK pointing to profiles.id (the patient)
  doctor_id: string;          // FK pointing to doctors.id (the doctor)
  patient?: UserProfile;      // Joined patient info for doctor/admin views
  doctor?: Doctor;            // Joined doctor info for patient views
  appointment_date: string;   // Date string: "YYYY-MM-DD" (e.g. "2026-08-10")
  slot_time: string;          // Time slot string (e.g. "09:00 AM", "10:30 AM")
  status: AppointmentStatus;  // Current status
  symptoms?: string;          // Reason for visit / chief complaint
  cancellation_reason?: string;
  cancelled_by_role?: UserRole;
  cancelled_by_name?: string;
  cancelled_at?: string;
  created_at?: string;        // Timestamp when appointment was created
}

// 6. Notification Model for Cancellation & Schedule Alerts
export interface AppNotification {
  id: string;
  recipient_id: string;        // User ID or Doctor ID, or 'all'
  recipient_email?: string;    // Recipient email for cross-ID matching (demo + newly registered users)
  recipient_role?: UserRole;   // 'patient' | 'doctor' | 'admin'
  title: string;               // e.g. "Appointment Cancelled"
  message: string;             // Detailed explanation
  appointment_id?: string;
  type: 'cancellation' | 'booking' | 'reminder' | 'system';
  cancelled_by_name?: string;
  cancelled_by_role?: UserRole;
  cancellation_reason?: string;
  read: boolean;
  created_at: string;          // ISO timestamp
}

// 7. Cancellation Email Dispatch Receipt Model
export interface CancellationEmailReceipt {
  id: string;
  appointment_id: string;
  recipient_email: string;
  recipient_name: string;
  recipient_role: 'patient' | 'doctor';
  sender: string;
  subject: string;
  headline: string;
  plain_text: string;
  html_content: string;
  status: 'delivered' | 'sent' | 'queued';
  sent_at: string;
  metadata: {
    appointment_date: string;
    slot_time: string;
    doctor_name: string;
    patient_name: string;
    specialization?: string;
    opd_room?: string;
    cancelled_by_name: string;
    cancelled_by_role: UserRole;
    cancellation_reason?: string;
  };
}
