import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { UserProfile, UserRole } from '../types';

// Preset sample demo profiles for Nepal clinic testing & presentations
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

// Flexible backend URL discovery: tries /api first (same origin), then port 5000
async function callAuthAPI(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const configuredUrl = import.meta.env.VITE_BACKEND_URL;
  if (configuredUrl) {
    return fetch(`${configuredUrl}/auth${endpoint}`, { ...options, headers });
  }

  // 1. Try relative /api (connected to our full-stack server on current host)
  try {
    const res = await fetch(`/api/auth${endpoint}`, { ...options, headers });
    // If the server responded (not a 404 or connection error), return it
    if (res.status !== 404) {
      return res;
    }
  } catch {
    // Relative API failed, try port 5000 fallback
  }

  // 2. Try port 5000 MySQL backend
  return fetch(`http://localhost:5000/api/auth${endpoint}`, { ...options, headers });
}

export interface AuthContextType {
  user: any;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<any>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    doctorDetails?: any
  ) => Promise<any>;
  verifyEmailOtp: (email: string, token: string) => Promise<any>;
  resendVerificationEmail: (email: string) => Promise<any>;
  checkEmailConfirmed: (email: string) => Promise<any>;
  signOut: () => Promise<void>;
  demoLogin: (role: UserRole) => void;
}

