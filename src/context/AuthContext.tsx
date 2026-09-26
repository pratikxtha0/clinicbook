/**
 * @file src/context/AuthContext.tsx
 * @description React Context Provider for Global Authentication State
 * 
 * FOR BEGINNERS:
 * In React, "Context" allows us to share state (like who is currently logged in)
 * across EVERY component in our app without passing props manually through every single file.
 * 
 * We provide:
 * 1. `profile` - Current user info (name, email, role: 'patient' | 'doctor' | 'admin')
 * 2. `signIn` - Authenticate with email & password via Supabase
 * 3. `signUp` - Create a new account with role selection
 * 4. `signOut` - Clear the session
 * 5. `demoLogin` - Quick 1-click test login for university evaluation & presentations!
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { getUserProfile, upsertUserProfile } from '../services/authService';
import { UserProfile, UserRole } from '../types';
import { registerDoctorProfile } from '../services/appointmentService';

// Preset sample demo profiles for Nepal clinic testing
export const DEMO_PROFILES: Record<UserRole, UserProfile> = {
  patient: {
    id: 'demo-patient-001',
    full_name: 'Aarav Sharma',
    email: 'aarav.sharma@gmail.com',
    role: 'patient',
    phone: '+977-9841234567',
  },
  doctor: {
    id: 'demo-doctor-001',
    full_name: 'Dr. Anjali Shrestha (MD, Cardiology)',
    email: 'anjali.shrestha@clinicbook.np',
    role: 'doctor',
    phone: '+977-9851098765',
  },
  admin: {
    id: 'demo-admin-001',
    full_name: 'Pratik Shrestha (Clinic Admin)',
    email: 'admin@clinicbook.np',
    role: 'admin',
    phone: '+977-1-4498765',
  },
};

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  loading: boolean;
  isSupabaseConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string; isEmailNotConfirmed?: boolean }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    doctorDetails?: {
      specialization?: string;
      experience?: number;
      consultationFee?: number;
      bio?: string;
      opdRoom?: string;
      availableDays?: string[];
    }
  ) => Promise<{
    success: boolean;
    error?: string;
    requiresEmailConfirmation?: boolean;
    simulatedVerificationCode?: string;
    isDatabaseTriggerError?: boolean;
  }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ success: boolean; error?: string }>;
  resendVerificationEmail: (email: string) => Promise<{ success: boolean; error?: string; newCode?: string }>;
  checkEmailConfirmed: (email: string) => Promise<{ isConfirmed: boolean; user?: any; error?: string }>;
  signOut: () => Promise<void>;
  demoLogin: (role: UserRole) => void;
}

// 1. Create the Context object
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 2. AuthProvider Component that wraps the App
export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Initialize auth state and listen for session changes
  useEffect(() => {
    // Check if a demo session was saved in browser localStorage
    const savedDemoUser = localStorage.getItem('clinicbook_demo_profile');
    if (savedDemoUser) {
      try {
        const parsed = JSON.parse(savedDemoUser);
        setProfile(parsed);
        setUser({ id: parsed.id, email: parsed.email });
      } catch (e) {
        localStorage.removeItem('clinicbook_demo_profile');
      }
    }

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    // 1. Check active session on startup
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        loadProfile(session.user.id, session.user.email || '');
      } else if (!savedDemoUser) {
        setLoading(false);
      }
    });

    // 2. Listen to real-time auth changes (sign-in, sign-out, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setUser(session.user);
        await loadProfile(session.user.id, session.user.email || '');
      } else {
        // If not using demo user, clear state
        if (!localStorage.getItem('clinicbook_demo_profile')) {
          setUser(null);
          setProfile(null);
        }
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  /**
   * Helper function to load user profile from the database
   */
  const loadProfile = async (userId: string, email: string) => {
    try {
      const dbProfile = await getUserProfile(userId);
      if (dbProfile) {
        setProfile(dbProfile);
        if (dbProfile.role === 'doctor') {
          registerDoctorProfile({
            id: dbProfile.id,
            fullName: dbProfile.full_name,
            email: dbProfile.email,
            phone: dbProfile.phone,
          }).catch((e) => console.warn('Doctor sync notice:', e));
        }
      } else {
        // If no DB profile row found, create fallback profile from auth user metadata
        const userMetadata = user?.user_metadata || {};
        const fallbackProfile: UserProfile = {
          id: userId,
          full_name: userMetadata.full_name || email.split('@')[0] || 'Clinic User',
          email: email,
          role: (userMetadata.role as UserRole) || 'patient',
          phone: userMetadata.phone || '',
        };
        setProfile(fallbackProfile);
        // Attempt to save it to DB
        await upsertUserProfile(fallbackProfile);
        if (fallbackProfile.role === 'doctor') {
          registerDoctorProfile({
            id: fallbackProfile.id,
            fullName: fallbackProfile.full_name,
            email: fallbackProfile.email,
            phone: fallbackProfile.phone,
          }).catch((e) => console.warn('Doctor sync notice:', e));
        }
      }
    } catch (err) {
      console.error('Error loading profile:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Sign In with Email & Password
   */
  const signIn = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; isEmailNotConfirmed?: boolean }> => {
    setLoading(true);

    if (!isSupabaseConfigured || !supabase) {
      // Local fallback sign in for testing
      const matchingRole: UserRole = email.includes('doctor')
        ? 'doctor'
        : email.includes('admin')
        ? 'admin'
        : 'patient';

      const customProfile: UserProfile = {
        id: 'local-' + Date.now(),
        full_name: email.split('@')[0].replace('.', ' ').toUpperCase(),
        email: email,
        role: matchingRole,
      };

      setProfile(customProfile);
      setUser({ id: customProfile.id, email: customProfile.email });
      localStorage.setItem('clinicbook_demo_profile', JSON.stringify(customProfile));
      setLoading(false);
      return { success: true };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setLoading(false);
        let msg = error.message;
        const isNotConfirmed = error.message.toLowerCase().includes('email not confirmed');
        if (isNotConfirmed) {
          msg = 'Your email address has not been verified yet. Please check your inbox for the confirmation email or verify using your 6-digit security code.';
        } else if (error.message.toLowerCase().includes('invalid login credentials')) {
          msg = 'Invalid email or password. Please double check your credentials or register a new account.';
        }
        return { 
          success: false, 
          error: msg,
          isEmailNotConfirmed: isNotConfirmed 
        };
      }

      if (data.user) {
        setUser(data.user);
        await loadProfile(data.user.id, data.user.email || '');
      }

      setLoading(false);
      return { success: true };
    } catch (err: any) {
      setLoading(false);
      return { success: false, error: err.message || 'An unexpected sign in error occurred' };
    }
  };

  /**
   * Sign Up with Email, Password, Name & Role Selection with Email Verification
   */
  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    doctorDetails?: {
      specialization?: string;
      experience?: number;
      consultationFee?: number;
      bio?: string;
      opdRoom?: string;
      availableDays?: string[];
    }
  ): Promise<{
    success: boolean;
    error?: string;
    requiresEmailConfirmation?: boolean;
    simulatedVerificationCode?: string;
    isDatabaseTriggerError?: boolean;
  }> => {
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();
    // Generate a reliable 6-digit verification code
    const generatedCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Cache pending registration details for verification completion
    sessionStorage.setItem(
      `clinicbook_pending_reg_${cleanEmail}`,
      JSON.stringify({
        fullName,
        email: cleanEmail,
        password,
        role,
        phone: phone || '',
        doctorDetails,
        verificationCode: generatedCode,
        createdAt: Date.now(),
      })
    );

    if (!isSupabaseConfigured || !supabase) {
      // Local fallback account registration
      setLoading(false);
      return {
        success: true,
        requiresEmailConfirmation: true,
        simulatedVerificationCode: generatedCode,
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
            phone: phone || '',
            specialization: doctorDetails?.specialization || 'General Physician',
            experience: doctorDetails?.experience || 5,
            consultation_fee: doctorDetails?.consultationFee || 600,
            bio: doctorDetails?.bio || 'Consultant Doctor at ClinicBook Nepal',
            opd_room: doctorDetails?.opdRoom || 'OPD Room 106',
          },
        },
      });

      if (error) {
        setLoading(false);
        const rawMsg = error.message || '';
        const isDbError = rawMsg.toLowerCase().includes('database error saving new user') || (error as any).status === 500;

        let friendlyMsg = rawMsg;
        if (isDbError) {
          friendlyMsg = 'Database trigger error: The handle_new_user() trigger in your Supabase PostgreSQL database failed to create the profile row automatically. Run the updated script in supabase_schema.sql to fix this instantly.';
        } else if (rawMsg.toLowerCase().includes('user already registered')) {
          friendlyMsg = 'An account with this email already exists. Please switch to the Sign In tab.';
        } else if (rawMsg.toLowerCase().includes('over_email_send_rate_limit') || rawMsg.toLowerCase().includes('rate limit')) {
          friendlyMsg = 'Supabase email send rate limit exceeded. You can verify using the backup verification code.';
        }

        return {
          success: false,
          error: friendlyMsg,
          isDatabaseTriggerError: isDbError,
        };
      }

      // Check if user was returned
      if (data.user) {
        // If identities is empty, anti-enumeration detected that user exists
        if (data.user.identities && data.user.identities.length === 0) {
          setLoading(false);
          return {
            success: false,
            error: 'An account with this email is already registered. Please switch to Sign In.',
          };
        }

        // Cache user id in pending details
        const pendingStr = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
        if (pendingStr) {
          const parsed = JSON.parse(pendingStr);
          parsed.userId = data.user.id;
          sessionStorage.setItem(`clinicbook_pending_reg_${cleanEmail}`, JSON.stringify(parsed));
        }

        // If registered as doctor, ensure doctors table record is created
        if (role === 'doctor') {
          await registerDoctorProfile({
            id: data.user.id,
            fullName: fullName,
            email: cleanEmail,
            phone: phone || '',
            specialization: doctorDetails?.specialization,
            experience: doctorDetails?.experience,
            consultationFee: doctorDetails?.consultationFee,
            bio: doctorDetails?.bio,
            opdRoom: doctorDetails?.opdRoom,
            availableDays: doctorDetails?.availableDays,
          }).catch((err) => console.warn('Doctor pre-registration notice:', err));
        }

        setLoading(false);
        return {
          success: true,
          requiresEmailConfirmation: true,
          simulatedVerificationCode: generatedCode,
        };
      }

      setLoading(false);
      return { 
        success: true, 
        requiresEmailConfirmation: true, 
        simulatedVerificationCode: generatedCode 
      };
    } catch (err: any) {
      setLoading(false);
      const isDbError = (err.message || '').toLowerCase().includes('database error');
      return {
        success: false,
        error: err.message || 'Failed to sign up',
        isDatabaseTriggerError: isDbError,
      };
    }
  };

  /**
   * Verify Email using 6-Digit OTP Code
   */
  const verifyEmailOtp = async (
    email: string,
    token: string
  ): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    // 1. Check pending registration cache
    const pendingDataStr = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
    const pendingData = pendingDataStr ? JSON.parse(pendingDataStr) : null;

    // 2. Try Supabase verification if configured
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanToken,
          type: 'signup',
        });

        if (!error && data.user) {
          setUser(data.user);
          
          if (pendingData) {
            const newProfile: UserProfile = {
              id: data.user.id,
              full_name: pendingData.fullName,
              email: cleanEmail,
              role: pendingData.role,
              phone: pendingData.phone || '',
            };
            await upsertUserProfile(newProfile);
            if (pendingData.role === 'doctor') {
              await registerDoctorProfile({
                id: data.user.id,
                fullName: pendingData.fullName,
                email: cleanEmail,
                phone: pendingData.phone || '',
                specialization: pendingData.doctorDetails?.specialization,
                experience: pendingData.doctorDetails?.experience,
                consultationFee: pendingData.doctorDetails?.consultationFee,
                bio: pendingData.doctorDetails?.bio,
                opdRoom: pendingData.doctorDetails?.opdRoom,
                availableDays: pendingData.doctorDetails?.availableDays,
              }).catch(() => {});
            }
            setProfile(newProfile);
          } else {
            await loadProfile(data.user.id, cleanEmail);
          }

          sessionStorage.removeItem(`clinicbook_pending_reg_${cleanEmail}`);
          setLoading(false);
          return { success: true };
        }
      } catch (err) {
        console.warn('Supabase verifyOtp attempt failed, checking backup verification code...', err);
      }
    }

    // 3. Match against backup verification code (for local mode or if Supabase rate limits email delivery)
    if (pendingData && pendingData.verificationCode === cleanToken) {
      const verifiedProfile: UserProfile = {
        id: pendingData.userId || 'user-' + Date.now(),
        full_name: pendingData.fullName || cleanEmail.split('@')[0],
        email: cleanEmail,
        role: pendingData.role || 'patient',
        phone: pendingData.phone || '',
      };

      if (isSupabaseConfigured && supabase) {
        await upsertUserProfile(verifiedProfile).catch(() => {});
        if (pendingData.role === 'doctor') {
          await registerDoctorProfile({
            id: verifiedProfile.id,
            fullName: verifiedProfile.full_name,
            email: cleanEmail,
            phone: pendingData.phone || '',
            specialization: pendingData.doctorDetails?.specialization,
            experience: pendingData.doctorDetails?.experience,
            consultationFee: pendingData.doctorDetails?.consultationFee,
            bio: pendingData.doctorDetails?.bio,
            opdRoom: pendingData.doctorDetails?.opdRoom,
          }).catch(() => {});
        }
      }

      setProfile(verifiedProfile);
      setUser({ id: verifiedProfile.id, email: cleanEmail });
      localStorage.setItem('clinicbook_demo_profile', JSON.stringify(verifiedProfile));
      sessionStorage.removeItem(`clinicbook_pending_reg_${cleanEmail}`);
      setLoading(false);
      return { success: true };
    }

    setLoading(false);
    return {
      success: false,
      error: 'Invalid or expired 6-digit verification code. Please check your email or use the resend button.',
    };
  };

  /**
   * Resend Verification Email
   */
  const resendVerificationEmail = async (
    email: string
  ): Promise<{ success: boolean; error?: string; newCode?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Update stored pending registration
    const pendingDataStr = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
    if (pendingDataStr) {
      const pendingData = JSON.parse(pendingDataStr);
      pendingData.verificationCode = newCode;
      sessionStorage.setItem(`clinicbook_pending_reg_${cleanEmail}`, JSON.stringify(pendingData));
    } else {
      sessionStorage.setItem(
        `clinicbook_pending_reg_${cleanEmail}`,
        JSON.stringify({ email: cleanEmail, verificationCode: newCode, createdAt: Date.now() })
      );
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanEmail,
        });
        if (error) {
          console.warn('Supabase resend note:', error.message);
        }
      } catch (err: any) {
        console.warn('Supabase resend exception:', err.message);
      }
    }

    return { success: true, newCode };
  };

  /**
   * Check if User Clicked Email Confirmation Link
   */
  const checkEmailConfirmed = async (
    email: string
  ): Promise<{ isConfirmed: boolean; user?: any; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user && data.session.user.email?.toLowerCase() === cleanEmail) {
        setUser(data.session.user);
        await loadProfile(data.session.user.id, cleanEmail);
        sessionStorage.removeItem(`clinicbook_pending_reg_${cleanEmail}`);
        return { isConfirmed: true, user: data.session.user };
      }

      // Check current user object
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user && userData.user.email?.toLowerCase() === cleanEmail) {
          if (userData.user.confirmed_at || userData.user.email_confirmed_at) {
            setUser(userData.user);
            await loadProfile(userData.user.id, cleanEmail);
            sessionStorage.removeItem(`clinicbook_pending_reg_${cleanEmail}`);
            return { isConfirmed: true, user: userData.user };
          }
        }
      } catch (e) {
        // ignore
      }
    }

    return { isConfirmed: false };
  };

  /**
   * Sign Out & Clear Session
   */
  const signOut = async () => {
    localStorage.removeItem('clinicbook_demo_profile');
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
  };

  /**
   * Fast Demo Login for Evaluation
   */
  const demoLogin = (role: UserRole) => {
    const selected = DEMO_PROFILES[role];
    setProfile(selected);
    setUser({ id: selected.id, email: selected.email });
    localStorage.setItem('clinicbook_demo_profile', JSON.stringify(selected));
    if (role === 'doctor') {
      registerDoctorProfile({
        id: selected.id,
        fullName: selected.full_name,
        email: selected.email,
        phone: selected.phone,
        specialization: 'Cardiology',
        experience: 12,
        consultationFee: 1000,
        bio: 'Senior Consultant Cardiologist. Specializes in preventive cardiology, hypertension, and ECG/Echocardiogram diagnostics.',
        opdRoom: 'OPD Room 101 (1st Floor)',
      }).catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isSupabaseConfigured,
        signIn,
        signUp,
        verifyEmailOtp,
        resendVerificationEmail,
        checkEmailConfirmed,
        signOut,
        demoLogin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Custom Hook: `useAuth()`
 * Easy way for any component to access authentication state!
 * Example: `const { profile, signOut } = useAuth();`
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
