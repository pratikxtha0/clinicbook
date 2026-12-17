import mysql from 'mysql2/promise';
import { INITIAL_DOCTORS, INITIAL_APPOINTMENTS } from '../data/mockData.js';

let pool: mysql.Pool | null = null;
let isReady = false;

export function isMySQLReady(): boolean {
  return isReady;
}

export function getPool(): mysql.Pool | null {
  return pool;
}

/**
 * Initializes MySQL connection, auto-creates database & tables, and seeds initial data.
 */
export async function initMySQL(): Promise<boolean> {
  const host = process.env.DB_HOST || process.env.MYSQL_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306);
  const user = process.env.DB_USER || process.env.MYSQL_USER || 'root';
  const password = process.env.DB_PASSWORD ?? process.env.MYSQL_PASSWORD ?? '';
  const database = process.env.DB_NAME || process.env.MYSQL_DATABASE || 'clinicbook_db';


  try {
    console.log(`🔌 Attempting to connect to MySQL at ${host}:${port} as ${user}...`);

    // Step 1: Connect to MySQL server without database to ensure database exists
    const initialConnection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      connectTimeout: 4000,
    });

    await initialConnection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await initialConnection.end();

    // Step 2: Create connection pool with the target database
    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });

    // Step 3: Test connection
    const testConn = await pool.getConnection();
    testConn.release();

    // Step 4: Create tables if not exist
    await createTables(pool);

    // Step 5: Seed initial data if tables are empty
    await seedInitialData(pool);

    isReady = true;
    console.log(`✅ MySQL connected successfully to database '${database}'!`);
    return true;
  } catch (error: any) {
    isReady = false;
    pool = null;
    console.warn(`⚠️ MySQL is not reachable: ${error.message}`);
    console.info(`ℹ️ The application will run in Local/Demo fallback mode. Start your local MySQL service to enable live database storage.`);
    return false;
  }
}

async function createTables(dbPool: mysql.Pool) {
  // Users table for authentication
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(255) PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL DEFAULT 'patient',
      full_name VARCHAR(255) NOT NULL,
      phone VARCHAR(50) DEFAULT '',
      is_verified BOOLEAN DEFAULT TRUE,
      verification_otp VARCHAR(10) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

  `);

  // Profiles table
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id VARCHAR(255) PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL DEFAULT 'patient',
      phone VARCHAR(50) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Doctors table
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS doctors (
      id VARCHAR(255) PRIMARY KEY,
      profile_id VARCHAR(255),
      specialization VARCHAR(255) NOT NULL,
      experience INT DEFAULT 5,
      consultation_fee DECIMAL(10,2) DEFAULT 600.00,
      bio TEXT,
      available_days JSON,
      opd_room VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_specialization (specialization)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Appointments table with double-booking index
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id VARCHAR(255) PRIMARY KEY,
      doctor_id VARCHAR(255) NOT NULL,
      patient_id VARCHAR(255) NOT NULL,
      patient_name VARCHAR(255),
      patient_email VARCHAR(255),
      patient_phone VARCHAR(50),
      appointment_date VARCHAR(50) NOT NULL,
      slot_time VARCHAR(50) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
      symptoms TEXT,
      cancellation_reason TEXT,
      cancelled_by_role VARCHAR(50),
      cancelled_by_name VARCHAR(255),
      cancelled_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_slot (doctor_id, appointment_date, slot_time, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Notifications table for real-time booking & cancellation alerts across sessions
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id VARCHAR(255) PRIMARY KEY,
      recipient_id VARCHAR(255) NOT NULL,
      recipient_email VARCHAR(255) DEFAULT '',
      recipient_role VARCHAR(50),
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      appointment_id VARCHAR(255),
      type VARCHAR(50) NOT NULL DEFAULT 'booking',
      cancelled_by_name VARCHAR(255),
      cancelled_by_role VARCHAR(50),
      cancellation_reason TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}


async function seedInitialData(dbPool: mysql.Pool) {
  // Check if doctors table has rows
  const [rows]: [any[], any] = await dbPool.query('SELECT COUNT(*) as count FROM doctors');
  const count = rows[0]?.count || 0;

  if (count === 0) {
    console.log('🌱 Seeding initial doctors and mock data into MySQL...');
    for (const doc of INITIAL_DOCTORS) {
      // 1. Profile
      await dbPool.query(
        `INSERT IGNORE INTO profiles (id, full_name, email, role, phone) VALUES (?, ?, ?, ?, ?)`,
        [doc.id, doc.profile?.full_name || 'Dr. Specialist', doc.profile?.email || 'doctor@clinicbook.np', 'doctor', doc.profile?.phone || '']
      );

      // 2. Doctor
      await dbPool.query(
        `INSERT IGNORE INTO doctors (id, profile_id, specialization, experience, consultation_fee, bio, available_days, opd_room)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          doc.id,
          doc.id,
          doc.specialization,
          doc.experience,
          doc.consultation_fee,
          doc.bio,
          JSON.stringify(doc.available_days || []),
          doc.opd_room || 'OPD Room 101',
        ]
      );
    }

    // Seed mock appointments if any
    for (const apt of INITIAL_APPOINTMENTS) {
      await dbPool.query(
        `INSERT IGNORE INTO appointments (id, doctor_id, patient_id, patient_name, patient_email, patient_phone, appointment_date, slot_time, status, symptoms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          apt.id,
          apt.doctor_id,
          apt.patient_id,
          apt.patient?.full_name || 'Patient',
          apt.patient?.email || 'patient@example.com',
          apt.patient?.phone || '',
          apt.appointment_date,
          apt.slot_time,
          apt.status,
          apt.symptoms || 'Regular health consultation',
        ]
      );
    }
    console.log('✅ MySQL seeding completed!');
  }
}
