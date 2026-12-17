import { Router } from 'express';
import { getPool, isMySQLReady } from './db.js';
import { INITIAL_DOCTORS, INITIAL_APPOINTMENTS } from '../data/mockData.js';
import { Doctor, Appointment, UserProfile, UserRole, AppNotification } from '../types.js';

export const router = Router();

// Resilient in-memory storage for development/offline fallback
let inMemoryDoctors: Doctor[] = [...INITIAL_DOCTORS];
let inMemoryAppointments: Appointment[] = [...INITIAL_APPOINTMENTS];
let inMemoryNotifications: AppNotification[] = [];
interface InMemoryUser {
  id: string;
  email: string;
  password: string;
  role: UserRole;
  full_name: string;
  phone: string;
}
let inMemoryUsers: InMemoryUser[] = [];

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function doesNotificationMatchRecipient(
  n: Pick<AppNotification, 'recipient_id' | 'recipient_email' | 'recipient_role'>,
  recipientId?: string,
  recipientRole?: string,
  recipientEmail?: string
): boolean {
  if (recipientRole === 'admin') return true;
  if (n.recipient_id === 'all') return true;
  if (recipientId && n.recipient_id === recipientId) return true;
  const cleanEmail = normalizeEmail(recipientEmail);
  if (cleanEmail && normalizeEmail(n.recipient_email) === cleanEmail) return true;
  if (recipientId && recipientId.includes('001') && recipientRole === 'doctor' && n.recipient_id === 'doc-001') {
    return true;
  }
  if (recipientRole && n.recipient_role === recipientRole && (!n.recipient_id || n.recipient_id === 'all')) {
    return true;
  }
  return false;
}

/**
 * GET /api/status - Check MySQL database connection status
 */
router.get('/status', async (_req, res) => {
  const ready = isMySQLReady();
  const pool = getPool();
  let dbInfo = 'Not connected';

  if (ready && pool) {
    try {
      const [rows]: [any[], any] = await pool.query('SELECT DATABASE() as db, VERSION() as version');
      dbInfo = `Connected to MySQL ${rows[0]?.version || ''} (Database: ${rows[0]?.db || ''})`;
    } catch {
      dbInfo = 'Connected, but failed to retrieve version';
    }
  }

  res.json({
    mysqlConnected: ready,
    info: dbInfo,
    mode: ready ? 'mysql' : 'fallback',
  });
});

/**
 * GET /api/doctors - List all doctors
 */
router.get('/doctors', async (_req, res) => {
  const pool = getPool();
  if (!isMySQLReady() || !pool) {
    return res.json(inMemoryDoctors);
  }

  try {
    const [rows]: [any[], any] = await pool.query(`
      SELECT 
        d.id,
        d.profile_id,
        d.specialization,
        d.experience,
        d.consultation_fee,
        d.bio,
        d.available_days,
        d.opd_room,
        p.full_name,
        p.email,
        p.role,
        p.phone
      FROM doctors d
      LEFT JOIN profiles p ON d.profile_id = p.id OR d.id = p.id
    `);

    const doctors: Doctor[] = rows.map((r: any) => ({
      id: r.id,
      profile_id: r.profile_id || r.id,
      specialization: r.specialization,
      experience: Number(r.experience) || 5,
      consultation_fee: Number(r.consultation_fee) || 600,
      bio: r.bio || '',
      available_days: typeof r.available_days === 'string' ? JSON.parse(r.available_days) : (r.available_days || []),
      opd_room: r.opd_room || 'OPD Room 101',
      profile: {
        id: r.profile_id || r.id,
        full_name: r.full_name || 'Dr. Specialist',
        email: r.email || 'doctor@clinicbook.np',
        role: 'doctor',
        phone: r.phone || '',
      },
    }));

    return res.json(doctors);
  } catch (err: any) {
    console.error('Error fetching doctors from MySQL:', err);
    return res.json(inMemoryDoctors);
  }
});

/**
 * POST /api/doctors - Add or update a doctor without duplicating existing registered accounts
 */
