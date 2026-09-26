/**
 * @file src/components/EmailVerificationView.tsx
 * @description Email Verification component with 6-digit OTP code inputs, link validation, and resend timers.
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Mail, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  ArrowLeft, 
  Sparkles, 
  Check, 
  Copy,
  ExternalLink,
  Info,
  Clock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

interface EmailVerificationViewProps {
  email: string;
  role: UserRole;
  fullName?: string;
  backupCode?: string;
  onVerified: () => void;
  onBackToRegister: () => void;
  onSwitchToSignIn: () => void;
}

export const EmailVerificationView: React.FC<EmailVerificationViewProps> = ({
  email,
  role,
  fullName,
  backupCode: initialBackupCode,
  onVerified,
  onBackToRegister,
  onSwitchToSignIn,
}) => {
  const { verifyEmailOtp, resendVerificationEmail, checkEmailConfirmed } = useAuth();

  // 6-digit OTP state
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Status and feedback
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCheckingLink, setIsCheckingLink] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeBackupCode, setActiveBackupCode] = useState<string | undefined>(initialBackupCode);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Resend cooldown timer (60 seconds)
  const [resendCooldown, setResendCooldown] = useState<number>(60);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  // Handle single digit typing
  const handleDigitChange = (index: number, value: string) => {
    // Only accept numbers
    const cleanValue = value.replace(/\D/g, '');
    
    if (!cleanValue) {
      const newOtp = [...otp];
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    // If typing single digit
    const digit = cleanValue.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);
    setErrorMessage(null);

    // Auto-focus next input
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle keyboard navigation (Backspace, Left/Right arrows)
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle pasting full 6-digit code
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      newOtp[i] = pasted[i] || '';
    }
    setOtp(newOtp);
    setErrorMessage(null);

    const targetIndex = Math.min(pasted.length, 5);
    inputRefs.current[targetIndex]?.focus();
  };

  // Quick auto-fill with backup test code
  const handleAutoFill = () => {
    if (!activeBackupCode) return;
    const digits = activeBackupCode.split('').slice(0, 6);
    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      newOtp[i] = digits[i] || '';
    }
    setOtp(newOtp);
    setErrorMessage(null);
    inputRefs.current[5]?.focus();
  };

  // Copy backup test code
  const handleCopyCode = () => {
    if (!activeBackupCode) return;
    navigator.clipboard.writeText(activeBackupCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // Submit OTP Verification
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const fullCode = otp.join('');
    if (fullCode.length < 6) {
      setErrorMessage('Please enter all 6 digits of the verification code.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await verifyEmailOtp(email, fullCode);
      if (!res.success) {
        setErrorMessage(res.error || 'Invalid verification code. Please check and try again.');
        setIsLoading(false);
        return;
      }

      setStatusNotice('Email verified successfully! Activating your account...');
      setTimeout(() => {
        onVerified();
      }, 1000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification failed. Please try again.');
      setIsLoading(false);
    }
  };

  // Check if link was clicked in inbox
  const handleCheckEmailLink = async () => {
    setIsCheckingLink(true);
    setErrorMessage(null);
    try {
      const res = await checkEmailConfirmed(email);
      if (res.isConfirmed) {
        setStatusNotice('Email confirmed via verification link! Redirecting to your dashboard...');
        setTimeout(() => {
          onVerified();
        }, 1000);
      } else {
        setErrorMessage('Verification link has not been confirmed yet. Please click the link in your email, or enter the 6-digit code below.');
      }
    } catch (err: any) {
      setErrorMessage('Could not verify link status: ' + (err.message || 'Please use 6-digit code'));
    } finally {
      setIsCheckingLink(false);
    }
  };

  // Resend Verification Code
  const handleResendCode = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setErrorMessage(null);

    try {
      const res = await resendVerificationEmail(email);
      if (res.success) {
        setStatusNotice(`A fresh verification code has been dispatched to ${email}.`);
        if (res.newCode) {
          setActiveBackupCode(res.newCode);
        }
        setResendCooldown(60);
      } else {
        setErrorMessage(res.error || 'Failed to resend code. Please try again in a few moments.');
      }
    } catch (err: any) {
      setErrorMessage('Error resending email: ' + (err.message || 'Please try again'));
    } finally {
      setIsResending(false);
    }
  };

  const isComplete = otp.every((digit) => digit.length === 1);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header Banner */}
      <div className="text-center space-y-3 pb-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 shadow-xs mb-1">
          <Mail className="w-8 h-8 text-blue-600 animate-pulse" />
        </div>

        <div>
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-blue-100 text-blue-800 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
            Verification Required
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Verify Your Email Address
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-md mx-auto">
            To activate your <span className="font-semibold text-slate-900 capitalize">{role}</span> account, please enter the 6-digit confirmation code sent to:
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono font-semibold text-slate-800">
            <Mail className="w-3.5 h-3.5 text-slate-500" />
            <span>{email}</span>
          </div>
        </div>
      </div>

      {/* Alert Notices */}
      {errorMessage && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-900 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-950">Verification Notice</span>
            <p className="text-rose-800 leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      {statusNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-emerald-900 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-emerald-800 font-medium leading-relaxed">{statusNotice}</p>
        </div>
      )}

      {/* 6-Digit OTP Form */}
      <form onSubmit={handleVerifyOtp} className="space-y-5" id="verify-otp-form">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2 text-center">
            Enter 6-Digit Security Code
          </label>
          <div className="flex items-center justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                id={`otp-input-${index}`}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className={`w-11 h-13 sm:w-13 sm:h-14 text-center text-xl sm:text-2xl font-bold font-mono rounded-xl border transition-all ${
                  digit
                    ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-2 ring-blue-500/20'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          id="btn-confirm-email-otp"
          disabled={isLoading || !isComplete}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl font-semibold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Verifying Code...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Verify & Activate Account</span>
            </>
          )}
        </button>
      </form>

      {/* Alternative Email Link Verification */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-xs text-slate-500 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Clicked the link in your email?</span>
        </div>
        <button
          type="button"
          id="btn-check-link-status"
          onClick={handleCheckEmailLink}
          disabled={isCheckingLink}
          className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
        >
          {isCheckingLink ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Checking status...</span>
            </>
          ) : (
            <>
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Check Confirmation Link</span>
            </>
          )}
        </button>
      </div>

      {/* Resend Code Section */}
      <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-center space-y-2">
        <div className="text-xs text-slate-600">
          Didn't receive the email? Check your spam/junk folder or request a new code.
        </div>
        <button
          type="button"
          id="btn-resend-verification-email"
          onClick={handleResendCode}
          disabled={resendCooldown > 0 || isResending}
          className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
          <span>
            {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Verification Code'}
          </span>
        </button>
      </div>

      {/* Testing & Developer Convenience Code Display */}
      {activeBackupCode && (
        <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/90 text-amber-900 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold flex items-center gap-1 text-amber-950">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Fast Testing / Demo Code</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-amber-100 border border-amber-300 text-[11px] font-semibold text-amber-800 transition-colors"
                title="Copy code"
              >
                {copiedCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-amber-700" />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                id="btn-autofill-otp"
                onClick={handleAutoFill}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-2xs transition-colors"
              >
                <span>Auto-fill</span>
              </button>
            </div>
          </div>
          <p className="text-amber-800/90 text-[11px] leading-relaxed">
            If testing with a placeholder email or if free-tier Supabase email delivery is rate-limited, use backup code: <span className="font-mono font-bold text-amber-950 bg-amber-200/60 px-1.5 py-0.5 rounded tracking-wider">{activeBackupCode}</span>
          </p>
        </div>
      )}

      {/* Back and Switch Options */}
      <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
        <button
          type="button"
          onClick={onBackToRegister}
          className="hover:text-slate-800 inline-flex items-center gap-1 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Edit Registration Info</span>
        </button>

        <button
          type="button"
          onClick={onSwitchToSignIn}
          className="hover:text-blue-600 font-semibold transition-colors"
        >
          Switch to Sign In
        </button>
      </div>

    </div>
  );
};
