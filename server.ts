import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

// Load settings from your .env file
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// 1. Connect to your local MySQL database
export const db = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'clinicbook_db',
  waitForConnections: true,
  connectionLimit: 10,
});

// Test connection on startup
db.getConnection()
  .then((conn) => {
    console.log('✅ Connected to local MySQL (clinicbook_db) successfully!');
    conn.release();
  })
  .catch((err) => {
    console.error('❌ Could not connect to MySQL. Check password or start MySQL:', err.message);
  });

// 2. API Route: Get all doctors
app.get('/api/doctors', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM doctors');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. API Route: Get all appointments
app.get('/api/appointments', async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.*, d.specialization, d.opd_room, d.consultation_fee, p.full_name as patient_name
      FROM appointments a
      LEFT JOIN doctors d ON a.doctor_id = d.id
      LEFT JOIN profiles p ON a.patient_id = p.id
      ORDER BY a.appointment_date DESC
    `);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. API Route: Book an appointment
app.post('/api/appointments', async (req, res) => {
  const { id, patient_id, doctor_id, appointment_date, slot_time, symptoms } = req.body;
  try {
    const appointmentId = id || `apt-${Date.now()}`;
    await db.query(
      `INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, slot_time, symptoms, status)
       VALUES (?, ?, ?, ?, ?, ?, 'confirmed')`,
      [appointmentId, patient_id || 'usr-pat-01', doctor_id, appointment_date, slot_time, symptoms || '']
    );
    res.status(201).json({ success: true, id: appointmentId });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'This time slot is already booked for this doctor.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// 5. API Route: Cancel or update an appointment
app.patch('/api/appointments/:id/status', async (req, res) => {
  const { status } = req.body;
  try {
    await db.query('UPDATE appointments SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend files (Vite build)
const distPath = path.resolve(__dirname, 'dist');
app.use(express.static(distPath));

// Web page route fallback
app.get('*', (_req, res) => {
  res.sendFile(path.resolve(distPath, 'index.html'));
});

// Start the server
app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`🚀 ClinicBook is running at http://localhost:${PORT}`);
});
// In server.ts (backend):
app.get('/api/doctors', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM doctors');
  res.json(rows);
});
app.post('/api/send-verification-email', async (req, res) => 
{
  const { email, code, fullName } = req.body || {};
  const resendApiKey = process.env.RESEND_API_KEY;

  console.log('Sending email to:', email);
  console.log('API Key detected:', Boolean(resendApiKey));

  if (!resendApiKey) {
    return res.status(400).json({ error: 'RESEND_API_KEY is missing from .env' });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: 'onboarding@resend.dev',
        to: [email],
        subject: `Your Verification Code: ${code}`,
        html: `<p>Hello ${fullName || 'User'},</p><p>Your code is: <strong>${code}</strong></p>`,
      }),
    });

    const data = await response.json();
    console.log('Resend Response:', data);

    if (!response.ok) {
      return res.status(response.status).json({ error: data.message });
    }

    return res.json({ success: true, id: data.id });
  } catch (err: any) {
    console.error('Fetch error:', err);
    return res.status(500).json({ error: err.message });
  }
});