router.post('/doctors', async (req, res) => {
  const pool = getPool();
  const { id, profile_id, fullName, email, phone, specialization, experience, consultationFee, bio, opdRoom, availableDays } = req.body;
  const cleanEmail = normalizeEmail(email);

  let docId = id || 'doc-' + Date.now();
  let profId = profile_id || docId;

  if (isMySQLReady() && pool) {
    try {
      if (cleanEmail) {
        const [existingProfiles]: [any[], any] = await pool.query(
          'SELECT id FROM profiles WHERE LOWER(email) = ? LIMIT 1',
          [cleanEmail]
        );
        if (existingProfiles.length > 0) {
          profId = existingProfiles[0].id;
        }
      }

      const [existingDocs]: [any[], any] = await pool.query(
        'SELECT id, profile_id FROM doctors WHERE id = ? OR profile_id = ? LIMIT 1',
        [docId, profId]
      );

      if (existingDocs.length > 0) {
        docId = existingDocs[0].id;
        profId = existingDocs[0].profile_id || profId;

        await pool.query(
          `UPDATE profiles SET full_name = COALESCE(NULLIF(?, ''), full_name), phone = COALESCE(?, phone) WHERE id = ?`,
          [fullName || '', phone || '', profId]
        );

        await pool.query(
          `UPDATE doctors SET specialization = ?, experience = ?, consultation_fee = ?, bio = ?, available_days = ?, opd_room = ? WHERE id = ?`,
          [
            specialization || 'General Physician',
            Number(experience) || 5,
            Number(consultationFee) || 600,
            bio || '',
            JSON.stringify(availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']),
            opdRoom || 'OPD General Room',
            docId,
          ]
        );
      } else {
        await pool.query(
          `INSERT INTO profiles (id, full_name, email, role, phone) VALUES (?, ?, ?, 'doctor', ?)
           ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone)`,
          [profId, fullName || 'Dr. Specialist', cleanEmail || email, phone || '']
        );

        await pool.query(
          `INSERT INTO doctors (id, profile_id, specialization, experience, consultation_fee, bio, available_days, opd_room)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            docId,
            profId,
            specialization || 'General Physician',
            Number(experience) || 5,
            Number(consultationFee) || 600,
            bio || '',
            JSON.stringify(availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']),
            opdRoom || 'OPD General Room',
          ]
        );
      }
    } catch (err: any) {
      console.error('Error saving doctor to MySQL:', err);
      return res.status(500).json({ error: err.message });
    }
  } else {
    const existingMem = inMemoryDoctors.find(
      (d) => d.id === docId || d.profile_id === profId || (cleanEmail && normalizeEmail(d.profile?.email) === cleanEmail)
    );
    if (existingMem) {
      docId = existingMem.id;
      profId = existingMem.profile_id || existingMem.profile?.id || profId;
    }
  }

  const doctor: Doctor = {
    id: docId,
    profile_id: profId,
    specialization: specialization || 'General Physician',
    experience: Number(experience) || 5,
    consultation_fee: Number(consultationFee) || 600,
    bio: bio || '',
    available_days: availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    opd_room: opdRoom || 'OPD General Room',
    profile: {
      id: profId,
      full_name: fullName || 'Dr. Specialist',
      email: cleanEmail || email || 'doctor@clinicbook.np',
      role: 'doctor',
      phone: phone || '',
    },
  };

  const memIndex = inMemoryDoctors.findIndex(
    (d) => d.id === docId || (cleanEmail && normalizeEmail(d.profile?.email) === cleanEmail)
  );
  if (memIndex >= 0) {
    inMemoryDoctors[memIndex] = doctor;
  } else {
    inMemoryDoctors.push(doctor);
  }

  res.json({ success: true, doctor });
});

/**
 * GET /api/appointments - List all appointments
 */
router.get('/appointments', async (_req, res) => {
  const pool = getPool();
  if (!isMySQLReady() || !pool) {
    const enriched = inMemoryAppointments.map((apt) => {
      if (apt.doctor?.profile?.full_name) return apt;
      const matchedDoc = inMemoryDoctors.find(
        (d) => d.id === apt.doctor_id || d.profile_id === apt.doctor_id
      );
      return matchedDoc ? { ...apt, doctor: matchedDoc } : apt;
    });
    return res.json(enriched);
  }

  try {
    const [rows]: [any[], any] = await pool.query(`
      SELECT 
        a.id,
        a.doctor_id,
        a.patient_id,
        a.patient_name,
        a.patient_email,
        a.patient_phone,
        a.appointment_date,
        a.slot_time,
        a.status,
        a.symptoms,
        a.cancellation_reason,
        a.cancelled_by_role,
        a.cancelled_by_name,
        a.cancelled_at,
        a.created_at,
        d.profile_id as doc_profile_id,
        d.specialization as doc_specialization,
        d.consultation_fee as doc_fee,
        d.opd_room as doc_room,
        p_doc.full_name as doc_name,
        p_doc.email as doc_email,
        p_doc.phone as doc_phone
      FROM appointments a
      LEFT JOIN doctors d ON a.doctor_id = d.id OR a.doctor_id = d.profile_id
      LEFT JOIN profiles p_doc ON d.profile_id = p_doc.id OR d.id = p_doc.id
      ORDER BY a.created_at DESC
    `);

    const appointments: Appointment[] = rows.map((r: any) => {
      const docProfileId = r.doc_profile_id || r.doctor_id;
      return {
        id: r.id,
        patient_id: r.patient_id,
        doctor_id: r.doctor_id,
        appointment_date: r.appointment_date,
        slot_time: r.slot_time,
        status: r.status,
        symptoms: r.symptoms || '',
        cancellation_reason: r.cancellation_reason || undefined,
        cancelled_by_role: r.cancelled_by_role || undefined,
        cancelled_by_name: r.cancelled_by_name || undefined,
        cancelled_at: r.cancelled_at || undefined,
        created_at: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
        patient: {
          id: r.patient_id,
          full_name: r.patient_name || 'Patient',
          email: r.patient_email || 'patient@example.com',
          role: 'patient',
          phone: r.patient_phone || '',
        },
        doctor: {
          id: r.doctor_id,
          profile_id: docProfileId,
          specialization: r.doc_specialization || 'Consultant',
          experience: 5,
          consultation_fee: Number(r.doc_fee) || 600,
          bio: '',
          opd_room: r.doc_room || 'OPD Room',
          profile: {
            id: docProfileId,
            full_name: r.doc_name || 'Dr. Specialist',
            email: r.doc_email || 'doctor@clinicbook.np',
            role: 'doctor',
            phone: r.doc_phone || '',
          },
        },
      };
    });

    return res.json(appointments);
  } catch (err: any) {
    console.error('Error fetching appointments from MySQL:', err);
    return res.json(inMemoryAppointments);
  }
});

/**
 * POST /api/appointments - Book appointment with strict double-booking check
 */
router.post('/appointments', async (req, res) => {
  const pool = getPool();
  const { id, doctor_id, patient_id, appointment_date, slot_time, symptoms, patient, doctor } = req.body;

  if (!doctor_id || !appointment_date || !slot_time) {
    return res.status(400).json({ error: 'Missing required appointment fields (doctor, date, time slot).' });
  }

  let resolvedDoctor: Doctor | undefined = doctor;
  const appointmentId = id || 'apt-' + Date.now();

  if (isMySQLReady() && pool) {
    try {
      // Resolve doctor record from MySQL if incomplete
      const [docRows]: [any[], any] = await pool.query(
        `SELECT d.id, d.profile_id, d.specialization, d.experience, d.consultation_fee, d.bio, d.opd_room,
                p.full_name, p.email, p.phone
         FROM doctors d
         LEFT JOIN profiles p ON d.profile_id = p.id OR d.id = p.id
         WHERE d.id = ? OR d.profile_id = ?
         LIMIT 1`,
        [doctor_id, doctor_id]
      );

      if (docRows.length > 0) {
        const dr = docRows[0];
        resolvedDoctor = {
          id: dr.id,
          profile_id: dr.profile_id || dr.id,
          specialization: dr.specialization || resolvedDoctor?.specialization || 'Consultant',
          experience: Number(dr.experience) || resolvedDoctor?.experience || 5,
          consultation_fee: Number(dr.consultation_fee) || resolvedDoctor?.consultation_fee || 600,
          bio: dr.bio || resolvedDoctor?.bio || '',
          opd_room: dr.opd_room || resolvedDoctor?.opd_room || 'OPD Room',
          profile: {
            id: dr.profile_id || dr.id,
            full_name: dr.full_name || resolvedDoctor?.profile?.full_name || 'Dr. Specialist',
            email: dr.email || resolvedDoctor?.profile?.email || 'doctor@clinicbook.np',
            role: 'doctor',
            phone: dr.phone || resolvedDoctor?.profile?.phone || '',
          },
        };
      }

      const canonicalDoctorId = resolvedDoctor?.id || doctor_id;

      // 1. Strict double booking check
      const [existing]: [any[], any] = await pool.query(
        `SELECT id FROM appointments 
         WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status != 'cancelled'`,
        [canonicalDoctorId, appointment_date, slot_time]
      );

      if (existing.length > 0) {
        return res.status(409).json({
          error: `Double-booking conflict: This doctor is already booked for ${slot_time} on ${appointment_date}. Please choose another slot.`,
        });
      }

      // 2. Ensure patient profile exists if provided
      if (patient) {
        await pool.query(
          `INSERT INTO profiles (id, full_name, email, role, phone) 
           VALUES (?, ?, ?, 'patient', ?)
           ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone)`,
          [patient.id, patient.full_name, patient.email, patient.phone || '']
        );
      }

      // 3. Insert appointment
      await pool.query(
        `INSERT INTO appointments (id, doctor_id, patient_id, patient_name, patient_email, patient_phone, appointment_date, slot_time, status, symptoms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          appointmentId,
          canonicalDoctorId,
          patient_id || 'patient-guest',
          patient?.full_name || 'Patient',
          patient?.email || 'patient@example.com',
          patient?.phone || '',
          appointment_date,
          slot_time,
          'confirmed',
          symptoms || '',
        ]
      );
    } catch (err: any) {
      console.error('MySQL insert error:', err);
      return res.status(500).json({ error: err.message });
    }
  } else {
    // Offline fallback double-booking check
    if (!resolvedDoctor) {
      resolvedDoctor = inMemoryDoctors.find((d) => d.id === doctor_id || d.profile_id === doctor_id);
    }
    const targetDocId = resolvedDoctor?.id || doctor_id;
    const isSlotTaken = inMemoryAppointments.some(
      (apt) =>
        (apt.doctor_id === targetDocId || apt.doctor_id === doctor_id) &&
        apt.appointment_date === appointment_date &&
        apt.slot_time === slot_time &&
        apt.status !== 'cancelled'
    );
    if (isSlotTaken) {
      return res.status(409).json({
        error: `Double-booking conflict: This doctor is already booked for ${slot_time} on ${appointment_date}. Please choose another slot.`,
      });
    }
  }

  const newAppointment: Appointment = {
    id: appointmentId,
    doctor_id: resolvedDoctor?.id || doctor_id,
    patient_id: patient_id || 'patient-guest',
    appointment_date,
    slot_time,
    status: 'confirmed',
    symptoms: symptoms || '',
    patient: patient || {
      id: patient_id || 'patient-guest',
      full_name: 'Patient Guest',
      email: 'patient@example.com',
      role: 'patient',
    },
    doctor: resolvedDoctor,
    created_at: new Date().toISOString(),
  };

  inMemoryAppointments = [newAppointment, ...inMemoryAppointments.filter((a) => a.id !== appointmentId)];
  res.status(201).json({ success: true, appointment: newAppointment });
});

/**
 * PATCH /api/appointments/:id/status - Cancel or update appointment status
 */
router.patch('/appointments/:id/status', async (req, res) => {
  const pool = getPool();
  const { id } = req.params;
  const { status, reason, cancelledBy, cancelledByName } = req.body;

  if (isMySQLReady() && pool) {
    try {
      await pool.query(
        `UPDATE appointments 
         SET status = ?, 
             cancellation_reason = COALESCE(?, cancellation_reason),
             cancelled_by_role = COALESCE(?, cancelled_by_role),
             cancelled_by_name = COALESCE(?, cancelled_by_name),
             cancelled_at = CASE WHEN ? = 'cancelled' THEN CURRENT_TIMESTAMP ELSE cancelled_at END
         WHERE id = ?`,
        [status, reason || null, cancelledBy || null, cancelledByName || null, status, id]
      );
    } catch (err: any) {
      console.error('MySQL update status error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  inMemoryAppointments = inMemoryAppointments.map((apt) =>
    apt.id === id
      ? {
          ...apt,
          status,
          ...(status === 'cancelled'
            ? {
                cancellation_reason: reason || apt.cancellation_reason,
                cancelled_by_role: cancelledBy || apt.cancelled_by_role,
                cancelled_by_name: cancelledByName || apt.cancelled_by_name,
                cancelled_at: new Date().toISOString(),
              }
            : {}),
        }
      : apt
  );

  res.json({ success: true, id, status });
});

/**
 * GET /api/notifications - Fetch notifications for a recipient ID/email/role
 */
router.get('/notifications', async (req, res) => {
  const pool = getPool();
  const recipientId = typeof req.query.recipientId === 'string' ? req.query.recipientId : undefined;
  const recipientRole = typeof req.query.recipientRole === 'string' ? req.query.recipientRole : undefined;
  const recipientEmail = typeof req.query.recipientEmail === 'string' ? req.query.recipientEmail : undefined;

  if (isMySQLReady() && pool) {
    try {
      const [rows]: [any[], any] = await pool.query(
        `SELECT * FROM notifications ORDER BY created_at DESC LIMIT 200`
      );
      const mapped: AppNotification[] = rows.map((r: any) => ({
        id: r.id,
        recipient_id: r.recipient_id,
        recipient_email: r.recipient_email || undefined,
        recipient_role: r.recipient_role || undefined,
        title: r.title,
        message: r.message,
        appointment_id: r.appointment_id || undefined,
        type: r.type || 'booking',
        cancelled_by_name: r.cancelled_by_name || undefined,
        cancelled_by_role: r.cancelled_by_role || undefined,
        cancellation_reason: r.cancellation_reason || undefined,
        read: Boolean(r.is_read),
        created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || new Date().toISOString()),
      }));

      const filtered = (recipientId || recipientRole || recipientEmail)
        ? mapped.filter((n) => doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail))
        : mapped;
      return res.json(filtered);
    } catch (err: any) {
      console.error('Error fetching notifications from MySQL:', err);
    }
  }

  const filtered = (recipientId || recipientRole || recipientEmail)
    ? inMemoryNotifications.filter((n) => doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail))
    : inMemoryNotifications;
  return res.json(
    [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  );
});

/**
 * POST /api/notifications - Persist a new notification
 */
router.post('/notifications', async (req, res) => {
  const pool = getPool();
  const payload = req.body || {};

  const notification: AppNotification = {
    id: payload.id || 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    recipient_id: payload.recipient_id || 'all',
    recipient_email: normalizeEmail(payload.recipient_email) || undefined,
    recipient_role: payload.recipient_role || undefined,
    title: payload.title || 'ClinicBook Notification',
    message: payload.message || '',
    appointment_id: payload.appointment_id || undefined,
    type: payload.type || 'booking',
    cancelled_by_name: payload.cancelled_by_name || undefined,
    cancelled_by_role: payload.cancelled_by_role || undefined,
    cancellation_reason: payload.cancellation_reason || undefined,
    read: Boolean(payload.read),
    created_at: payload.created_at || new Date().toISOString(),
  };

  if (isMySQLReady() && pool) {
    try {
      await pool.query(
        `INSERT INTO notifications 
          (id, recipient_id, recipient_email, recipient_role, title, message, appointment_id, type, cancelled_by_name, cancelled_by_role, cancellation_reason, is_read)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE title = VALUES(title), message = VALUES(message)`,
        [
          notification.id,
          notification.recipient_id,
          notification.recipient_email || '',
          notification.recipient_role || null,
          notification.title,
          notification.message,
          notification.appointment_id || null,
          notification.type,
          notification.cancelled_by_name || null,
          notification.cancelled_by_role || null,
          notification.cancellation_reason || null,
          notification.read,
        ]
      );
    } catch (err: any) {
      console.error('Error saving notification to MySQL:', err);
    }
  }

  inMemoryNotifications = [notification, ...inMemoryNotifications.filter((n) => n.id !== notification.id)];
  return res.status(201).json({ success: true, notification });
});

/**
 * PATCH /api/notifications/mark-all-read - Mark all matching notifications as read
 */
router.patch('/notifications/mark-all-read', async (req, res) => {
  const pool = getPool();
  const { recipientId, recipientRole, recipientEmail } = req.body || {};

  inMemoryNotifications = inMemoryNotifications.map((n) =>
    doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail) ? { ...n, read: true } : n
  );

  if (isMySQLReady() && pool) {
    try {
      if (recipientRole === 'admin') {
        await pool.query('UPDATE notifications SET is_read = TRUE');
      } else {
        const cleanEmail = normalizeEmail(recipientEmail);
        await pool.query(
          `UPDATE notifications SET is_read = TRUE 
           WHERE recipient_id = ? 
              OR recipient_id = 'all'
              OR (? != '' AND LOWER(recipient_email) = ?)
              OR (? = 'doctor' AND ? LIKE '%001%' AND recipient_id = 'doc-001')`,
          [recipientId || '', cleanEmail, cleanEmail, recipientRole || '', recipientId || '']
        );
      }
    } catch (err: any) {
      console.error('Error marking notifications read in MySQL:', err);
    }
  }

  return res.json({ success: true });
});

