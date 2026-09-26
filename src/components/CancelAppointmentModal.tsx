/**
 * @file src/components/CancelAppointmentModal.tsx
 * @description Modal dialog enforcing the 2-hour cancellation rule and capturing reasons.
 * Alerts both doctors and patients when cancelled.
 */

import React, { useState, useEffect } from 'react';
import { 
  X, 
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Calendar, 
  User, 
  Stethoscope, 
  Phone, 
  ShieldAlert,
  Mail,
  ShieldCheck,
  Eye
} from 'lucide-react';
import { Appointment, CancellationEmailReceipt, UserRole } from '../types';
import { checkCancellationEligibility, CancellationEligibilityResult } from '../utils/cancellationPolicy';
import { getCancellationEmailsByAppointmentId } from '../services/emailService';
import { EmailPreviewModal } from './EmailPreviewModal';

interface CancelAppointmentModalProps {
  isOpen: boolean;
  appointment: Appointment | null;
  onClose: () => void;
  onConfirmCancel: (appointmentId: string, reason: string) => Promise<any>;
  userRole?: UserRole;
}

const COMMON_REASONS = [
  'Recovered / Symptoms resolved',
  'Urgent personal / work schedule conflict',
  'Need to reschedule for another date',
  'Doctor or clinic requested reschedule',
  'Travelling outside Kathmandu',
  'Other reason',
];

