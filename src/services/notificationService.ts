/**
 * @file src/services/notificationService.ts
 * @description Centralized notification system for alerts to doctors, patients, and clinic staff.
 * Handles appointment booking, completion, cancellation alerts, real-time unread badges,
 * and cross-session persistence via MySQL /api/notifications + localStorage fallback.
 */

import { AppNotification, Appointment, CancellationEmailReceipt, UserRole } from '../types';
import { sendAppointmentCancellationEmails } from './emailService';

export { sendAppointmentCancellationEmails } from './emailService';

const STORAGE_KEY = 'clinicbook_notifications_v1';

// Initial sample notifications for preview & demo testing
const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-init-001',
    recipient_id: 'doc-001',
    recipient_email: 'anjali.shrestha@clinicbook.np',
    recipient_role: 'doctor',
    title: 'OPD Queue Active',
    message: 'Welcome to ClinicBook Doctor OPD. Patient consultations are synchronized in real time.',
    type: 'system',
    read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'notif-init-002',
    recipient_id: 'demo-patient-001',
    recipient_email: 'aarav.sharma@gmail.com',
    recipient_role: 'patient',
    title: 'Appointment Confirmed',
    message: 'Your consultation with Dr. Anjali Shrestha has been confirmed. Please arrive 15 minutes early.',
    type: 'booking',
    read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
];

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function doesNotificationMatchRecipient(
  n: AppNotification,
  recipientId?: string,
  recipientRole?: UserRole,
  recipientEmail?: string
): boolean {
  if (recipientRole === 'admin') return true;
  if (n.recipient_id === 'all') return true;
  if (recipientId && n.recipient_id === recipientId) return true;

  const cleanEmail = normalizeEmail(recipientEmail);
  if (cleanEmail && normalizeEmail(n.recipient_email) === cleanEmail) return true;

  // Demo doctor session compatibility ('demo-doctor-001' <-> 'doc-001')
  if (recipientId && recipientId.includes('001') && recipientRole === 'doctor' && n.recipient_id === 'doc-001') {
    return true;
  }

  // Role-based broadcast
  if (recipientRole && n.recipient_role === recipientRole && (!n.recipient_id || n.recipient_id === 'all')) {
    return true;
  }

  return false;
}

/**
 * Load all notifications from localStorage
 */
function loadAllNotifications(): AppNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_NOTIFICATIONS));
      return INITIAL_NOTIFICATIONS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_NOTIFICATIONS;
  } catch (e) {
    console.error('Error loading notifications:', e);
    return INITIAL_NOTIFICATIONS;
  }
}

/**
 * Save notifications list to localStorage and dispatch event
 */
function saveAllNotifications(notifications: AppNotification[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clinicbook_notifications_updated'));
    }
  } catch (e) {
    console.error('Error saving notifications:', e);
  }
}

/**
 * Get notifications filtered for a specific user ID, email, and/or role.
 * Merges live MySQL/backend notifications with local cache so alerts work across logins and refreshes.
 */
export async function getNotifications(
  recipientId?: string,
  recipientRole?: UserRole,
  recipientEmail?: string
): Promise<AppNotification[]> {
  let all = loadAllNotifications();

  try {
    const params = new URLSearchParams();
    if (recipientId) params.set('recipientId', recipientId);
    if (recipientRole) params.set('recipientRole', recipientRole);
    if (recipientEmail) params.set('recipientEmail', recipientEmail);

    const res = await fetch(`/api/notifications?${params.toString()}`);
    if (res.ok) {
      const serverNotifs = await res.json();
      if (Array.isArray(serverNotifs)) {
        const localMap = new Map(all.map((n) => [n.id, n]));
        for (const sn of serverNotifs as AppNotification[]) {
          const existing = localMap.get(sn.id);
          localMap.set(sn.id, {
            ...sn,
            read: Boolean(sn.read || existing?.read),
          });
        }
        all = Array.from(localMap.values());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      }
    }
  } catch {
    // Backend unavailable; continue with localStorage cache
  }

  return all
    .filter((n) => doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/**
 * Get count of unread notifications for a user/role/email
 */
export async function getUnreadCount(
  recipientId?: string,
  recipientRole?: UserRole,
  recipientEmail?: string
): Promise<number> {
  const notifs = await getNotifications(recipientId, recipientRole, recipientEmail);
  return notifs.filter((n) => !n.read).length;
}

/**
 * Add a new notification (saves locally + persists to MySQL/backend)
 */
export async function addNotification(
  notificationData: Omit<AppNotification, 'id' | 'created_at' | 'read'>
): Promise<AppNotification> {
  const all = loadAllNotifications();
  const newNotif: AppNotification = {
    ...notificationData,
    recipient_email: normalizeEmail(notificationData.recipient_email) || undefined,
    id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    read: false,
    created_at: new Date().toISOString(),
  };

  const updated = [newNotif, ...all];
  saveAllNotifications(updated);

  try {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newNotif),
    });
  } catch {
    // Offline fallback already saved locally
  }

  return newNotif;
}

