/**
 * @file src/services/notificationService.ts
 * @description Centralized notification system for alerts to doctors, patients, and clinic staff.
 * Handles appointment cancellation alerts, real-time unread badges, and local persistence.
 */

import { AppNotification, Appointment, CancellationEmailReceipt, UserRole } from '../types';
import { sendAppointmentCancellationEmails } from './emailService';

export { sendAppointmentCancellationEmails } from './emailService';

const STORAGE_KEY = 'clinicbook_notifications_v1';

// Initial sample notifications for preview & testing
const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-init-001',
    recipient_id: 'doc-001',
    recipient_role: 'doctor',
    title: 'OPD Queue Active',
    message: 'Welcome to ClinicBook Doctor OPD. 3 patient consultations scheduled for today.',
    type: 'system',
    read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'notif-init-002',
    recipient_id: 'demo-patient-001',
    recipient_role: 'patient',
    title: 'Appointment Confirmed',
    message: 'Your consultation with Dr. Anjali Shrestha has been confirmed. Please arrive 15 minutes early.',
    type: 'booking',
    read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
];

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
 * Get notifications filtered for a specific user ID and/or role
 */
export async function getNotifications(
  recipientId?: string,
  recipientRole?: UserRole
): Promise<AppNotification[]> {
  const all = loadAllNotifications();

  return all
    .filter((n) => {
      // 1. Broad administrative access sees all
      if (recipientRole === 'admin') return true;

      // 2. Exact recipient ID match
      if (recipientId && n.recipient_id === recipientId) return true;

      // 3. System-wide broadcast to all
      if (n.recipient_id === 'all') return true;

      // 4. Role-based broadcast
      if (recipientRole && n.recipient_role === recipientRole && (!n.recipient_id || n.recipient_id === 'all')) {
        return true;
      }

      return false;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/**
 * Get count of unread notifications for a user/role
 */
export async function getUnreadCount(
  recipientId?: string,
  recipientRole?: UserRole
): Promise<number> {
  const notifs = await getNotifications(recipientId, recipientRole);
  return notifs.filter((n) => !n.read).length;
}

/**
 * Add a new notification
 */
export async function addNotification(
  notificationData: Omit<AppNotification, 'id' | 'created_at' | 'read'>
): Promise<AppNotification> {
  const all = loadAllNotifications();
  const newNotif: AppNotification = {
    ...notificationData,
    id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    read: false,
    created_at: new Date().toISOString(),
  };

  const updated = [newNotif, ...all];
  saveAllNotifications(updated);
  return newNotif;
}

/**
 * Mark a single notification as read
 */
export async function markAsRead(notificationId: string): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.map((n) => (n.id === notificationId ? { ...n, read: true } : n));
  saveAllNotifications(updated);
}

/**
 * Mark all notifications as read for a given recipient
 */
export async function markAllAsRead(
  recipientId?: string,
  recipientRole?: UserRole
): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.map((n) => {
    const belongsToRecipient =
      (recipientRole === 'admin') ||
      (recipientId && n.recipient_id === recipientId) ||
      (n.recipient_id === 'all') ||
      (recipientRole && n.recipient_role === recipientRole);

    return belongsToRecipient ? { ...n, read: true } : n;
  });

  saveAllNotifications(updated);
}

/**
 * Clear a single notification
 */
export async function clearNotification(notificationId: string): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.filter((n) => n.id !== notificationId);
  saveAllNotifications(updated);
}

/**
 * Clear all notifications for user
 */
export async function clearAllNotifications(
  recipientId?: string,
  recipientRole?: UserRole
): Promise<void> {
  const all = loadAllNotifications();
  const updated = all.filter((n) => {
    const belongsToRecipient =
      (recipientRole === 'admin') ||
      (recipientId && n.recipient_id === recipientId) ||
      (recipientRole && n.recipient_role === recipientRole);

    return !belongsToRecipient;
  });

  saveAllNotifications(updated);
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

  const patientEmailNote = emailResult.patientReceipt
    ? ` 📧 Cancellation notification email sent to verified account: ${emailResult.patientReceipt.recipient_email}.`
    : '';
  const doctorEmailNote = emailResult.doctorReceipt
    ? ` 📧 Cancellation notification email sent to verified account: ${emailResult.doctorReceipt.recipient_email}.`
    : '';

  // 2. Notify Doctor if patient or admin cancelled
  if (cancelledBy.role !== 'doctor') {
    const doctorRecipientId = appointment.doctor?.profile_id || appointment.doctor_id;
    await addNotification({
      recipient_id: doctorRecipientId,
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
    const doctorRecipientId = appointment.doctor?.profile_id || appointment.doctor_id;
    await addNotification({
      recipient_id: doctorRecipientId,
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
