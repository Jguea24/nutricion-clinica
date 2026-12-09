// Capa de datos del panel: Firestore, Auth y Storage (SDK modular por CDN, misma versión que NC.SDK).
import { NC } from '../../js/firebase-client.js';

async function loadSdk(name) {
    if (!NC.isConfigured) return null;
    try {
        return await import(`${NC.SDK}/${name}.js`);
    } catch (error) {
        console.warn(`[admin] No se pudo cargar ${name}:`, error);
        return null;
    }
}

const [fs, fa, st] = await Promise.all([
    loadSdk('firebase-firestore'),
    loadSdk('firebase-auth'),
    loadSdk('firebase-storage')
]);

export { NC };
export const ready = Boolean(NC.isConfigured && fs && fa && st);

const TIMESTAMP_FIELDS = ['createdAt', 'updatedAt'];
const stripMeta = data => {
    const out = Object.assign({}, data);
    TIMESTAMP_FIELDS.forEach(k => delete out[k]);
    return out;
};

// ---------------- Auth ----------------
export const auth = {
    onChange: callback => fa.onAuthStateChanged(NC.auth, callback),
    signIn: (email, password) => fa.signInWithEmailAndPassword(NC.auth, email, password),
    signOut: () => fa.signOut(NC.auth),
    // continueUrl: adónde vuelve el usuario después de crear la nueva contraseña (el panel).
    resetPassword: (email, continueUrl) => fa.sendPasswordResetEmail(NC.auth, email, continueUrl ? { url: continueUrl } : undefined),
    async isAdmin(uid) {
        const snap = await fs.getDoc(fs.doc(NC.db, 'admins', uid));
        return snap.exists();
    }
};

// ---------------- Firestore ----------------
export const now = () => fs.serverTimestamp();

export async function listCollection(name) {
    const snap = await fs.getDocs(fs.collection(NC.db, name));
    return snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
}

export async function countCollection(name) {
    const snap = await fs.getCountFromServer(fs.collection(NC.db, name));
    return snap.data().count;
}

export async function getSetting(key) {
    const snap = await fs.getDoc(fs.doc(NC.db, 'settings', key));
    return snap.exists() ? { exists: true, value: stripMeta(snap.data()) } : { exists: false, value: null };
}

export async function saveSetting(key, value, isNew) {
    const data = Object.assign(stripMeta(value), { updatedAt: now() });
    if (isNew) data.createdAt = now();
    await fs.setDoc(fs.doc(NC.db, 'settings', key), data, { merge: true });
}

export async function createItem(collectionName, data) {
    const payload = Object.assign(stripMeta(data), { createdAt: now(), updatedAt: now() });
    const ref = await fs.addDoc(fs.collection(NC.db, collectionName), payload);
    return ref.id;
}

export async function updateItem(collectionName, id, data) {
    await fs.updateDoc(fs.doc(NC.db, collectionName, id), Object.assign(stripMeta(data), { updatedAt: now() }));
}

export async function deleteItem(collectionName, id) {
    await fs.deleteDoc(fs.doc(NC.db, collectionName, id));
}

// updates: [{ id, position }]
export async function updatePositions(collectionName, updates) {
    const batch = fs.writeBatch(NC.db);
    updates.forEach(({ id, position }) => {
        batch.update(fs.doc(NC.db, collectionName, id), { position, updatedAt: now() });
    });
    await batch.commit();
}

// true si ya existe otro documento (distinto de exceptId) con ese slug.
export async function slugTaken(collectionName, slug, exceptId) {
    const q = fs.query(fs.collection(NC.db, collectionName), fs.where('slug', '==', slug), fs.limit(2));
    const snap = await fs.getDocs(q);
    return snap.docs.some(d => d.id !== exceptId);
}

// ---------------- Contenido inicial ----------------
const toTimestamp = value => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : fs.Timestamp.fromDate(date);
};

