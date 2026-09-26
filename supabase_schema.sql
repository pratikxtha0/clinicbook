-- ==============================================================================
-- ClinicBook Nepal - Supabase Database Setup & Table Schema (SQL Script)
-- ==============================================================================
-- INSTRUCTIONS FOR BEGINNERS:
-- 1. Log in to your Supabase project dashboard (https://supabase.com/dashboard)
-- 2. In the left navigation sidebar, click on "SQL Editor" (the icon looks like '>_')
-- 3. Click "+ New Query"
-- 4. Copy and paste all the SQL code below into the query box
-- 5. Click the green "Run" button at the bottom right
-- ==============================================================================

-- 1. Enable UUID Extension (built into Postgres)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Custom Role Enumeration
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. Custom Appointment Status Enumeration
DO $$ BEGIN
    CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 4. PROFILES TABLE (Linked with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role user_role DEFAULT 'patient'::user_role NOT NULL,
  phone TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. DOCTORS TABLE
CREATE TABLE IF NOT EXISTS public.doctors (
  id TEXT PRIMARY KEY,
  specialization TEXT NOT NULL,
  experience INTEGER DEFAULT 1 NOT NULL,
  consultation_fee NUMERIC DEFAULT 600 NOT NULL,
  bio TEXT DEFAULT '',
  available_days TEXT[] DEFAULT ARRAY['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  opd_room TEXT DEFAULT 'OPD Room 101',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. APPOINTMENTS TABLE (Central Booking Register)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  doctor_id TEXT REFERENCES public.doctors(id) ON DELETE CASCADE,
  appointment_date DATE NOT NULL,
  slot_time TEXT NOT NULL,
  status appointment_status DEFAULT 'confirmed'::appointment_status NOT NULL,
  symptoms TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  
  -- Double-booking prevention constraint at the database layer!
  CONSTRAINT unique_doctor_slot_per_day UNIQUE (doctor_id, appointment_date, slot_time)
);

-- 7. ENABLE ROW-LEVEL SECURITY (RLS) FOR PRIVACY & SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- 8. RLS POLICIES (Access Controls)

-- Profiles: Anyone authenticated can read profiles; users can update their own
CREATE POLICY "Public profiles are viewable by everyone" 
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Doctors: Doctors roster is readable by all visitors
CREATE POLICY "Doctors roster is publicly viewable" 
  ON public.doctors FOR SELECT USING (true);

CREATE POLICY "Doctors and Admins can manage doctors" 
  ON public.doctors FOR ALL USING (
    auth.uid()::text = id OR
    auth.uid()::text = profile_id OR
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() AND profiles.role IN ('doctor', 'admin')
    )
  );

-- Appointments:
-- Patients can view their own appointments
-- Doctors can view appointments assigned to them
-- Admins can view all appointments
CREATE POLICY "Patients and Doctors can view relevant appointments"
  ON public.appointments FOR SELECT USING (
    auth.uid() = patient_id OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('doctor', 'admin'))
  );

CREATE POLICY "Authenticated users can create appointments"
  ON public.appointments FOR INSERT WITH CHECK (
    auth.uid() = patient_id OR auth.uid() IS NOT NULL
  );

CREATE POLICY "Users and Doctors can update appointments"
  ON public.appointments FOR UPDATE USING (
    auth.uid() = patient_id OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('doctor', 'admin'))
  );

-- 9. AUTOMATIC USER PROFILE TRIGGER (Bulletproof & Safe)
-- Automatically creates a matching profile in public.profiles whenever a new user signs up in Supabase Auth.
-- Wrapped in an EXCEPTION block so database trigger issues never block user signup!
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
  -- Safe extraction of role from auth metadata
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
    -- If profile insert encounters an edge case, log it as a warning but NEVER abort the signup transaction
    RAISE WARNING 'handle_new_user profile creation notice: %', SQLERRM;
  END;

  -- If signing up as doctor, ensure doctors table record is ready for appointment bookings
  IF assigned_role = 'doctor' THEN
    BEGIN
      INSERT INTO public.doctors (id, profile_id, specialization, experience, consultation_fee, bio, opd_room)
      VALUES (
        NEW.id::text,
        NEW.id,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'specialization', ''), 'General Physician'),
        COALESCE((NEW.raw_user_meta_data->>'experience')::integer, 5),
        COALESCE((NEW.raw_user_meta_data->>'consultation_fee')::numeric, 600),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'bio', ''), 'Consultant Specialist at ClinicBook Kathmandu.'),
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
      RAISE WARNING 'handle_new_user doctor creation notice: %', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;

-- Ensure schema & function permissions for Supabase internal auth admin
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON TABLE public.profiles TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON TABLE public.doctors TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT ALL ON TABLE public.appointments TO postgres, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, anon, authenticated, service_role, supabase_auth_admin;

-- Drop trigger if already exists and re-create cleanly
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 10. SEED INITIAL CLINIC DOCTORS (Kathmandu Specialists)
INSERT INTO public.doctors (id, specialization, experience, consultation_fee, bio, opd_room)
VALUES 
  ('doc-001', 'Cardiology', 12, 1000, 'Senior Consultant Cardiologist. Specializes in preventive cardiology, hypertension, and ECG/Echocardiogram diagnostics.', 'OPD Room 101 (1st Floor)'),
  ('doc-002', 'General Physician', 8, 600, 'Specialist in family medicine, seasonal viral fevers, diabetes management, and routine general health checkups.', 'OPD Room 102 (Ground Floor)'),
  ('doc-003', 'Pediatrics (Child Specialist)', 10, 800, 'Dedicated pediatrician caring for newborn care, childhood vaccinations, growth monitoring, and pediatric infections.', 'OPD Room 105 (Child Care Wing)'),
  ('doc-004', 'Orthopedics & Joint Care', 15, 1200, 'Orthopedic surgeon focusing on sports injuries, arthritis management, joint pain, and fracture care.', 'OPD Room 204 (2nd Floor)'),
  ('doc-005', 'Dermatology & Skin Care', 7, 900, 'Clinical dermatologist managing eczema, acne, allergy screenings, and cosmetic skin wellness.', 'OPD Room 108 (Ground Floor)')
ON CONFLICT (id) DO NOTHING;