/**
 * PATCH /api/notifications/:id/read - Mark single notification as read
 */
router.patch('/notifications/:id/read', async (req, res) => {
  const pool = getPool();
  const { id } = req.params;

  inMemoryNotifications = inMemoryNotifications.map((n) => (n.id === id ? { ...n, read: true } : n));

  if (isMySQLReady() && pool) {
    try {
      await pool.query('UPDATE notifications SET is_read = TRUE WHERE id = ?', [id]);
    } catch (err: any) {
      console.error('Error marking notification read in MySQL:', err);
    }
  }

  return res.json({ success: true });
});

/**
 * DELETE /api/notifications/:id - Delete a single notification
 */
router.delete('/notifications/:id', async (req, res) => {
  const pool = getPool();
  const { id } = req.params;

  inMemoryNotifications = inMemoryNotifications.filter((n) => n.id !== id);

  if (isMySQLReady() && pool) {
    try {
      await pool.query('DELETE FROM notifications WHERE id = ?', [id]);
    } catch (err: any) {
      console.error('Error deleting notification from MySQL:', err);
    }
  }

  return res.json({ success: true });
});

/**
 * DELETE /api/notifications - Clear all notifications for a recipient
 */
router.delete('/notifications', async (req, res) => {
  const pool = getPool();
  const recipientId = typeof req.query.recipientId === 'string' ? req.query.recipientId : undefined;
  const recipientRole = typeof req.query.recipientRole === 'string' ? req.query.recipientRole : undefined;
  const recipientEmail = typeof req.query.recipientEmail === 'string' ? req.query.recipientEmail : undefined;

  inMemoryNotifications = inMemoryNotifications.filter(
    (n) => !doesNotificationMatchRecipient(n, recipientId, recipientRole, recipientEmail)
  );

  if (isMySQLReady() && pool) {
    try {
      if (recipientRole === 'admin') {
        await pool.query('DELETE FROM notifications');
      } else {
        const cleanEmail = normalizeEmail(recipientEmail);
        await pool.query(
          `DELETE FROM notifications 
           WHERE recipient_id = ? 
              OR (? != '' AND LOWER(recipient_email) = ?)
              OR (? = 'doctor' AND ? LIKE '%001%' AND recipient_id = 'doc-001')`,
          [recipientId || '', cleanEmail, cleanEmail, recipientRole || '', recipientId || '']
        );
      }
    } catch (err: any) {
      console.error('Error clearing notifications from MySQL:', err);
    }
  }

  return res.json({ success: true });
});

