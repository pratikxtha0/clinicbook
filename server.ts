import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { initMySQL } from './src/server/db.js';
import { router as apiRouter } from './src/server/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  // Attempt to connect to local MySQL (phpMyAdmin)
  try {
    await initMySQL();
  } catch (err: any) {
    console.warn('⚠️ Notice: Could not connect to MySQL server:', err.message || err);
    console.warn('ℹ️ Running in resilient fallback mode (Local Storage).');
  }

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ClinicBook', time: new Date().toISOString() });
  });

  // Mount MySQL backend routes (/api/doctors, /api/appointments, /api/profiles, /api/status)
  app.use('/api', apiRouter);

  // Diagnostic test endpoint: Visit http://localhost:3000/api/test-email?to=your_email@gmail.com
  app.get('/api/test-email', async (req, res) => {
    const toEmail = (req.query.to as string) || 'pratikxtha10@gmail.com';
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!resendApiKey) {
      return res.status(400).json({
        success: false,
        error: 'RESEND_API_KEY is NOT detected in process.env.',
        hint: '1. Create a file named .env in the project root. 2. Add: RESEND_API_KEY=re_... 3. Restart server with npm run dev.',
        envDetected: false,
      });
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
          to: [toEmail],
          subject: 'ClinicBook Test Email',
          html: '<h2>ClinicBook Email Test</h2><p>Your Resend email configuration is working perfectly!</p>',
        }),
      });

      const data = await response.json();
      return res.status(response.status).json({
        success: response.ok,
        httpStatus: response.status,
        resendResponse: data,
        apiKeyPrefix: resendApiKey.slice(0, 6) + '...',
        recipient: toEmail,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Resend Email verification API endpoint
  app.post('/api/send-verification-email', async (req, res) => {
    const { email, code, fullName } = req.body || {};
    if (!email || !code) {
      return res.status(400).json({ error: 'Missing email or verification code' });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    console.log(`📨 [Email Service] Dispatch requested for: ${email}`);

    if (!resendApiKey) {
      console.warn('⚠️ [Email Service] RESEND_API_KEY is not set in your .env file!');
      console.warn('ℹ️ To send real emails, create a .env file with: RESEND_API_KEY=re_...');
      return res.status(200).json({
        success: false,
        warning: 'RESEND_API_KEY not configured in .env. Screen backup code is available.',
      });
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
          subject: `Your ClinicBook Verification Code: ${code}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
              <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #2563eb; margin: 0; font-size: 22px;">ClinicBook Nepal</h1>
                <p style="color: #64748b; font-size: 13px; margin-top: 4px;">Smart Polyclinic & OPD Appointment System</p>
              </div>
              <p style="font-size: 15px; color: #1e293b;">Hello ${fullName || 'User'},</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.5;">
                Thank you for registering with ClinicBook Nepal. Please use the 6-digit verification code below to verify your email and activate your account:
              </p>
              <div style="background-color: #eff6ff; border: 1px dashed #3b82f6; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1d4ed8; font-family: monospace;">${code}</span>
              </div>
              <p style="font-size: 12px; color: #94a3b8; text-align: center; margin-top: 20px;">
                If you did not request this code, you can safely ignore this email.
              </p>
            </div>
          `,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        console.error(`❌ [Email Service] Resend rejected email (HTTP ${response.status}):`, data);
        return res.status(response.status).json({
          success: false,
          error: data.message || 'Resend rejected the request',
        });
      }

      console.log(`✅ [Email Service] Real email dispatched via Resend! ID: ${data.id}`);
      return res.status(200).json({ success: true, id: data.id });
    } catch (err: any) {
      console.error('❌ [Email Service] Network/Fetch Error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  // Mount Vite middleware in development so React runs live without needing a manual build
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve the compiled static build
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 ClinicBook server listening on http://localhost:${PORT}`);
    if (process.env.RESEND_API_KEY) {
      console.log('📧 Resend Email Service: ACTIVE (API Key detected in .env)');
    } else {
      console.log('⚠️ Resend Email Service: INACTIVE (Missing RESEND_API_KEY in .env file)');
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});