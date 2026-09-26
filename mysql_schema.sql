-- ==============================================================================
-- ClinicBook Nepal - MySQL Local Database Setup & Schema
-- ==============================================================================
-- Instructions:
-- 1. Open MySQL Workbench, phpMyAdmin, or your terminal.
-- 2. Run: mysql -u root -p < mysql_schema.sql
--    (or copy-paste the queries below into MySQL Workbench / phpMyAdmin SQL tab)
-- ==============================================================================

-- 1. Create Database
CREATE DATABASE IF NOT EXISTS clinicbook_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE clinicbook_db;

-- 2. Drop existing tables if recreating (in correct dependency order)
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS profiles;
SET FOREIGN_KEY_CHECKS = 1;

-- 3. PROFILES TABLE (Users: Patients, Doctors, Admins)
CREATE TABLE profiles (
  id VARCHAR(36) PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL DEFAULT '$2a$10$demoHashedPassword12345678901234567890123456',
  role ENUM('patient', 'doctor', 'admin') DEFAULT 'patient' NOT NULL,
  phone VARCHAR(30) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. DOCTORS TABLE
CREATE TABLE doctors (
  id VARCHAR(36) PRIMARY KEY,
  profile_id VARCHAR(36) NULL,
  specialization VARCHAR(100) NOT NULL,
  experience INT DEFAULT 1 NOT NULL,
  consultation_fee DECIMAL(10, 2) DEFAULT 600.00 NOT NULL,
  bio TEXT,
  available_days JSON,
  opd_room VARCHAR(60) DEFAULT 'OPD Room 101',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5. APPOINTMENTS TABLE (Central Booking Register)
CREATE TABLE appointments (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(36) NOT NULL,
  doctor_id VARCHAR(36) NOT NULL,
  appointment_date DATE NOT NULL,
  slot_time VARCHAR(20) NOT NULL,
  status ENUM('pending', 'confirmed', 'completed', 'cancelled') DEFAULT 'confirmed' NOT NULL,
  symptoms TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_doctor_slot_per_day (doctor_id, appointment_date, slot_time),
  FOREIGN KEY (patient_id) REFERENCES profiles(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. NOTIFICATIONS TABLE
CREATE TABLE notifications (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ==============================================================================
-- 7. SEED INITIAL CLINIC DATA
-- ==============================================================================

-- Seed Demo Users
INSERT INTO profiles (id, full_name, email, role, phone) VALUES
('usr-admin-01', 'Admin Officer', 'admin@clinicbook.np', 'admin', '9801000000'),
('usr-doc-01', 'Dr. Rajesh Shakya', 'dr.rajesh@clinicbook.np', 'doctor', '9841223344'),
('usr-doc-02', 'Dr. Sunita Thapa', 'dr.sunita@clinicbook.np', 'doctor', '9841556677'),
('usr-pat-01', 'Pratik Shrestha', 'pratikxtha10@gmail.com', 'patient', '9848284402');

-- Seed Doctors Roster
INSERT INTO doctors (id, profile_id, specialization, experience, consultation_fee, bio, available_days, opd_room) VALUES
('doc-001', 'usr-doc-01', 'Cardiology', 12, 1000.00, 'Senior Consultant Cardiologist. Specializes in preventive cardiology, hypertension, and ECG/Echocardiogram diagnostics.', '["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]', 'OPD Room 101 (1st Floor)'),
('doc-002', 'usr-doc-02', 'General Physician', 8, 600.00, 'Specialist in family medicine, seasonal viral fevers, diabetes management, and routine general health checkups.', '["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]', 'OPD Room 102 (Ground Floor)'),
('doc-003', NULL, 'Pediatrics (Child Specialist)', 10, 800.00, 'Dedicated pediatrician caring for newborn care, childhood vaccinations, growth monitoring, and pediatric infections.', '["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]', 'OPD Room 105 (Child Care Wing)'),
('doc-004', NULL, 'Orthopedics & Joint Care', 15, 1200.00, 'Orthopedic surgeon focusing on sports injuries, arthritis management, joint pain, and fracture care.', '["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]', 'OPD Room 204 (2nd Floor)'),
('doc-005', NULL, 'Dermatology & Skin Care', 7, 900.00, 'Clinical dermatologist managing eczema, acne, allergy screenings, and cosmetic skin wellness.', '["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]', 'OPD Room 108 (Ground Floor)');

-- Seed Initial Bookings
INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, slot_time, status, symptoms) VALUES
('apt-101', 'usr-pat-01', 'doc-001', '2026-10-01', '10:00 AM', 'confirmed', 'Routine cardiac follow-up and blood pressure monitoring'),
('apt-102', 'usr-pat-01', 'doc-002', '2026-10-02', '11:30 AM', 'confirmed', 'Seasonal flu symptoms and body aches');