/**
 * POST /api/profiles - Upsert profile
 */
router.post('/profiles', async (req, res) => {
  const pool = getPool();
  const profile: UserProfile = req.body;

  if (isMySQLReady() && pool) {
    try {
      await pool.query(
        `INSERT INTO profiles (id, full_name, email, role, phone)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           full_name = VALUES(full_name),
           email = VALUES(email),
           role = VALUES(role),
           phone = VALUES(phone)`,
        [profile.id, profile.full_name, profile.email, profile.role, profile.phone || '']
      );
    } catch (err: any) {
      console.error('MySQL profile upsert error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({ success: true, profile });
});

/**
 * POST /api/auth/register - Register user into MySQL phpMyAdmin database
 */
router.post('/auth/register', async (req, res) => {
  const pool = getPool();
  const { email, password, fullName, role = 'patient', phone = '', doctorDetails } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required' });
  }

  const cleanEmail = normalizeEmail(email);
  const userId = 'usr-' + Date.now();
  const docId = role === 'doctor' ? 'doc-' + Date.now() : undefined;

  if (isMySQLReady() && pool) {
    try {
      // Check if user already exists
      const [existing]: [any[], any] = await pool.query('SELECT id FROM users WHERE LOWER(email) = ?', [cleanEmail]);
      if (existing.length > 0) {
        return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
      }

      // Insert into users table (immediately active and verified)
      await pool.query(
        `INSERT INTO users (id, email, password, role, full_name, phone, is_verified, verification_otp)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, cleanEmail, password, role, fullName || 'User', phone, true, null]
      );

      // Upsert into profiles table
      await pool.query(
        `INSERT INTO profiles (id, full_name, email, role, phone)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role = VALUES(role), phone = VALUES(phone)`,
        [userId, fullName || 'User', cleanEmail, role, phone]
      );

      // If doctor role, register into doctors table linked to userId via profile_id
      if (role === 'doctor' && docId) {
        await pool.query(
          `INSERT INTO doctors (id, profile_id, specialization, experience, consultation_fee, bio, available_days, opd_room)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            docId,
            userId,
            doctorDetails?.specialization || 'General Physician',
            Number(doctorDetails?.experience) || 5,
            Number(doctorDetails?.consultationFee) || 600,
            doctorDetails?.bio || '',
            JSON.stringify(doctorDetails?.availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
            doctorDetails?.opdRoom || 'OPD Room 101',
          ]
        );
      }
    } catch (err: any) {
      console.error('MySQL register error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  } else {
    if (inMemoryUsers.some((u) => u.email === cleanEmail)) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
    }
    inMemoryUsers.push({
      id: userId,
      email: cleanEmail,
      password,
      role,
      full_name: fullName || 'User',
      phone: phone || '',
    });
  }

  let createdDoctor: Doctor | undefined = undefined;
  if (role === 'doctor' && docId) {
    createdDoctor = {
      id: docId,
      profile_id: userId,
      specialization: doctorDetails?.specialization || 'General Physician',
      experience: Number(doctorDetails?.experience) || 5,
      consultation_fee: Number(doctorDetails?.consultationFee) || 600,
      bio: doctorDetails?.bio || '',
      available_days: doctorDetails?.availableDays || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opd_room: doctorDetails?.opdRoom || 'OPD Room 101',
      profile: {
        id: userId,
        full_name: fullName || 'Dr. Specialist',
        email: cleanEmail,
        role: 'doctor',
        phone: phone || '',
      },
    };
    const existingDocIdx = inMemoryDoctors.findIndex(
      (d) => normalizeEmail(d.profile?.email) === cleanEmail
    );
    if (existingDocIdx >= 0) {
      inMemoryDoctors[existingDocIdx] = createdDoctor;
    } else {
      inMemoryDoctors.push(createdDoctor);
    }
  }

  return res.json({
    success: true,
    requiresEmailConfirmation: false,
    user: { id: userId, email: cleanEmail },
    profile: {
      id: userId,
      full_name: fullName || 'User',
      email: cleanEmail,
      role,
      phone,
    },
    ...(createdDoctor ? { doctor: createdDoctor } : {}),
  });
});

/**
 * POST /api/auth/login - Authenticate user against MySQL phpMyAdmin database (with in-memory fallback)
 */
router.post('/auth/login', async (req, res) => {
  const pool = getPool();
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required' });
  }

  const cleanEmail = normalizeEmail(email);

  if (isMySQLReady() && pool) {
    try {
      const [rows]: [any[], any] = await pool.query(
        `SELECT u.id, u.email, u.password, u.role, u.full_name, u.phone, u.is_verified 
         FROM users u 
         WHERE LOWER(u.email) = ?`,
        [cleanEmail]
      );

      if (rows.length === 0) {
        return res.status(401).json({ success: false, error: 'Invalid email or password.' });
      }

      const userRow = rows[0];
      if (userRow.password !== password) {
        return res.status(401).json({ success: false, error: 'Invalid email or password.' });
      }

      const profile: UserProfile = {
        id: userRow.id,
        full_name: userRow.full_name,
        email: userRow.email,
        role: userRow.role as UserRole,
        phone: userRow.phone || '',
      };

      return res.json({
        success: true,
        user: { id: userRow.id, email: userRow.email },
        profile,
      });
    } catch (err: any) {
      console.error('MySQL login error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // Fallback to in-memory registered users when MySQL is offline
  const memUser = inMemoryUsers.find((u) => u.email === cleanEmail);
  if (memUser) {
    if (memUser.password !== password) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    const profile: UserProfile = {
      id: memUser.id,
      full_name: memUser.full_name,
      email: memUser.email,
      role: memUser.role,
      phone: memUser.phone,
    };
    return res.json({
      success: true,
      user: { id: memUser.id, email: memUser.email },
      profile,
    });
  }

  return res.status(401).json({ success: false, error: 'Invalid email or password (or MySQL database is offline).' });
});

/**
 * POST /api/auth/verify-otp - Verify user OTP code in MySQL
 */
router.post('/auth/verify-otp', async (req, res) => {
  const pool = getPool();
  const { email, token } = req.body || {};

  if (!email || !token) {
    return res.status(400).json({ success: false, error: 'Missing email or OTP token.' });
  }

  const cleanEmail = normalizeEmail(email);

  if (isMySQLReady() && pool) {
    try {
      const [rows]: [any[], any] = await pool.query(
        'SELECT id, verification_otp, full_name, email, role, phone FROM users WHERE LOWER(email) = ?',
        [cleanEmail]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'User not found in MySQL.' });
      }

      const userRow = rows[0];
      if (userRow.verification_otp && userRow.verification_otp !== token) {
        return res.status(400).json({ success: false, error: 'Invalid verification code.' });
      }

      await pool.query('UPDATE users SET is_verified = TRUE, verification_otp = NULL WHERE LOWER(email) = ?', [cleanEmail]);

      const profile: UserProfile = {
        id: userRow.id,
        full_name: userRow.full_name,
        email: userRow.email,
        role: userRow.role,
        phone: userRow.phone || '',
      };

      return res.json({ success: true, profile, user: { id: userRow.id, email: userRow.email } });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.json({ success: true });
});

/**
 * POST /api/auth/resend-otp - Generate and update fresh OTP in MySQL
 */
router.post('/auth/resend-otp', async (req, res) => {
  const pool = getPool();
  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ success: false, error: 'Email is required' });
  }

  const cleanEmail = normalizeEmail(email);
  const newOtp = Math.floor(100000 + Math.random() * 900000).toString();

  if (isMySQLReady() && pool) {
    try {
      await pool.query('UPDATE users SET verification_otp = ? WHERE LOWER(email) = ?', [newOtp, cleanEmail]);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.json({ success: true, newCode: newOtp });
});