/**
 * Mark a single notification as read
 */
export async function markAsRead(notificationId: string): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.map((n) => (n.id === notificationId ? { ...n, read: true } : n));
  saveAllNotifications(updated);

  try {
    await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    });
  } catch {
    // Ignore offline error
  }
}

/**
 * Mark all notifications as read for a given recipient
 */
export async function markAllAsRead(
  recipientId?: string,
  recipientRole?: UserRole,
  recipientEmail?: string
): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.map((n) =>
    doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail)
      ? { ...n, read: true }
      : n
  );

  saveAllNotifications(updated);

  try {
    await fetch('/api/notifications/mark-all-read', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipientId, recipientRole, recipientEmail }),
    });
  } catch {
    // Ignore offline error
  }
}

/**
 * Clear a single notification
 */
export async function clearNotification(notificationId: string): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.filter((n) => n.id !== notificationId);
  saveAllNotifications(updated);

  try {
    await fetch(`/api/notifications/${encodeURIComponent(notificationId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore offline error
  }
}

/**
 * Clear all notifications for user
 */
export async function clearAllNotifications(
  recipientId?: string,
  recipientRole?: UserRole,
  recipientEmail?: string
): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.filter(
    (n) => !doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail)
  );

  saveAllNotifications(updated);

  try {
    const params = new URLSearchParams();
    if (recipientId) params.set('recipientId', recipientId);
    if (recipientRole) params.set('recipientRole', recipientRole);
    if (recipientEmail) params.set('recipientEmail', recipientEmail);
    await fetch(`/api/notifications?${params.toString()}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore offline error
  }
}

/**
 * Dispatch real-time booking confirmation notifications to BOTH the Patient and the Doctor.
 * Works for demo accounts as well as newly registered patients and doctors.
 */
export async function notifyAppointmentBooked(appointment: Appointment): Promise<void> {
  const doctorName = appointment.doctor?.profile?.full_name || 'Assigned Doctor';
  const doctorEmail = appointment.doctor?.profile?.email;
  const doctorRecipientId =
    appointment.doctor?.profile_id ||
    appointment.doctor?.profile?.id ||
    appointment.doctor_id;

  const patientName = appointment.patient?.full_name || 'Patient';
  const patientEmail = appointment.patient?.email;
  const opdRoom = appointment.doctor?.opd_room || 'Clinic OPD Desk';
  const symptomsNote = appointment.symptoms ? ` Notes: "${appointment.symptoms}"` : '';

  // 1. Notify Doctor
  await addNotification({
    recipient_id: doctorRecipientId,
    recipient_email: doctorEmail,
    recipient_role: 'doctor',
    appointment_id: appointment.id,
    type: 'booking',
    title: 'New Patient Appointment Booked',
    message: `${patientName} booked a consultation with you on ${appointment.appointment_date} at ${appointment.slot_time} (${opdRoom}).${symptomsNote}`,
  });

  // 2. Notify Patient
  await addNotification({
    recipient_id: appointment.patient_id,
    recipient_email: patientEmail,
    recipient_role: 'patient',
    appointment_id: appointment.id,
    type: 'booking',
    title: 'Appointment Confirmed',
    message: `Your consultation with ${doctorName} on ${appointment.appointment_date} at ${appointment.slot_time} (${opdRoom}) is confirmed. Please arrive 15 minutes early.`,
  });
}

/**
 * Notify Patient when Doctor marks consultation as completed
 */
export async function notifyAppointmentCompleted(appointment: Appointment): Promise<void> {
  const doctorName = appointment.doctor?.profile?.full_name || 'Your Doctor';
  await addNotification({
    recipient_id: appointment.patient_id,
    recipient_email: appointment.patient?.email,
    recipient_role: 'patient',
    appointment_id: appointment.id,
    type: 'system',
    title: 'Consultation Marked Completed',
    message: `Your appointment with ${doctorName} on ${appointment.appointment_date} at ${appointment.slot_time} has been marked completed.`,
  });
}

