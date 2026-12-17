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
  Code2,
  Eye,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

export const Login: React.FC = () => {
  const { signIn, signUp, demoLogin, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Mode: 'login' | 'register'
  const [isRegistering, setIsRegistering] = useState<boolean>(false);


  // Form input states
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

    if (isRegistering && password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please check both password boxes.');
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
          setIsLoading(false);
          return;
        }

        // Seamless transition straight to Dashboard (No email verification needed)
        setSuccessMessage('Account created successfully! Logging you in...');
        setTimeout(() => {
          redirectToRoleDashboard(result.profile?.role || selectedRole);
        }, 800);
        setIsLoading(false);
        return;
      } else {
        // Sign In Flow
        const result = await signIn(email, password);
        if (!result.success) {
          setErrorMessage(result.error || 'Invalid credentials. Please check your email and password.');
          setIsLoading(false);
          return;
        }

        setSuccessMessage('Signed in successfully! Loading your dashboard...');
        setTimeout(() => {
          const resolvedRole: UserRole =
            result.profile?.role ||
            profile?.role ||
            (email.includes('doctor') ? 'doctor' : email.includes('admin') ? 'admin' : 'patient');
          redirectToRoleDashboard(resolvedRole);
        }, 800);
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
                      setConfirmPassword('');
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
                      setConfirmPassword('');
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



          {/* Alert Messages (Error / Success) */}
          {errorMessage && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-rose-900 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold text-rose-900 text-sm">
                    Authentication Error
                  </span>
                  <p className="text-rose-800 leading-relaxed">{errorMessage}</p>
                </div>
              </div>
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
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="input-password"
                  required
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter (Register only) */}
              {isRegistering && password.length > 0 && (() => {
                let score = 0;
                if (password.length >= 6) score++;
                if (password.length >= 8) score++;
                if (/[0-9]/.test(password)) score++;
                if (/[A-Z]/.test(password) || /[^A-Za-z0-9]/.test(password)) score++;

                const strength =
                  score <= 1
                    ? { label: 'Weak', color: 'bg-rose-500', text: 'text-rose-600', width: 'w-1/3' }
                    : score <= 3
                    ? { label: 'Medium', color: 'bg-amber-500', text: 'text-amber-600', width: 'w-2/3' }
                    : { label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-600', width: 'w-full' };

                return (
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${strength.color} ${strength.width} transition-all duration-300`} />
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">Use 8+ chars with numbers or symbols</span>
                      <span className={`font-semibold ${strength.text}`}>{strength.label}</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Confirm Password (Register only) */}
            {isRegistering && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="input-confirm-password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 ${
                      confirmPassword.length > 0 && confirmPassword !== password
                        ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                        : confirmPassword.length > 0 && confirmPassword === password
                        ? 'border-emerald-400 focus:ring-emerald-500 focus:border-emerald-500'
                        : 'border-slate-300 focus:ring-blue-500 focus:border-blue-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p
                    className={`mt-1 text-[11px] font-medium flex items-center gap-1 ${
                      confirmPassword === password ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {confirmPassword === password ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Passwords match
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" /> Passwords do not match
                      </>
                    )}
                  </p>
                )}
              </div>
            )}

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
                setConfirmPassword('');
              }}

              className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
            >
              {isRegistering
                ? 'Already have an account? Sign In'
                : "Don't have an account? Register Here"}
            </button>
          </div>


        </div>

        {/* RIGHT COLUMN: 1-Click Role Testing & System Info */}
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
