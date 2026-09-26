/**
 * @file src/components/EmailPreviewModal.tsx
 * @description Dialog modal allowing users to inspect the exact cancellation emails
 * dispatched to the verified email accounts of the Patient and Doctor.
 */

import React, { useState } from 'react';
import {
  Mail,
  X,
  CheckCircle2,
  Copy,
  Check,
  RotateCcw,
  User,
  Stethoscope,
  Clock,
  ShieldCheck,
  FileText,
  Code
} from 'lucide-react';
import { CancellationEmailReceipt } from '../types';
import { resendCancellationEmail } from '../services/emailService';

interface EmailPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientReceipt?: CancellationEmailReceipt | null;
  doctorReceipt?: CancellationEmailReceipt | null;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  isOpen,
  onClose,
  patientReceipt,
  doctorReceipt,
}) => {
  const [activeTab, setActiveTab] = useState<'patient' | 'doctor'>('patient');
  const [viewFormat, setViewFormat] = useState<'html' | 'text'>('html');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  // Selected receipt based on active tab
  const currentReceipt = activeTab === 'patient' ? patientReceipt : doctorReceipt;

  const handleCopyText = () => {
    if (!currentReceipt) return;
    navigator.clipboard.writeText(currentReceipt.plain_text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleResend = async () => {
    if (!currentReceipt) return;
    setIsResending(true);
    setResendSuccess(null);
    try {
      await resendCancellationEmail(currentReceipt.id);
      setResendSuccess(`Cancellation email redelivered to ${currentReceipt.recipient_email}!`);
      setTimeout(() => setResendSuccess(null), 3000);
    } catch (e) {
      console.error('Failed to resend email:', e);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      id="email-preview-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="email-preview-modal-card"
        className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-blue-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <span>Dispatched Cancellation Notification Email</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                  Verified Delivery
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Official notices dispatched to registered and verified email accounts
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-email-preview-btn"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection Bar (Patient Email vs Doctor Email) */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="tab-patient-email"
              onClick={() => {
                setActiveTab('patient');
                setResendSuccess(null);
              }}
              className={`pb-3 px-3 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'patient'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Patient's Received Email</span>
              {patientReceipt && (
                <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded-md font-mono">
                  {patientReceipt.recipient_email}
                </span>
              )}
            </button>

            <button
              type="button"
              id="tab-doctor-email"
              onClick={() => {
                setActiveTab('doctor');
                setResendSuccess(null);
              }}
              className={`pb-3 px-3 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'doctor'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              <span>Doctor's Received Email</span>
              {doctorReceipt && (
                <span className="text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded-md font-mono">
                  {doctorReceipt.recipient_email}
                </span>
              )}
            </button>
          </div>

          {/* HTML vs Plain Text format switch */}
          <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg mb-2">
            <button
              type="button"
              onClick={() => setViewFormat('html')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all ${
                viewFormat === 'html'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code className="w-3 h-3" />
              <span>Rendered HTML</span>
            </button>
            <button
              type="button"
              onClick={() => setViewFormat('text')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all ${
                viewFormat === 'text'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3 h-3" />
              <span>Plain Text</span>
            </button>
          </div>
        </div>

        {/* Resend success notice */}
        {resendSuccess && (
          <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{resendSuccess}</span>
          </div>
        )}

        {/* Email Metadata Envelope Bar */}
        {currentReceipt ? (
          <div className="px-6 py-3 bg-white border-b border-slate-100 space-y-1.5 text-xs shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="font-semibold text-slate-500 w-16">Subject:</span>
                <span className="font-bold text-slate-900">{currentReceipt.subject}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                <Clock className="w-3.5 h-3.5" />
                <span>{new Date(currentReceipt.sent_at).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="font-semibold text-slate-500 w-16">To:</span>
                <span className="font-bold text-slate-900">{currentReceipt.recipient_name}</span>
                <span className="text-slate-400 font-mono text-[11px]">&lt;{currentReceipt.recipient_email}&gt;</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Account
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="font-semibold text-slate-500">From:</span>
                <span className="text-slate-600 font-mono text-[11px]">{currentReceipt.sender}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-slate-500 text-sm">
            No receipt record found for this recipient.
          </div>
        )}

        {/* Email Content Body Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/70">
          {currentReceipt && (
            viewFormat === 'html' ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div
                  className="prose prose-sm max-w-none p-2 sm:p-6"
                  dangerouslySetInnerHTML={{ __html: currentReceipt.html_content }}
                />
              </div>
            ) : (
              <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl font-mono text-xs leading-relaxed whitespace-pre-wrap shadow-inner overflow-x-auto">
                {currentReceipt.plain_text}
              </div>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Delivery status: <strong>Delivered to inbox</strong> via ClinicBook Notification Engine</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="copy-cancellation-email-btn"
              onClick={handleCopyText}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Content</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="resend-cancellation-email-btn"
              onClick={handleResend}
              disabled={isResending}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-2xs disabled:opacity-60"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
              <span>{isResending ? 'Resending...' : 'Send Another Copy'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-xs transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
