// Crea .env con claves VAPID y un token de administrador. No sobrescribe un .env existente.
import * as webpush from 'web-push';
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const archivo = new URL('../.env', import.meta.url);
if (existsSync(archivo)) {
  console.log('.env ya existe; no se modificó.');
} else {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  writeFileSync(archivo, [
    'PORT=4360',
    `VAPID_PUBLIC_KEY=${publicKey}`,
    `VAPID_PRIVATE_KEY=${privateKey}`,
    'VAPID_SUBJECT=mailto:aelyr@example.com',
    `PUSH_ADMIN_TOKEN=${randomBytes(24).toString('hex')}`,
    '',
  ].join('\n'), { mode: 0o600 });
  console.log('.env creado con claves VAPID nuevas (no lo subas a Git).');
}