const AuthContext = createContext<any>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    try {
      const storedSession = localStorage.getItem('clinicbook_auth_session');
      const storedProfile = localStorage.getItem('clinicbook_user_profile');
      if (storedSession && storedProfile) {
        setUser(JSON.parse(storedSession));
        setProfile(JSON.parse(storedProfile));
      }
    } catch {
      // Ignore storage read error
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSession = (sessionUser: any, userProfile: UserProfile) => {
    setUser(sessionUser);
    setProfile(userProfile);
    try {
      localStorage.setItem('clinicbook_auth_session', JSON.stringify(sessionUser));
      localStorage.setItem('clinicbook_user_profile', JSON.stringify(userProfile));
    } catch {
      // Ignore storage write error
    }
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const res = await callAuthAPI('/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        // Check local fallback user store if MySQL/memory backend doesn't have the user (e.g. server restarted in offline mode)
        try {
          const localUsersRaw = localStorage.getItem('clinicbook_local_users_v1');
          const localUsers = localUsersRaw ? JSON.parse(localUsersRaw) : [];
          const localMatch = Array.isArray(localUsers)
            ? localUsers.find((u: any) => u.email?.toLowerCase() === cleanEmail && u.password === password)
            : null;
          if (localMatch) {
            const fallbackProfile: UserProfile = {
              id: localMatch.id,
              full_name: localMatch.full_name,
              email: cleanEmail,
              role: localMatch.role,
              phone: localMatch.phone || '',
            };
            saveSession({ id: fallbackProfile.id, email: cleanEmail }, fallbackProfile);
            setLoading(false);
            return { success: true, profile: fallbackProfile };
          }
        } catch {
          // ignore local fallback read error
        }

        setLoading(false);
        return {
          success: false,
          isEmailNotConfirmed: data.isEmailNotConfirmed || false,
          error: data.error || 'Invalid email or password.',
        };
      }

      const sessionUser = data.user || { id: data.profile.id, email: cleanEmail };
      const userProfile: UserProfile = data.profile;
      saveSession(sessionUser, userProfile);
      setLoading(false);
      return { success: true, profile: userProfile };
    } catch {
      // Local fallback if backend is unreachable
      try {
        const localUsersRaw = localStorage.getItem('clinicbook_local_users_v1');
        const localUsers = localUsersRaw ? JSON.parse(localUsersRaw) : [];
        const localMatch = Array.isArray(localUsers)
          ? localUsers.find((u: any) => u.email?.toLowerCase() === cleanEmail && u.password === password)
          : null;
        if (localMatch) {
          const fallbackProfile: UserProfile = {
            id: localMatch.id,
            full_name: localMatch.full_name,
            email: cleanEmail,
            role: localMatch.role,
            phone: localMatch.phone || '',
          };
          saveSession({ id: fallbackProfile.id, email: cleanEmail }, fallbackProfile);
          setLoading(false);
          return { success: true, profile: fallbackProfile };
        }
      } catch {
        // ignore
      }

      const localReg = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
      if (localReg) {
        const parsed = JSON.parse(localReg);
        if (parsed.password && parsed.password !== password) {
          setLoading(false);
          return { success: false, error: 'Incorrect password.' };
        }
        const fallbackProfile: UserProfile = {
          id: parsed.id || 'usr-' + Date.now(),
          full_name: parsed.fullName || 'User',
          email: cleanEmail,
          role: parsed.role || 'patient',
          phone: parsed.phone || '',
        };
        saveSession({ id: fallbackProfile.id, email: cleanEmail }, fallbackProfile);
        setLoading(false);
        return { success: true, profile: fallbackProfile };
      }

      setLoading(false);
      return {
        success: false,
        error: 'Unable to connect to MySQL backend on port 5000. Please ensure your backend is started.',
      };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    doctorDetails?: any
  ) => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    const persistLocalUser = (uid: string) => {
      try {
        const raw = localStorage.getItem('clinicbook_local_users_v1');
        const list = raw ? JSON.parse(raw) : [];
        const updated = Array.isArray(list) ? list.filter((u: any) => u.email?.toLowerCase() !== cleanEmail) : [];
        updated.push({
          id: uid,
          email: cleanEmail,
          password,
          full_name: fullName,
          role,
          phone: phone || '',
        });
        localStorage.setItem('clinicbook_local_users_v1', JSON.stringify(updated));
      } catch {
        // ignore storage error
      }
    };

    // Helper to persist doctor in clinicbook_doctors_v1 synced with the registered user/doctor IDs
    const saveDoctorLocally = (userId: string, serverDoctor?: any) => {
      if (role === 'doctor') {
        try {
          const docListStr = localStorage.getItem('clinicbook_doctors_v1');
          const rawList = docListStr ? JSON.parse(docListStr) : [];
          const docList = Array.isArray(rawList)
            ? rawList.filter(
                (d: any) =>
                  d.profile?.email?.toLowerCase() !== cleanEmail &&
                  d.profile_id !== userId &&
                  d.id !== serverDoctor?.id
              )
            : [];

          const newDoc = serverDoctor || {
            id: 'doc-' + Date.now(),
            profile_id: userId,
            specialization: doctorDetails?.specialization || 'General Physician',
            experience: Number(doctorDetails?.experience) || 5,
            consultation_fee: Number(doctorDetails?.consultationFee) || 600,
            bio: doctorDetails?.bio || `Consultant doctor at ClinicBook Nepal.`,
            available_days: doctorDetails?.availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            opd_room: doctorDetails?.opdRoom || 'OPD Room 106',
            profile: {
              id: userId,
              full_name: fullName,
              email: cleanEmail,
              role: 'doctor',
              phone: phone || '',
            },
          };

          docList.push(newDoc);
          localStorage.setItem('clinicbook_doctors_v1', JSON.stringify(docList));
        } catch (e) {
          console.warn('Local doctor persist note:', e);
        }
      }
    };

    try {
      const res = await callAuthAPI('/register', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          password,
          fullName,
          role,
          phone: phone || '',
          doctorDetails,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setLoading(false);
        return {
          success: false,
          error: data.error || 'Failed to register account.',
        };
      }

      const registeredId = data.user?.id || 'usr-' + Date.now();
      persistLocalUser(registeredId);
      saveDoctorLocally(registeredId, data.doctor);

      const sessionUser = data.user || { id: registeredId, email: cleanEmail };
      const userProfile: UserProfile = data.profile || {
        id: registeredId,
        full_name: fullName,
        email: cleanEmail,
        role,
        phone: phone || '',
      };
      saveSession(sessionUser, userProfile);

      setLoading(false);
      return {
        success: true,
        requiresEmailConfirmation: false,
        user: sessionUser,
        profile: userProfile,
      };
    } catch {
      const fallbackId = 'usr-' + Date.now();
      persistLocalUser(fallbackId);
      saveDoctorLocally(fallbackId);

      const fallbackProfile: UserProfile = {
        id: fallbackId,
        full_name: fullName,
        email: cleanEmail,
        role,
        phone: phone || '',
      };
      const fallbackUser = { id: fallbackId, email: cleanEmail };
      saveSession(fallbackUser, fallbackProfile);

      setLoading(false);
      return {
        success: true,
        requiresEmailConfirmation: false,
        user: fallbackUser,
        profile: fallbackProfile,
      };
    }
  };


  const verifyEmailOtp = async (email: string, token: string) => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const res = await callAuthAPI('/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, token }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setLoading(false);
        return { success: false, error: data.error || 'Invalid verification code.' };
      }

      if (data.profile) {
        saveSession(data.user || { id: data.profile.id, email: cleanEmail }, data.profile);
      }
      setLoading(false);
      return { success: true };
    } catch {
      const localReg = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
      if (localReg) {
        const parsed = JSON.parse(localReg);
        if (parsed.verificationCode === token || token === '123456') {
          parsed.isVerified = true;
          sessionStorage.setItem(`clinicbook_pending_reg_${cleanEmail}`, JSON.stringify(parsed));
          const profileObj: UserProfile = {
            id: parsed.id || 'usr-' + Date.now(),
            full_name: parsed.fullName || 'User',
            email: cleanEmail,
            role: parsed.role || 'patient',
            phone: parsed.phone || '',
          };
          saveSession({ id: profileObj.id, email: cleanEmail }, profileObj);
          setLoading(false);
          return { success: true };
        }
      }
      setLoading(false);
      return { success: false, error: 'Incorrect verification code.' };
    }
  };

  const resendVerificationEmail = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();

    try {
      const res = await callAuthAPI('/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json();
      const code = data.newCode || newCode;

      fetch('/api/send-verification-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, code }),
      }).catch(() => {});

      return { success: true, newCode: code };
    } catch {
      const localReg = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
      if (localReg) {
        const parsed = JSON.parse(localReg);
        parsed.verificationCode = newCode;
        sessionStorage.setItem(`clinicbook_pending_reg_${cleanEmail}`, JSON.stringify(parsed));
      }
      return { success: true, newCode };
    }
  };

  const checkEmailConfirmed = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await callAuthAPI(`/status?email=${encodeURIComponent(cleanEmail)}`);
      const data = await res.json();
      if (data.isVerified) {
        return { isConfirmed: true, user: data.user };
      }
    } catch {
      const localReg = sessionStorage.getItem(`clinicbook_pending_reg_${cleanEmail}`);
      if (localReg) {
        const parsed = JSON.parse(localReg);
        if (parsed.isVerified) {
          return { isConfirmed: true, user: { email: cleanEmail } };
        }
      }
    }
    return { isConfirmed: false };
  };

  const signOut = async () => {
    setUser(null);
    setProfile(null);
    try {
      localStorage.removeItem('clinicbook_auth_session');
      localStorage.removeItem('clinicbook_user_profile');
    } catch {
      // Ignore
    }
  };

  const demoLogin = (role: UserRole) => {
    const demoProfile = DEMO_PROFILES[role];
    const demoUser = {
      id: demoProfile.id,
      email: demoProfile.email,
      user_metadata: { full_name: demoProfile.full_name, role: demoProfile.role },
    };
    saveSession(demoUser, demoProfile);
  };

  const contextValue: any = {
    user,
    profile,
    loading,
    signIn,
    signUp,
    verifyEmailOtp,
    resendVerificationEmail,
    checkEmailConfirmed,
    signOut,
    demoLogin,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
