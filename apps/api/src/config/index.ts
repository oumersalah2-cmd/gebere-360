import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const candidates = [
  path.resolve(process.cwd(), 'apps/api/.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(process.cwd(), '.env'),
];

for (const envPath of candidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  frontendUrl: process.env.FRONTEND_URL || '',
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || '',
  whatsappBotApiKey: process.env.WHATSAPP_BOT_API_KEY || (process.env.NODE_ENV === 'test' ? 'test-whatsapp-key' : ''),
  telegramBotApiKey:
    process.env.TELEGRAM_BOT_API_KEY || (process.env.NODE_ENV === 'test' ? 'test-bot-api-key' : ''),
  isProduction: process.env.NODE_ENV === 'production',
};
