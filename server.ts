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
  // Uses PORT from .env (e.g. 5000), or defaults to 3000
  const PORT = process.env.PORT || 5000;

  app.use(express.json());

  // Enable CORS so client running on http://localhost:3000 can communicate with backend on http://localhost:5000
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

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

  // Diagnostic test endpoint: Visit http://localhost:5000/api/test-email?to=your_email@gmail.com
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
        warning: 'RESEND_API_KEY not configured in .env.',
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
                Thank you for registering with ClinicBook Nepal.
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

    // Serve index.html transformed by Vite for all frontend routes (fixes "Cannot GET /")
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        const fs = await import('fs');
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        if (vite) {
          vite.ssrFixStacktrace(e);
        }
        next(e);
      }
    });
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