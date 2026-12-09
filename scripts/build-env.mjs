// Genera js/env.js a partir de variables de entorno.
// - En tu computadora: lee el archivo .env
// - En GitHub Actions: usa las variables del repositorio (process.env)
// Uso: node scripts/build-env.mjs   (o: npm run env)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEYS = [
    'FIREBASE_API_KEY',
    'FIREBASE_AUTH_DOMAIN',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_STORAGE_BUCKET',
    'FIREBASE_MESSAGING_SENDER_ID',
    'FIREBASE_APP_ID',
    'FIREBASE_STORAGE_ENABLED',
    'GA_MEASUREMENT_ID'
];
const OPTIONAL = new Set(['FIREBASE_MESSAGING_SENDER_ID', 'FIREBASE_STORAGE_ENABLED', 'GA_MEASUREMENT_ID']);

const parseDotEnv = file => {
    const values = {};
    for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq === -1) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        values[key] = value;
    }
    return values;
};

const dotEnvPath = join(root, '.env');
const fromFile = existsSync(dotEnvPath) ? parseDotEnv(dotEnvPath) : {};
const config = Object.fromEntries(KEYS.map(key => [key, (process.env[key] ?? fromFile[key] ?? '').trim()]));

const problems = [];
for (const key of KEYS) {
    if (!OPTIONAL.has(key) && !config[key]) problems.push(`Falta ${key}`);
}
if (config.FIREBASE_API_KEY && !/^AIza[0-9A-Za-z_-]{20,}$/.test(config.FIREBASE_API_KEY)) {
    problems.push('FIREBASE_API_KEY no parece una clave web de Firebase (empieza por "AIza").');
}
if (config.FIREBASE_PROJECT_ID && !/^[a-z0-9-]{4,40}$/.test(config.FIREBASE_PROJECT_ID)) {
    problems.push('FIREBASE_PROJECT_ID solo admite minúsculas, números y guiones.');
}
if (config.FIREBASE_STORAGE_ENABLED && !['true', 'false'].includes(config.FIREBASE_STORAGE_ENABLED)) {
    problems.push('FIREBASE_STORAGE_ENABLED debe ser true o false.');
}
if (config.GA_MEASUREMENT_ID && !/^G-[A-Z0-9]{4,16}$/.test(config.GA_MEASUREMENT_ID)) {
    problems.push('GA_MEASUREMENT_ID debe tener la forma G-XXXXXXX (Google Analytics 4).');
}
config.FIREBASE_STORAGE_ENABLED = config.FIREBASE_STORAGE_ENABLED || 'false';
// Protección: nunca se publica una cuenta de servicio (clave privada del Admin SDK).
const joined = Object.values(config).join(' ');
if (/PRIVATE KEY|service_account|client_email/i.test(joined)) {
    problems.push('Parece que pegaste datos de una cuenta de servicio. Usa solo la configuración de la app web.');
}

if (problems.length) {
    console.error('No se generó js/env.js:\n - ' + problems.join('\n - '));
    console.error('Revisa tu archivo .env (copia .env.example) o las variables del repositorio en GitHub.');
    process.exit(1);
}

const output = `// Archivo generado por scripts/build-env.mjs. No editar ni subir a git.\nwindow.__ENV__ = ${JSON.stringify(config, null, 4)};\n`;
writeFileSync(join(root, 'js', 'env.js'), output, 'utf8');
console.log('js/env.js generado correctamente para el proyecto', config.FIREBASE_PROJECT_ID);
