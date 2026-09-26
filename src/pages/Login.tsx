/**
 * @file src/pages/Login.tsx
 * @description ClinicBook Authentication Page (Sign In & Sign Up with Role Routing)
 * 
 * FOR BEGINNERS:
 * This page handles both logging into an existing account and registering a new account.
 * - We consume our custom `useAuth()` hook from `src/context/AuthContext.tsx`.
 * - When users log in or sign up, we inspect their `role` ('patient', 'doctor', or 'admin')
 *   and automatically route them using `useNavigate()` to their respective dashboard!
 * - Includes quick 1-click evaluation buttons so university instructors can test all 3 roles instantly.
 */

import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  LogIn, 
  UserPlus, 
  User, 
  Stethoscope, 
  ShieldCheck, 
  Lock, 
  Mail, 
  Phone, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles,
  ArrowRight,
  Info,
  Copy,
  Check,
  Code2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { EmailVerificationView } from '../components/EmailVerificationView';

export const Login: React.FC = () => {
  const { signIn, signUp, demoLogin, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Mode: 'login' | 'register'
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  // View mode including email verification
  const [viewMode, setViewMode] = useState<'form' | 'verify'>('form');
  const [verificationEmail, setVerificationEmail] = useState<string>('');
  const [verificationRole, setVerificationRole] = useState<UserRole>('patient');
  const [verificationBackupCode, setVerificationBackupCode] = useState<string | undefined>(undefined);
  const [isEmailUnverifiedWarning, setIsEmailUnverifiedWarning] = useState<boolean>(false);

  // Form input states
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('patient');

  // Doctor-specific registration fields
  const [specialization, setSpecialization] = useState<string>('General Physician');
  const [customSpecialization, setCustomSpecialization] = useState<string>('');
  const [experience, setExperience] = useState<number>(5);
  const [consultationFee, setConsultationFee] = useState<number>(600);
  const [opdRoom, setOpdRoom] = useState<string>('OPD Room 106');
  const [bio, setBio] = useState<string>('');

  // UI status states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDbTriggerError, setIsDbTriggerError] = useState<boolean>(false);
  const [copiedSql, setCopiedSql] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const FIX_TRIGGER_SQL = `-- 1-Click Fix for Supabase Profile & Doctor Trigger:
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  assigned_role public.user_role;
  raw_role_text TEXT;
BEGIN
  raw_role_text := LOWER(COALESCE(NEW.raw_user_meta_data->>'role', 'patient'));
  IF raw_role_text = 'doctor' THEN
    assigned_role := 'doctor'::public.user_role;
  ELSIF raw_role_text = 'admin' THEN
    assigned_role := 'admin'::public.user_role;
  ELSE
    assigned_role := 'patient'::public.user_role;
  END IF;

  BEGIN
    INSERT INTO public.profiles (id, full_name, email, role, phone)
    VALUES (
      NEW.id,
      COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(COALESCE(NEW.email, 'User'), '@', 1)),
      COALESCE(NEW.email, ''),
      assigned_role,
      COALESCE(NEW.raw_user_meta_data->>'phone', '')
    )
    ON CONFLICT (id) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      phone = EXCLUDED.phone;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user profile notice: %', SQLERRM;
  END;

  IF assigned_role = 'doctor' THEN
    BEGIN
      INSERT INTO public.doctors (id, profile_id, specialization, experience, consultation_fee, bio, opd_room)
      VALUES (
        NEW.id::text,
        NEW.id,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'specialization', ''), 'General Physician'),
        COALESCE((NEW.raw_user_meta_data->>'experience')::integer, 5),
        COALESCE((NEW.raw_user_meta_data->>'consultation_fee')::numeric, 600),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'bio', ''), 'Consultant Doctor at ClinicBook Nepal.'),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'opd_room', ''), 'OPD Room 106')
      )
      ON CONFLICT (id) DO UPDATE SET
        profile_id = EXCLUDED.profile_id,
        specialization = EXCLUDED.specialization,
        experience = EXCLUDED.experience,
        consultation_fee = EXCLUDED.consultation_fee,
        bio = EXCLUDED.bio,
        opd_room = EXCLUDED.opd_room;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'handle_new_user doctor notice: %', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON TABLE public.profiles TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON TABLE public.doctors TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, anon, authenticated, service_role, supabase_auth_admin;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`;

  const copyFixSql = () => {
    navigator.clipboard.writeText(FIX_TRIGGER_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  /**
   * Helper function: Redirects user to their appropriate role-based dashboard
   */
  const redirectToRoleDashboard = (role: UserRole) => {
    if (role === 'doctor') {
      navigate('/doctor');
    } else if (role === 'admin') {
      navigate('/admin');
    } else {
      navigate('/patient');
    }
  };

  /**
   * Handle Form Submission (Login or Registration)
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsDbTriggerError(false);
    setSuccessMessage(null);

    // Basic Form Validation
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }

    if (isRegistering && !fullName.trim()) {
      setErrorMessage('Please provide your full name for clinic records.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      if (isRegistering) {
        // Sign Up Flow
        const finalSpec = specialization === 'Other Specialization'
          ? (customSpecialization.trim() || 'General Physician')
          : specialization;

        const formattedFullName = selectedRole === 'doctor' && !fullName.trim().toLowerCase().startsWith('dr')
          ? `Dr. ${fullName.trim()}`
          : fullName.trim();

        const result = await signUp(
          email,
          password,
          formattedFullName,
          selectedRole,
          phone,
          selectedRole === 'doctor'
            ? {
                specialization: finalSpec,
                experience: Number(experience) || 5,
                consultationFee: Number(consultationFee) || 600,
                bio: bio.trim() || `Consultant ${finalSpec} with ${experience || 5}+ years clinical experience at ClinicBook Nepal.`,
                opdRoom: opdRoom.trim() || 'OPD Room 106',
              }
            : undefined
        );
        if (!result.success) {
          setErrorMessage(result.error || 'Failed to create account.');
          setIsDbTriggerError(Boolean(result.isDatabaseTriggerError));
          setIsLoading(false);
          return;
        }

        // Seamless transition to Email Verification
        setVerificationEmail(email.trim().toLowerCase());
        setVerificationRole(selectedRole);
        setVerificationBackupCode(result.simulatedVerificationCode);
        setViewMode('verify');
        setIsLoading(false);
        return;
      } else {
        // Sign In Flow
        const result = await signIn(email, password);
        if (!result.success) {
          if (result.isEmailNotConfirmed) {
            setIsEmailUnverifiedWarning(true);
            setVerificationEmail(email.trim().toLowerCase());
            setVerificationRole(selectedRole);
          }
          setErrorMessage(result.error || 'Invalid credentials. Please check your email and password.');
          setIsLoading(false);
          return;
        }

        setSuccessMessage('Signed in successfully! Loading your dashboard...');
        setTimeout(() => {
          // If the signed-in profile exists, route to their role dashboard
          if (profile?.role) {
            redirectToRoleDashboard(profile.role);
          } else {
            // Determine role by email pattern or default to patient
            const role = email.includes('doctor') ? 'doctor' : email.includes('admin') ? 'admin' : 'patient';
            redirectToRoleDashboard(role);
          }
        }, 1000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle 1-Click Demo Evaluation Login
   */
  const handleQuickDemoLogin = (role: UserRole) => {
    demoLogin(role);
    setSuccessMessage(`Switched to Demo ${role.toUpperCase()} session! Redirecting...`);
    setTimeout(() => {
      redirectToRoleDashboard(role);
    }, 600);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: Main Login & Register Form Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          
          {viewMode === 'verify' ? (
            <EmailVerificationView
              email={verificationEmail || email}
              role={verificationRole}
              fullName={fullName}
              backupCode={verificationBackupCode}
              onVerified={() => {
                setSuccessMessage('Email verified successfully! Welcome to ClinicBook Nepal.');
                setTimeout(() => {
                  redirectToRoleDashboard(verificationRole);
                }, 800);
              }}
              onBackToRegister={() => {
                setViewMode('form');
                setIsRegistering(true);
                setErrorMessage(null);
              }}
              onSwitchToSignIn={() => {
                setViewMode('form');
                setIsRegistering(false);
                setErrorMessage(null);
                setIsEmailUnverifiedWarning(false);
              }}
            />
          ) : (
            <>
              {/* Header & Toggle */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {isRegistering ? 'Create ClinicBook Account' : 'Sign in to ClinicBook'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {isRegistering
                      ? 'Join our centralized healthcare booking platform in Nepal'
                      : 'Access your appointments, patient queues, and clinic records'}
                  </p>
                </div>

                {/* Mode Switcher Tabs */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    id="tab-signin"
                    onClick={() => {
                      setIsRegistering(false);
                      setErrorMessage(null);
                      setIsEmailUnverifiedWarning(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      !isRegistering
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    id="tab-register"
                    onClick={() => {
                      setIsRegistering(true);
                      setErrorMessage(null);
                      setIsEmailUnverifiedWarning(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      isRegistering
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {/* Unverified Email Warning Banner */}
              {isEmailUnverifiedWarning && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                  <div className="space-y-0.5">
                    <span className="font-bold text-amber-950 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-amber-700" />
                      Email Verification Pending
                    </span>
                    <p className="text-amber-800">
                      Your account requires email confirmation before signing in.
                    </p>
                  </div>
                  <button
                    type="button"
                    id="btn-verify-now-from-signin"
                    onClick={() => {
                      setVerificationEmail(email.trim().toLowerCase());
                      setVerificationRole(selectedRole);
                      setViewMode('verify');
                      setErrorMessage(null);
                    }}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shrink-0 transition-colors shadow-2xs text-center"
                  >
                    Verify Email Code
                  </button>
                </div>
              )}

          {/* Alert Messages (Error / Success) */}
          {errorMessage && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-3 text-rose-900 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold text-rose-900 text-sm">
                    {isDbTriggerError ? 'Supabase Database Trigger Configuration Required' : 'Authentication Error'}
                  </span>
                  <p className="text-rose-800 leading-relaxed">{errorMessage}</p>
                </div>
              </div>

              {/* Actionable Solution Card for Supabase Database Error */}
              {isDbTriggerError && (
                <div className="mt-3 pt-3 border-t border-rose-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-rose-950 flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-rose-700" />
                      Quick Fix: Run this in Supabase SQL Editor
                    </span>
                    <button
                      type="button"
                      onClick={copyFixSql}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-rose-100 border border-rose-300 rounded-lg text-[11px] font-medium text-rose-800 transition-colors shadow-2xs"
                    >
                      {copiedSql ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-rose-600" />
                          <span>Copy SQL Fix</span>
                        </>
                      )}
                    </button>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] text-rose-800/90 pl-1">
                    <li>Open your <a href="https://supabase.com/dashboard/project/aigndbzdpsqsmreujqyh/sql" target="_blank" rel="noreferrer" className="underline font-semibold hover:text-rose-950">Supabase SQL Editor</a>.</li>
                    <li>Click <strong>New Query</strong>, paste the copied SQL, and click <strong>Run</strong>.</li>
                    <li>Then come back here and click Register again — it will succeed immediately!</li>
                  </ol>
                </div>
              )}
            </div>
          )}

          {successMessage && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-emerald-900 text-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-emerald-900 text-sm block mb-0.5">Success</span>
                <p className="text-emerald-800 leading-relaxed">{successMessage}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4" id="auth-main-form">
            
            {/* If Registering: Name & Role Selection */}
            {isRegistering && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Legal Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="input-full-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Adhikari"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* Role Selection Cards */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Select Your Role in the Clinic <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    
                    {/* Patient Option */}
                    <button
                      type="button"
                      id="role-option-patient"
                      onClick={() => setSelectedRole('patient')}
                      className={`p-3 rounded-xl border text-left transition-all flex sm:flex-col items-center sm:items-start gap-2.5 ${
                        selectedRole === 'patient'
                          ? 'border-blue-600 bg-blue-50/70 text-blue-900 ring-2 ring-blue-500/20'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        selectedRole === 'patient' ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
                      }`}>
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">Patient</div>
                        <div className="text-[11px] text-slate-500 leading-tight">Book doctor slots & history</div>
                      </div>
                    </button>

                    {/* Doctor Option */}
                    <button
                      type="button"
                      id="role-option-doctor"
                      onClick={() => setSelectedRole('doctor')}
                      className={`p-3 rounded-xl border text-left transition-all flex sm:flex-col items-center sm:items-start gap-2.5 ${
                        selectedRole === 'doctor'
                          ? 'border-teal-600 bg-teal-50/70 text-teal-900 ring-2 ring-teal-500/20'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        selectedRole === 'doctor' ? 'bg-teal-600 text-white' : 'bg-teal-100 text-teal-700'
                      }`}>
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">Doctor</div>
                        <div className="text-[11px] text-slate-500 leading-tight">Manage daily appointments</div>
                      </div>
                    </button>

                    {/* Admin Option */}
                    <button
                      type="button"
                      id="role-option-admin"
                      onClick={() => setSelectedRole('admin')}
                      className={`p-3 rounded-xl border text-left transition-all flex sm:flex-col items-center sm:items-start gap-2.5 ${
                        selectedRole === 'admin'
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        selectedRole === 'admin' ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-700'
                      }`}>
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">Clinic Admin</div>
                        <div className="text-[11px] text-slate-500 leading-tight">Staff & analytics control</div>
                      </div>
                    </button>

                  </div>
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone (Nepal)
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      id="input-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+977-98XXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  </div>
                </div>

                {/* Doctor-Specific OPD & Consultation Profile Inputs */}
                {selectedRole === 'doctor' && (
                  <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200/90 space-y-3.5 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 text-teal-900">
                      <Stethoscope className="w-4 h-4 text-teal-600 shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Doctor OPD & Consultation Profile
                      </span>
                    </div>
                    <p className="text-[11px] text-teal-800 leading-relaxed">
                      Your profile will instantly appear in the clinic's doctor roster so patients can view your OPD room, fee, and reserve appointment slots directly.
                    </p>

                    {/* Specialization */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Medical Specialization <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="input-specialization"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
                      >
                        <option value="General Physician">General Physician / Internal Medicine</option>
                        <option value="Cardiology">Cardiology (Heart & Blood Pressure)</option>
                        <option value="Pediatrics (Child Specialist)">Pediatrics (Child Specialist)</option>
                        <option value="Orthopedics & Joint Care">Orthopedics & Joint Care</option>
                        <option value="Dermatology & Skin Care">Dermatology & Skin Care</option>
                        <option value="Neurology">Neurology & Brain Health</option>
                        <option value="Gynecology & Obstetrics">Gynecology & Obstetrics (Women's Health)</option>
                        <option value="ENT / Otorhinolaryngology">ENT (Ear, Nose & Throat)</option>
                        <option value="Psychiatry">Psychiatry & Mental Wellness</option>
                        <option value="Ophthalmology (Eye Care)">Ophthalmology (Eye Care)</option>
                        <option value="Dental Surgery">Dental Surgery & Oral Care</option>
                        <option value="Other Specialization">Other Specialization (Custom)</option>
                      </select>
                    </div>

                    {specialization === 'Other Specialization' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Specify Your Medical Specialization <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          id="input-custom-specialization"
                          required
                          value={customSpecialization}
                          onChange={(e) => setCustomSpecialization(e.target.value)}
                          placeholder="e.g. Gastroenterology, Pulmonology, Nephrology"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
                        />
                      </div>
                    )}

                    {/* Experience & Fee Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Experience (Years)
                        </label>
                        <input
                          type="number"
                          id="input-experience"
                          min="0"
                          max="60"
                          value={experience}
                          onChange={(e) => setExperience(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Consultation Fee (रु NPR)
                        </label>
                        <input
                          type="number"
                          id="input-consultation-fee"
                          min="0"
                          step="50"
                          value={consultationFee}
                          onChange={(e) => setConsultationFee(Math.max(0, parseInt(e.target.value) || 0))}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
                        />
                      </div>
                    </div>

                    {/* OPD Room */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Assigned OPD Consultation Room
                      </label>
                      <input
                        type="text"
                        id="input-opd-room"
                        value={opdRoom}
                        onChange={(e) => setOpdRoom(e.target.value)}
                        placeholder="e.g. OPD Room 106 (Ground Floor)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
                      />
                    </div>

                    {/* Bio / Qualifications */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Professional Bio / Qualifications
                      </label>
                      <textarea
                        id="input-doctor-bio"
                        rows={2}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="e.g. Senior Consultant with expertise in outpatient treatment and patient recovery."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white resize-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Email Address */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  id="input-email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. name@clinicbook.np"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="password"
                  id="input-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              id="submit-auth-btn"
              disabled={isLoading}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl font-semibold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  {isRegistering ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                  <span>{isRegistering ? 'Register as ' + selectedRole.toUpperCase() : 'Sign In to Portal'}</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </form>

          {/* Toggle Helper Footer */}
          <div className="text-center pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setErrorMessage(null);
                setIsEmailUnverifiedWarning(false);
              }}
              className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
            >
              {isRegistering
                ? 'Already have an account? Sign In'
                : "Don't have an account? Register Here"}
            </button>
          </div>

            </>
          )}

        </div>

        {/* RIGHT COLUMN: 1-Click Role Testing & Supabase Info */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* 1. Quick One-Click Demo Role Switcher */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h2>1-Click University Demo Logins</h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              For quick instructor grading and demonstration, click any role below to sign in instantly with preset credentials:
            </p>

            <div className="space-y-2.5">
              
              {/* Patient Demo */}
              <button
                type="button"
                id="demo-login-patient"
                onClick={() => handleQuickDemoLogin('patient')}
                className="w-full p-3 rounded-xl bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200/80 text-left transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-semibold text-xs">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Aarav Sharma (Patient)</div>
                    <div className="text-[11px] text-slate-500">Test appointment booking & slots</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-blue-700 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </button>

              {/* Doctor Demo */}
              <button
                type="button"
                id="demo-login-doctor"
                onClick={() => handleQuickDemoLogin('doctor')}
                className="w-full p-3 rounded-xl bg-teal-50/70 hover:bg-teal-100/80 border border-teal-200/80 text-left transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-semibold text-xs">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Dr. Anjali Shrestha (Doctor)</div>
                    <div className="text-[11px] text-slate-500">Test daily patient consultation queue</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </button>

              {/* Admin Demo */}
              <button
                type="button"
                id="demo-login-admin"
                onClick={() => handleQuickDemoLogin('admin')}
                className="w-full p-3 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/80 text-left transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-semibold text-xs">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Pratik Shrestha (Admin)</div>
                    <div className="text-[11px] text-slate-500">Test clinic statistics & doctor roster</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-indigo-700 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
              </button>

            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