export const CancelAppointmentModal: React.FC<CancelAppointmentModalProps> = ({
  isOpen,
  appointment,
  onClose,
  onConfirmCancel,
  userRole = 'patient',
}) => {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [eligibility, setEligibility] = useState<CancellationEligibilityResult | null>(null);
  const [isCancelledSuccess, setIsCancelledSuccess] = useState<boolean>(false);
  const [showEmailPreview, setShowEmailPreview] = useState<boolean>(false);
  const [dispatchedReceipts, setDispatchedReceipts] = useState<{
    patientReceipt: CancellationEmailReceipt | null;
    doctorReceipt: CancellationEmailReceipt | null;
  }>({ patientReceipt: null, doctorReceipt: null });

  useEffect(() => {
    if (appointment) {
      const result = checkCancellationEligibility(
        appointment.appointment_date,
        appointment.slot_time
      );
      setEligibility(result);
      setSelectedReason('');
      setCustomReason('');
      setIsCancelledSuccess(false);
      setShowEmailPreview(false);
    }
  }, [appointment]);

  if (!isOpen || !appointment || !eligibility) return null;

  const doctorName = appointment.doctor?.profile?.full_name || 'Assigned Specialist';
  const patientName = appointment.patient?.full_name || 'Patient';
  const finalReason = selectedReason === 'Other reason'
    ? customReason.trim()
    : (selectedReason ? (customReason.trim() ? `${selectedReason} - ${customReason.trim()}` : selectedReason) : customReason.trim());

  const handleConfirm = async () => {
    if (!eligibility.canCancel && userRole !== 'admin') return;

    setIsSubmitting(true);
    try {
      await onConfirmCancel(appointment.id, finalReason || 'No specific reason provided');
      const receipts = getCancellationEmailsByAppointmentId(appointment.id);
      const pat = receipts.find((r) => r.recipient_role === 'patient') || null;
      const doc = receipts.find((r) => r.recipient_role === 'doctor') || null;
      setDispatchedReceipts({ patientReceipt: pat, doctorReceipt: doc });
      setIsCancelledSuccess(true);
    } catch (e) {
      console.error('Error in cancellation modal:', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div 
        id="cancel-appointment-modal"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      >
        <div 
          className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isCancelledSuccess
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : eligibility.canCancel
                  ? 'bg-rose-50 text-rose-600 border border-rose-200'
                  : 'bg-amber-50 text-amber-600 border border-amber-200'
              }`}>
                {isCancelledSuccess ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : eligibility.canCancel ? (
                  <XCircle className="w-4 h-4" />
                ) : (
                  <Clock className="w-4 h-4" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isCancelledSuccess
                    ? 'Appointment Cancelled'
                    : eligibility.canCancel
                    ? 'Cancel Appointment'
                    : 'Cancellation Restricted'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isCancelledSuccess
                    ? 'Email cancellation notifications dispatched'
                    : 'Clinic Cancellation Policy (2-Hour Prior Requirement)'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Conditional Body: If cancelled, show confirmation of dispatched emails */}
          {isCancelledSuccess ? (
            <div className="p-6 space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-emerald-900">
                  Cancellation Notification Emails Dispatched
                </h4>
                <p className="text-xs text-emerald-700 max-w-sm mx-auto">
                  This appointment has been cancelled. An official notice has been delivered to both the patient and doctor verified email accounts.
                </p>
              </div>

              {/* Verified Email Delivery Summary */}
              <div className="space-y-2 text-xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Verified Accounts Notified
                </div>

                {/* Patient Delivery Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">
                        {patientName} (Patient)
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {dispatchedReceipts.patientReceipt?.recipient_email || appointment.patient?.email || 'patient.verified@clinicbook.np'}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    Delivered
                  </span>
                </div>

                {/* Doctor Delivery Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
                      <Stethoscope className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">
                        {doctorName} (Doctor)
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {dispatchedReceipts.doctorReceipt?.recipient_email || appointment.doctor?.profile?.email || 'doctor.verified@clinicbook.np'}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    Delivered
                  </span>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-xs">
                <div className="font-semibold flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>OPD Consultation Slot Released</span>
                </div>
                <p className="text-[11px] text-blue-700">
                  The consultation slot ({appointment.slot_time} on {appointment.appointment_date}) has been reopened in the central booking schedule.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                <button
                  type="button"
                  id="preview-cancellation-emails-btn"
                  onClick={() => setShowEmailPreview(true)}
                  className="w-full sm:flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Sent Cancellation Emails</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto py-2.5 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Content Body */}
              <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                
                {/* Appointment Summary Box */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-medium">Doctor / Specialist:</span>
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                      {doctorName} ({appointment.doctor?.specialization || 'General Physician'})
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-medium">Patient:</span>
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-blue-600" />
                      {patientName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-medium">Scheduled Date & Time:</span>
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {appointment.appointment_date} &bull; {appointment.slot_time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-slate-500 font-medium">Cancellation Notice:</span>
                    <span className="text-blue-700 font-semibold flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" />
                      Emails sent to patient &amp; doctor verified accounts
                    </span>
                  </div>
                </div>

                {/* ELIGIBILITY CASE A: >= 2 HOURS (ALLOWED) */}
                {eligibility.canCancel ? (
                  <>
                    {/* Positive Policy Banner */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-emerald-900">
                        <span className="font-bold">Eligible for cancellation</span> ({eligibility.timeRemainingFormatted}).
                        <p className="text-[11px] text-emerald-800 mt-0.5">
                          Because this request is made more than 2 hours before the slot time, cancellation is permitted. Official email notices will be dispatched to both verified email accounts and the slot will be reopened.
                        </p>
                      </div>
                    </div>

                    {/* Cancellation Reason Selector */}
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Reason for Cancellation <span className="text-slate-400 font-normal">(sent in notification email)</span>
                      </label>
                      
                      {/* Quick preset chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {COMMON_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => setSelectedReason(selectedReason === reason ? '' : reason)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                              selectedReason === reason
                                ? 'bg-rose-50 text-rose-700 border border-rose-300 shadow-2xs font-semibold'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-transparent'
                            }`}
                          >
                            {reason}
                          </button>
                        ))}
                      </div>

                      {/* Optional Custom note */}
                      <textarea
                        rows={2}
                        value={customReason}
                        onChange={(e) => setCustomReason(e.target.value)}
                        placeholder="Additional notes for the medical team (included in email)..."
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 bg-white"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-100 text-[11px] text-rose-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>Cancelling will immediately release this OPD slot for other patients waiting in queue.</span>
                    </div>
                  </>
                ) : (
                  /* ELIGIBILITY CASE B: < 2 HOURS OR PAST (RESTRICTED) */
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                      <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs text-amber-900">
                        <h4 className="font-bold text-sm">
                          {eligibility.isPast ? 'Appointment Time Has Passed' : 'Within 2-Hour Cancellation Window'}
                        </h4>
                        <p className="text-amber-800 leading-relaxed">
                          {eligibility.reason}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
                      <h5 className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-blue-600" />
                        Need Urgent Assistance?
                      </h5>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        To prevent hospital scheduling conflicts and keep doctor OPD schedules accurate, online cancellations are closed within 2 hours of consultation. If you cannot make it, please call clinic reception directly:
                      </p>
                      <div className="font-semibold text-slate-900 bg-white px-3 py-1.5 rounded-lg border border-slate-200 inline-block font-mono">
                        Kathmandu Polyclinic: +977-1-4234567 / 9801234567
                      </div>
                    </div>

                    {/* Special Admin Override Option */}
                    {userRole === 'admin' && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-2">
                        <span className="font-bold flex items-center gap-1 text-indigo-800">
                          Administrator Override Available
                        </span>
                        <p className="text-[11px] text-indigo-700">
                          As an authenticated Clinic Administrator, you have administrative permission to cancel slots even within 2 hours. Notification emails will be sent to both verified accounts.
                        </p>
                        <button
                          type="button"
                          onClick={handleConfirm}
                          disabled={isSubmitting}
                          className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-xs transition-colors"
                        >
                          {isSubmitting ? 'Processing Override...' : 'Apply Admin Cancellation Override'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  {eligibility.canCancel ? 'Keep Appointment' : 'Close'}
                </button>

                {eligibility.canCancel && (
                  <button
                    type="button"
                    id="btn-confirm-cancel-appointment"
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-all disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isSubmitting ? (
                      'Cancelling Slot & Sending Emails...'
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>Confirm Cancellation &amp; Send Emails</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}

        </div>
      </div>

      {/* Dispatched Email Preview Modal */}
      <EmailPreviewModal
        isOpen={showEmailPreview}
        onClose={() => setShowEmailPreview(false)}
        patientReceipt={dispatchedReceipts.patientReceipt}
        doctorReceipt={dispatchedReceipts.doctorReceipt}
      />
    </>
  );
};
