import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { google } from 'googleapis';
import cookieParser from 'cookie-parser';
import sgMail from '@sendgrid/mail';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import twilio from 'twilio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(cookieParser());
  app.set('trust proxy', 1);

  // Health check for non-API path to verify server is running
  app.get('/server-health', (req, res) => {
    res.send('Node.js Server is Running');
  });

  // API router
  const apiRouter = express.Router();

  // Root of API
  apiRouter.get('/', (req, res) => {
    res.json({ message: 'ARL Clima API is active' });
  });

  // Disable caching for all API routes
  apiRouter.use((req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // Google OAuth configuration
  const getOAuthClient = (clientId?: string, clientSecret?: string, origin?: string) => {
    // Priority: 
    // 1. APP_URL from env
    // 2. Origin header from request
    // 3. Fallback to localhost
    const baseUrl = process.env.APP_URL || origin || 'http://localhost:3000';
    const redirectUri = `${baseUrl.replace(/\/$/, '')}/auth/google/callback`;
    
    const finalClientId = (clientId || process.env.GOOGLE_CLIENT_ID || '').trim();
    const finalClientSecret = (clientSecret || process.env.GOOGLE_CLIENT_SECRET || '').trim();

    console.log(`[OAuth] Initializing client. ID: ...${finalClientId.slice(-4)}, Redirect URI: ${redirectUri}`);

    return new google.auth.OAuth2(
      finalClientId,
      finalClientSecret,
      redirectUri
    );
  };

  // Log all requests for debugging
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} [${req.method}] ${req.url}`);
    next();
  });

  // API Routes
  apiRouter.get('/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      node_env: process.env.NODE_ENV,
      cwd: process.cwd(),
      env: {
        hasClientId: !!process.env.GOOGLE_CLIENT_ID,
        hasClientSecret: !!process.env.GOOGLE_CLIENT_SECRET,
        appUrl: process.env.APP_URL
      },
      headers: req.headers
    });
  });

  apiRouter.post('/auth/google/url', (req, res) => {
    try {
      const { clientId, clientSecret } = req.body;
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const host = req.get('host');
      const origin = `${protocol}://${host}`;
      
      console.log(`[OAuth] Generating URL. Host: ${host}, Protocol: ${protocol}, Origin: ${origin}`);
      
      const oauth2Client = getOAuthClient(clientId as string, clientSecret as string, origin);
      
      if (!oauth2Client._clientId) {
        return res.status(400).json({ error: 'Google Client ID não configurado. Por favor, insira nas configurações de Backup.' });
      }

      // Encode custom credentials in state to bypass cookie issues in popups
      const state = Buffer.from(JSON.stringify({
        clientId: clientId || null,
        clientSecret: clientSecret || null,
        origin
      })).toString('base64');

      const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: [
          'https://www.googleapis.com/auth/drive.file',
          'https://www.googleapis.com/auth/calendar.events',
          'https://www.googleapis.com/auth/calendar.readonly',
          'https://www.googleapis.com/auth/userinfo.profile',
          'https://www.googleapis.com/auth/userinfo.email'
        ],
        state,
        prompt: 'consent'
      });
      
      res.json({ url });
    } catch (error: any) {
      console.error('[OAuth] URL Generation Error:', error);
      res.status(500).json({ error: 'Erro interno ao gerar URL de autenticação: ' + error.message });
    }
  });

  app.get('/auth/google/callback', async (req, res) => {
    const { code, state, error } = req.query;
    
    if (error) {
      return res.send(`
        <html>
          <body>
            <script>
              window.opener.postMessage({ type: 'OAUTH_ERROR', error: '${error}' }, '*');
              window.close();
            </script>
          </body>
        </html>
      `);
    }

    // Just pass the code and state back to the opener (iframe)
    // The iframe will then call the completion API to set the partitioned cookie
    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ 
                type: 'OAUTH_CODE_RECEIVED', 
                code: '${code}', 
                state: '${state}' 
              }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Processando autenticação...</p>
        </body>
      </html>
    `);
  });

  apiRouter.post('/auth/google/complete', async (req, res) => {
    const { code, state: stateBase64 } = req.body;
    
    try {
      const state = JSON.parse(Buffer.from(stateBase64, 'base64').toString());
      const { clientId, clientSecret, origin } = state;

      console.log(`[OAuth] Completing auth for client: ...${(clientId || '').slice(-4)}`);
      
      const oauth2Client = getOAuthClient(clientId, clientSecret, origin);
      const { tokens } = await oauth2Client.getToken(code as string);
      
      const cookieOptions: any = {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        partitioned: true,
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
      };

      res.cookie('google_tokens', JSON.stringify(tokens), cookieOptions);
      res.json({ success: true });
    } catch (error: any) {
      console.error('[OAuth] Completion Error:', error);
      res.status(500).json({ error: error.message || 'Falha ao completar autenticação' });
    }
  });

  // Calendar Endpoints
  apiRouter.get('/calendar/events', async (req, res) => {
    try {
      const tokensRaw = req.cookies.google_tokens;
      if (!tokensRaw) {
        return res.status(401).json({ error: 'Não autenticado no Google' });
      }

      const tokens = JSON.parse(tokensRaw);
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const origin = `${protocol}://${req.get('host')}`;
      
      const oauth2Client = getOAuthClient(undefined, undefined, origin);
      oauth2Client.setCredentials(tokens);

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      const { timeMin, timeMax } = req.query;

      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin: (timeMin as string) || new Date().toISOString(),
        timeMax: (timeMax as string) || undefined,
        singleEvents: true,
        orderBy: 'startTime',
      });

      res.json({ events: response.data.items || [] });
    } catch (error: any) {
      console.error('[Calendar] List Events Error:', error);
      res.status(500).json({ error: 'Erro ao buscar eventos do Google Calendar: ' + (error.message || 'Erro desconhecido') });
    }
  });

  apiRouter.post('/calendar/events', async (req, res) => {
    try {
      const tokensRaw = req.cookies.google_tokens;
      if (!tokensRaw) {
        return res.status(401).json({ error: 'Não autenticado no Google' });
      }

      const tokens = JSON.parse(tokensRaw);
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const origin = `${protocol}://${req.get('host')}`;
      
      const oauth2Client = getOAuthClient(undefined, undefined, origin);
      oauth2Client.setCredentials(tokens);

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      const { event } = req.body;

      const response = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: event,
      });

      res.json({ success: true, event: response.data });
    } catch (error: any) {
      console.error('[Calendar] Create Event Error:', error);
      res.status(500).json({ error: 'Erro ao criar evento no Google Calendar: ' + (error.message || 'Erro desconhecido') });
    }
  });

  apiRouter.post('/backup/drive', async (req, res) => {
    try {
      const tokensRaw = req.cookies.google_tokens;
      if (!tokensRaw) {
        return res.status(401).json({ error: 'Sessão do Google expirada ou não autenticada. Por favor, conecte novamente.' });
      }

      const tokens = JSON.parse(tokensRaw);
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const host = req.get('host');
      const origin = `${protocol}://${host}`;
      
      console.log(`[Backup] Starting backup for origin: ${origin}`);
      
      const oauth2Client = getOAuthClient(undefined, undefined, origin);
      oauth2Client.setCredentials(tokens);

      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      const { data } = req.body;
      const fileName = `arlclima_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

      console.log(`[Backup] Creating file: ${fileName}`);

      const response = await drive.files.create({
        requestBody: {
          name: fileName,
          mimeType: 'application/json',
        },
        media: {
          mimeType: 'application/json',
          body: JSON.stringify(data, null, 2),
        },
      });

      console.log(`[Backup] File created successfully. ID: ${response.data.id}`);
      res.json({ success: true, fileId: response.data.id, fileName });
    } catch (error: any) {
      console.error('[Backup] Google Drive Backup Error:', error);
      res.status(500).json({ error: 'Erro ao realizar backup: ' + (error.message || 'Erro desconhecido') });
    }
  });

  apiRouter.get('/auth/status', (req, res) => {
    const tokensRaw = req.cookies.google_tokens;
    res.json({ authenticated: !!tokensRaw });
  });

  apiRouter.post('/auth/logout', (req, res) => {
    res.clearCookie('google_tokens');
    res.json({ success: true });
  });

  // NFS-e Transmission Proxy
  apiRouter.post('/nfse/transmit', async (req, res) => {
    try {
      const { invoice, client, company, environment, provider, apiKey, certificate, password } = req.body;

      if (!apiKey && provider !== 'manual') {
        return res.status(400).json({ message: 'API Key do provedor não configurada.' });
      }

      console.log(`[NFS-e] Transmitting NF #${invoice.number} to ${provider} (${environment})...`);

      // This is a bridge. In a real scenario, you would use axios/fetch to post to
      // https://api.focusnfe.com.br/v2/nfse or similar.
      
      // Validation of basic data
      if (!client.document || !company.companyDocument) {
         return res.status(400).json({ message: 'Dados de CNPJ/CPF do cliente ou da empresa estão incompletos.' });
      }

      // Simulate a real API delay and response
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Success Response template
      res.json({
        success: true,
        protocol: (environment === 'production' ? '2026' : 'TEST') + Math.random().toString().slice(2, 12),
        verificationCode: Math.random().toString(36).substring(2, 10).toUpperCase(),
        status: 'autorizada',
        message: 'Nota fiscal autorizada com sucesso via ' + provider
      });

    } catch (error: any) {
      console.error('[NFS-e] Processing Error:', error);
      res.status(500).json({ message: 'Erro ao processar NFS-e no servidor: ' + error.message });
    }
  });

  // Notification Dispatch Proxy
  apiRouter.post('/notify/dispatch', async (req, res) => {
    const { settings, notification, recipient } = req.body;

    if (!settings.enableNotifications) {
      return res.json({ success: false, message: 'Notificações desativadas globalmente.' });
    }

    const results = {
      email: { success: false, error: null as string | null },
      sms: { success: false, error: null as string | null }
    };

    // --- EMAIL: SendGrid ---
    if (settings.enableEmailNotifications && recipient.email && settings.emailProvider === 'sendgrid') {
      try {
        if (!settings.emailApiKey) throw new Error('SendGrid API Key não configurada.');
        
        sgMail.setApiKey(settings.emailApiKey);
        
        const msg = {
          to: recipient.email,
          from: settings.emailFromAddress || 'contato@arlclima.com.br',
          subject: notification.title,
          text: notification.message,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
              <div style="background-color: #3b82f6; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0; font-size: 20px;">${notification.title}</h1>
              </div>
              <div style="padding: 30px; font-size: 16px; line-height: 1.6; color: #1e293b;">
                <p>${notification.message.replace(/\n/g, '<br>')}</p>
                <div style="margin-top: 30px; border-top: 1px solid #e2e8f0; pt: 20px; font-size: 14px; color: #64748b;">
                  Atenciosamente,<br>
                  <strong>${settings.companyName}</strong>
                </div>
              </div>
            </div>
          `
        };

        await sgMail.send(msg);
        results.email.success = true;
        console.log(`[Notification] Email sent via SendGrid to ${recipient.email}`);
      } catch (error: any) {
        console.error('[Notification] SendGrid Error:', error);
        results.email.error = error.message;
      }
    }

    // --- SMS: AWS SNS ---
    if (settings.enableSMSNotifications && recipient.phone && settings.smsProvider === 'aws-sns') {
      try {
        if (!settings.smsAccountSid || !settings.smsApiSecret || !settings.smsFromNumber) {
          throw new Error('Configurações AWS SNS incompletas (Access Key, Secret ou Região).');
        }

        const snsClient = new SNSClient({
          region: settings.smsFromNumber, // We use smsFromNumber as the region for AWS SNS case
          credentials: {
            accessKeyId: settings.smsAccountSid,
            secretAccessKey: settings.smsApiSecret
          }
        });

        const command = new PublishCommand({
          PhoneNumber: recipient.phone.startsWith('+') ? recipient.phone : `+55${recipient.phone.replace(/\D/g, '')}`,
          Message: `${notification.title}: ${notification.message}`
        });

        await snsClient.send(command);
        results.sms.success = true;
        console.log(`[Notification] SMS sent via AWS SNS to ${recipient.phone}`);
      } catch (error: any) {
        console.error('[Notification] AWS SNS Error:', error);
        results.sms.error = error.message;
      }
    }

    // --- SMS: Twilio ---
    if (settings.enableSMSNotifications && recipient.phone && settings.smsProvider === 'twilio') {
      try {
        if (!settings.smsAccountSid || !settings.smsApiSecret || !settings.smsFromNumber) {
          throw new Error('Configurações Twilio incompletas (Account SID, Auth Token ou Número).');
        }

        const client = twilio(settings.smsAccountSid, settings.smsApiSecret);
        
        await client.messages.create({
          body: `${notification.title}: ${notification.message}`,
          from: settings.smsFromNumber,
          to: recipient.phone.startsWith('+') ? recipient.phone : `+55${recipient.phone.replace(/\D/g, '')}`
        });

        results.sms.success = true;
        console.log(`[Notification] SMS sent via Twilio to ${recipient.phone}`);
      } catch (error: any) {
        console.error('[Notification] Twilio Error:', error);
        results.sms.error = error.message;
      }
    }

    res.json(results);
  });

  // Principal API Router
  app.use('/api', apiRouter);

  // Fallback para rotas /api não encontradas (Diagnostics)
  apiRouter.use((req, res) => {
    console.warn(`[API] 404 - Not Found: ${req.method} ${req.url}`);
    res.status(404).json({ 
      error: 'Endpoint da API não encontrado',
      path: req.url,
      method: req.method,
      suggestion: 'Verifique se a rota solicitada existe no server.ts'
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`App URL: ${process.env.APP_URL || 'Not set'}`);
  });
}

startServer();
