/**
 * @file src/utils/cancellationPolicy.ts
 * @description Helpers for calculating appointment timings and enforcing the 2-hour cancellation rule.
 * 
 * RULE:
 * Patients and Doctors can only cancel appointments if there are 2 or more hours (120 minutes)
 * remaining before the scheduled appointment time.
 */

/**
 * Parses appointment date ("YYYY-MM-DD") and slot time ("10:00 AM", "02:30 PM", etc.)
 * into a JavaScript Date object.
 */
export function parseAppointmentDateTime(dateStr: string, timeStr: string): Date | null {
  if (!dateStr || !timeStr) return null;

  try {
    const dateParts = dateStr.trim().split('-');
    if (dateParts.length !== 3) return null;

    const year = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10) - 1;
    const day = parseInt(dateParts[2], 10);

    const cleanTime = timeStr.trim();
    // Support "09:00 AM", "9:00 AM", "14:30", "2:00 PM"
    const match12 = cleanTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match12) return null;

    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const ampm = match12[3] ? match12[3].toUpperCase() : null;

    if (ampm === 'PM' && hours < 12) {
      hours += 12;
    } else if (ampm === 'AM' && hours === 12) {
      hours = 0;
    }

    const dt = new Date(year, month, day, hours, minutes, 0, 0);
    return isNaN(dt.getTime()) ? null : dt;
  } catch {
    return null;
  }
}

export interface CancellationEligibilityResult {
  canCancel: boolean;
  hoursUntilAppointment: number;
  minutesUntilAppointment: number;
  timeRemainingFormatted: string;
  reason?: string;
  isPast: boolean;
}

/**
 * Validates whether an appointment is eligible for cancellation (minimum 2 hours prior to slot).
 *
 * @param appointmentDate "YYYY-MM-DD"
 * @param slotTime "10:00 AM", "02:30 PM", etc.
 * @param referenceTime Optional reference date (defaults to new Date())
 */
export function checkCancellationEligibility(
  appointmentDate: string,
  slotTime: string,
  referenceTime: Date = new Date()
): CancellationEligibilityResult {
  const aptDate = parseAppointmentDateTime(appointmentDate, slotTime);

  if (!aptDate) {
    return {
      canCancel: true,
      hoursUntilAppointment: 999,
      minutesUntilAppointment: 9999,
      timeRemainingFormatted: 'Date unknown',
      isPast: false,
    };
  }

  const diffMs = aptDate.getTime() - referenceTime.getTime();
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const totalHours = diffMs / (1000 * 60 * 60);

  // 1. Appointment is already in the past or currently running
  if (diffMs <= 0) {
    return {
      canCancel: false,
      hoursUntilAppointment: 0,
      minutesUntilAppointment: 0,
      timeRemainingFormatted: 'Appointment in past',
      isPast: true,
      reason:
        'This appointment has already passed or is currently in progress. Past appointments cannot be cancelled.',
    };
  }

  // Calculate human-friendly remaining time
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  let timeRemainingFormatted = '';
  if (days > 0) {
    timeRemainingFormatted = `${days}d ${hours}h left`;
  } else if (hours > 0) {
    timeRemainingFormatted = `${hours}h ${mins}m left`;
  } else {
    timeRemainingFormatted = `${mins}m left`;
  }

  // 2. Cancellation strictly requires >= 2 hours (120 minutes)
  const MIN_HOURS_REQUIRED = 2;

  if (totalHours < MIN_HOURS_REQUIRED) {
    const formattedShort = hours > 0 ? `${hours} hr ${mins} min` : `${mins} minutes`;
    return {
      canCancel: false,
      hoursUntilAppointment: totalHours,
      minutesUntilAppointment: totalMinutes,
      timeRemainingFormatted,
      isPast: false,
      reason: `Clinic policy requires cancellations to be made at least 2 hours before the scheduled appointment time. Only ${formattedShort} remain before this slot. Please contact the clinic desk directly for urgent assistance.`,
    };
  }

  return {
    canCancel: true,
    hoursUntilAppointment: totalHours,
    minutesUntilAppointment: totalMinutes,
    timeRemainingFormatted,
    isPast: false,
  };
}
