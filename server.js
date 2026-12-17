import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';

const app = express();
app.use(cors());
app.use(express.json());

// MySQL connection (matches default XAMPP/WAMP phpMyAdmin settings)
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '', // Leave empty if using default XAMPP
  database: 'clinicbook_db', // Change if your DB name in phpMyAdmin is different
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10,
});

// Test connection endpoint
app.get('/api/status', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    conn.release();
    res.json({ status: 'ok', mysql: 'connected', database: 'clinicbook_db' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET doctors
app.get('/api/doctors', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT d.*, p.full_name, p.email, p.phone, p.role
      FROM doctors d
      LEFT JOIN profiles p ON d.profile_id = p.id
    `);
    const doctors = rows.map((r) => ({
      id: r.id,
      profile_id: r.profile_id,
      specialization: r.specialization,
      experience: r.experience,
      consultation_fee: r.consultation_fee,
      bio: r.bio,
      available_days: typeof r.available_days === 'string' ? JSON.parse(r.available_days) : r.available_days,
      opd_room: r.opd_room,
      profile: {
        id: r.profile_id,
        full_name: r.full_name,
        email: r.email,
        role: r.role || 'doctor',
        phone: r.phone || '',
      },
    }));
    res.json(doctors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REGISTER doctor or user -> INSERTS DIRECTLY INTO PHPMYADMIN!
app.post('/api/auth/register', async (req, res) => {
  const { email, password, fullName, role, phone, doctorDetails } = req.body;
  const userId = 'usr-' + Date.now();
  const cleanEmail = email.trim().toLowerCase();

  try {
    // 1. Insert into profiles table
    await pool.query(
      `INSERT INTO profiles (id, full_name, email, role, phone) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone)`,
      [userId, fullName, cleanEmail, role, phone || '']
    );

    // 2. If doctor, insert into doctors table
    if (role === 'doctor') {
      const docId = 'doc-' + Date.now();
      const spec = doctorDetails?.specialization || 'General Physician';
      const exp = doctorDetails?.experience || 5;
      const fee = doctorDetails?.consultationFee || 600;
      const bio = doctorDetails?.bio || `Consultant ${spec}`;
      const opd = doctorDetails?.opdRoom || 'OPD Room 101';
      const days = JSON.stringify(doctorDetails?.availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);

      await pool.query(
        `INSERT INTO doctors (id, profile_id, specialization, experience, consultation_fee, bio, available_days, opd_room)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [docId, userId, spec, exp, fee, bio, days, opd]
      );
    }

    res.json({
      success: true,
      user: { id: userId, email: cleanEmail, fullName, role },
      profile: { id: userId, email: cleanEmail, full_name: fullName, role, phone: phone || '' },
    });
  } catch (err) {
    console.error('MySQL Insert Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(5000, () => {
  console.log('🚀 Backend running on http://localhost:5000');
  console.log('🔗 Connected to phpMyAdmin MySQL database!');
});
