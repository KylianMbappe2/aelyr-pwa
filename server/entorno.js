// Carga .env si existe (Node 22: process.loadEnvFile). Las claves nunca van en el repositorio.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const archivo = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(archivo)) process.loadEnvFile(archivo);