// Solo escribe documentos de settings que no existen y colecciones vacías. Nunca sobrescribe.
export async function seedContent(seedData) {
    const report = { settings: [], collections: [], skipped: [] };
    const settings = (seedData && seedData.settings) || {};
    for (const [key, value] of Object.entries(settings)) {
        const ref = fs.doc(NC.db, 'settings', key);
        const snap = await fs.getDoc(ref);
        if (snap.exists()) {
            report.skipped.push(`settings/${key}`);
            continue;
        }
        await fs.setDoc(ref, Object.assign(stripMeta(value), { createdAt: now(), updatedAt: now() }));
        report.settings.push(key);
    }

    const collections = ['heroSlides', 'services', 'methodologySteps', 'blogPosts', 'faqs'];
    for (const name of collections) {
        const items = Array.isArray(seedData && seedData[name]) ? seedData[name] : [];
        if (!items.length) continue;
        const existing = await fs.getDocs(fs.query(fs.collection(NC.db, name), fs.limit(1)));
        if (!existing.empty) {
            report.skipped.push(name);
            continue;
        }
        const batch = fs.writeBatch(NC.db);
        items.forEach((item, index) => {
            const data = stripMeta(item);
            delete data.id;
            if ('imageUrl' in data && typeof data.imagePath !== 'string') data.imagePath = '';
            if (name !== 'blogPosts' && typeof data.position !== 'number') data.position = index + 1;
            if (name === 'blogPosts') data.publishedAt = toTimestamp(data.publishedAt);
            data.createdAt = now();
            data.updatedAt = now();
            batch.set(fs.doc(fs.collection(NC.db, name)), data);
        });
        await batch.commit();
        report.collections.push({ name, count: items.length });
    }
    return report;
}

// ---------------- Storage ----------------
export async function uploadImage(path, blob, contentType) {
    const ref = st.ref(NC.storage, path);
    await st.uploadBytes(ref, blob, { contentType, cacheControl: 'public,max-age=31536000' });
    return st.getDownloadURL(ref);
}

// Borra un archivo de Storage; ignora "no encontrado". Solo rutas media/...
export async function deleteImage(path) {
    if (typeof path !== 'string' || !path.startsWith('media/')) return;
    try {
        await st.deleteObject(st.ref(NC.storage, path));
    } catch (error) {
        if (error && error.code === 'storage/object-not-found') return;
        console.warn('[admin] No se pudo borrar la imagen anterior:', error);
    }
}

// ---------------- Administradores ----------------
export const currentUser = () => (NC.auth ? NC.auth.currentUser : null);

export async function listAdmins() {
    const snap = await fs.getDocs(fs.collection(NC.db, 'admins'));
    return snap.docs.map(d => Object.assign({ uid: d.id }, d.data()));
}

export async function saveAdmin(uid, { email, name }, isNew) {
    const ref = fs.doc(NC.db, 'admins', uid);
    const me = currentUser();
    const payload = { email: String(email || '').trim().toLowerCase(), name: String(name || '').trim(), updatedAt: fs.serverTimestamp() };
    if (isNew) Object.assign(payload, { createdAt: fs.serverTimestamp(), createdBy: me ? me.uid : '' });
    await fs.setDoc(ref, payload, { merge: true });
}

export async function removeAdmin(uid) {
    await fs.deleteDoc(fs.doc(NC.db, 'admins', uid));
}

// Crea una cuenta nueva de Firebase Auth sin cerrar la sesión actual:
// se usa una instancia secundaria de la app solo para el alta.
export async function createAccount(email, password) {
    const appSdk = await import(`${NC.SDK}/firebase-app.js`);
    const secondary = appSdk.initializeApp(NC.app.options, `alta-${Date.now()}`);
    try {
        const secondaryAuth = fa.getAuth(secondary);
        const credential = await fa.createUserWithEmailAndPassword(secondaryAuth, email, password);
        const uid = credential.user.uid;
        await fa.signOut(secondaryAuth);
        return uid;
    } finally {
        await appSdk.deleteApp(secondary).catch(() => {});
    }
}

// Cambia la contraseña del usuario actual (Firebase exige confirmar la actual).
export async function changeOwnPassword(currentPassword, newPassword) {
    const user = currentUser();
    if (!user || !user.email) throw new Error('No hay una sesión activa.');
    const credential = fa.EmailAuthProvider.credential(user.email, currentPassword);
    await fa.reauthenticateWithCredential(user, credential);
    await fa.updatePassword(user, newPassword);
}
