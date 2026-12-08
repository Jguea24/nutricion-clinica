// Cliente compartido de Firebase (módulo ES) para la página pública y el panel admin.
// Requiere cargar antes, como script clásico: js/env.js (generado por scripts/build-env.mjs).
export const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';

const REQUIRED = ['FIREBASE_API_KEY', 'FIREBASE_AUTH_DOMAIN', 'FIREBASE_PROJECT_ID', 'FIREBASE_STORAGE_BUCKET', 'FIREBASE_APP_ID'];
const env = window.__ENV__ || {};
const read = key => (typeof env[key] === 'string' ? env[key].trim() : '');
const hasConfig = REQUIRED.every(key => read(key));

let app = null;
let db = null;
let auth = null;
let storage = null;

if (hasConfig) {
    try {
        const [{ initializeApp }, { getFirestore }, { getAuth }, { getStorage }] = await Promise.all([
            import(`${SDK}/firebase-app.js`),
            import(`${SDK}/firebase-firestore.js`),
            import(`${SDK}/firebase-auth.js`),
            import(`${SDK}/firebase-storage.js`)
        ]);
        app = initializeApp({
            apiKey: read('FIREBASE_API_KEY'),
            authDomain: read('FIREBASE_AUTH_DOMAIN'),
            projectId: read('FIREBASE_PROJECT_ID'),
            storageBucket: read('FIREBASE_STORAGE_BUCKET'),
            messagingSenderId: read('FIREBASE_MESSAGING_SENDER_ID') || undefined,
            appId: read('FIREBASE_APP_ID')
        });
        db = getFirestore(app);
        auth = getAuth(app);
        storage = getStorage(app);
    } catch (error) {
        console.warn('[NC] No se pudo iniciar Firebase:', error);
        app = db = auth = storage = null;
    }
}

// Devuelve una URL segura para <img src>: https://... o ruta relativa del sitio; si no, ''.
const imageUrl = value => {
    if (typeof value !== 'string' || !value.trim()) return '';
    const url = value.trim();
    if (/^https:\/\//i.test(url)) return url;
    // Foto subida desde el panel y guardada dentro de Firestore (plan gratis, sin Storage).
    if (/^data:image\/(webp|jpeg|png|avif);base64,[A-Za-z0-9+/]+=*$/.test(url)) return url;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return ''; // bloquea javascript:, data:, http:, etc.
    return url; // ruta relativa del sitio (assets/...)
};

// Subida de fotos a Cloud Storage: requiere el plan Blaze. Se activa con FIREBASE_STORAGE_ENABLED=true.
const storageEnabled = Boolean(storage) && read('FIREBASE_STORAGE_ENABLED') === 'true';

export const NC = Object.freeze({
    isConfigured: Boolean(db),
    storageEnabled,
    app,
    db,
    auth,
    storage,
    SDK,
    imageUrl
});

window.NC = NC;