/**
 * Helper to dispatch appointment cancellation alerts to both the Doctor and the Patient
 * 
 * - If Patient cancels -> Doctor receives alert that patient cancelled and slot is now freed.
 * - If Doctor cancels -> Patient receives alert that doctor cancelled with reschedule guidance.
 * - If Admin cancels  -> Both Doctor and Patient receive cancellation alerts.
 */
export async function notifyAppointmentCancelled(
  appointment: Appointment,
  cancelledBy: { name: string; role: UserRole; id?: string },
  cancellationReason?: string
): Promise<{
  success: boolean;
  patientReceipt?: CancellationEmailReceipt;
  doctorReceipt?: CancellationEmailReceipt;
}> {
  const doctorName = appointment.doctor?.profile?.full_name || 'Assigned Doctor';
  const patientName = appointment.patient?.full_name || 'Patient';
  const dateStr = appointment.appointment_date;
  const timeStr = appointment.slot_time;
  const reasonText = cancellationReason ? ` Reason: "${cancellationReason}"` : '';

  // 1. Dispatch official cancellation email notifications to verified email accounts of both Patient and Doctor
  const emailResult = await sendAppointmentCancellationEmails(
    appointment,
    cancelledBy,
    cancellationReason
  );

  const patientEmail = emailResult.patientReceipt?.recipient_email || appointment.patient?.email;
  const doctorEmail = emailResult.doctorReceipt?.recipient_email || appointment.doctor?.profile?.email;
  const doctorRecipientId =
    appointment.doctor?.profile_id ||
    appointment.doctor?.profile?.id ||
    appointment.doctor_id;

  const patientEmailNote = emailResult.patientReceipt
    ? ` 📧 Cancellation notification email sent to verified account: ${emailResult.patientReceipt.recipient_email}.`
    : '';
  const doctorEmailNote = emailResult.doctorReceipt
    ? ` 📧 Cancellation notification email sent to verified account: ${emailResult.doctorReceipt.recipient_email}.`
    : '';

  // 2. Notify Doctor if patient or admin cancelled
  if (cancelledBy.role !== 'doctor') {
    await addNotification({
      recipient_id: doctorRecipientId,
      recipient_email: doctorEmail,
      recipient_role: 'doctor',
      appointment_id: appointment.id,
      type: 'cancellation',
      cancelled_by_name: cancelledBy.name,
      cancelled_by_role: cancelledBy.role,
      cancellation_reason: cancellationReason,
      title: 'Appointment Cancelled by Patient',
      message: `${cancelledBy.name} has cancelled their consultation scheduled for ${dateStr} at ${timeStr}.${reasonText} The OPD slot has been automatically reopened for other patients.${doctorEmailNote}`,
    });
  }

  // 3. Notify Patient if doctor or admin cancelled
  if (cancelledBy.role !== 'patient') {
    await addNotification({
      recipient_id: appointment.patient_id,
      recipient_email: patientEmail,
      recipient_role: 'patient',
      appointment_id: appointment.id,
      type: 'cancellation',
      cancelled_by_name: cancelledBy.name,
      cancelled_by_role: cancelledBy.role,
      cancellation_reason: cancellationReason,
      title: 'Appointment Cancelled by Doctor / Clinic',
      message: `${cancelledBy.name} cancelled your consultation scheduled for ${dateStr} at ${timeStr}.${reasonText} Your slot has been released. You may book another consultation or choose another specialist anytime.${patientEmailNote}`,
    });
  }

  // 4. Send confirmation notice to the party who requested cancellation
  if (cancelledBy.role === 'patient') {
    await addNotification({
      recipient_id: appointment.patient_id,
      recipient_email: patientEmail,
      recipient_role: 'patient',
      appointment_id: appointment.id,
      type: 'cancellation',
      cancelled_by_name: cancelledBy.name,
      cancelled_by_role: 'patient',
      cancellation_reason: cancellationReason,
      title: 'Appointment Cancelled Successfully',
      message: `Your appointment with ${doctorName} on ${dateStr} at ${timeStr} has been successfully cancelled.${reasonText} The slot has been freed.${patientEmailNote}`,
    });
  } else if (cancelledBy.role === 'doctor') {
    await addNotification({
      recipient_id: doctorRecipientId,
      recipient_email: doctorEmail,
      recipient_role: 'doctor',
      appointment_id: appointment.id,
      type: 'cancellation',
      cancelled_by_name: cancelledBy.name,
      cancelled_by_role: 'doctor',
      cancellation_reason: cancellationReason,
      title: 'Appointment Cancellation Acknowledged',
      message: `You cancelled the consultation with patient ${patientName} on ${dateStr} at ${timeStr}.${reasonText} The patient has been alerted.${doctorEmailNote}`,
    });
  }

  return emailResult;
}
