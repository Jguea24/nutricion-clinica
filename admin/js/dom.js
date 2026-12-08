// Utilidades de DOM, avisos (toasts), diálogos y mensajes de error del panel.
// Regla: los datos se insertan siempre con textContent / propiedades, nunca con innerHTML.

const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'required', 'readOnly', 'selected', 'multiple', 'htmlFor', 'type', 'name', 'id', 'tabIndex', 'maxLength', 'pattern', 'inputMode']);

function append(node, child) {
    if (child == null || child === false) return;
    if (Array.isArray(child)) {
        child.forEach(c => append(node, c));
        return;
    }
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
}

// el('button', { class: 'btn', text: 'Guardar', onclick: fn }, ...hijos)
export function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
        for (const [key, value] of Object.entries(props)) {
            if (value == null || value === false) continue;
            if (key === 'class') node.className = value;
            else if (key === 'text') node.textContent = value;
            else if (key === 'dataset') Object.assign(node.dataset, value);
            else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
            else if (PROPS.has(key)) node[key] = value;
            else node.setAttribute(key, value === true ? '' : String(value));
        }
    }
    append(node, children);
    return node;
}

// Mensajes de error en español a partir de los códigos de Firebase.
const ERRORS = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
    'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'Correo o contraseña incorrectos.',
    'auth/invalid-email': 'El correo electrónico no es válido.',
    'auth/user-disabled': 'Esta cuenta está desactivada.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
    'auth/network-request-failed': 'No hay conexión con el servidor. Revisa tu internet.',
    'auth/missing-email': 'Escribe tu correo electrónico.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Agrégala como administradora con su UID (sección «Agregar cuenta existente»).',
    'auth/weak-password': 'La contraseña es muy débil: usa al menos 8 caracteres.',
    'auth/operation-not-allowed': 'El acceso con correo y contraseña no está activado en Firebase Authentication.',
    'auth/admin-restricted-operation': 'La creación de cuentas está desactivada en Firebase (Authentication → Configuración → Acciones del usuario).',
    'auth/requires-recent-login': 'Por seguridad, vuelve a escribir tu contraseña actual.',
    'auth/missing-password': 'Escribe la contraseña.',
    'permission-denied': 'Permiso denegado: tu usuario no puede realizar esta acción (revisa que sea administrador y las reglas de seguridad).',
    'unavailable': 'El servidor no está disponible o no hay conexión. Inténtalo de nuevo.',
    'storage/unauthorized': 'Permiso denegado al subir o borrar la imagen (revisa las reglas de Storage; máximo 5 MB).',
    'storage/canceled': 'La subida se canceló.',
    'storage/retry-limit-exceeded': 'La subida tardó demasiado. Revisa tu conexión e inténtalo de nuevo.',
    'storage/quota-exceeded': 'Se superó la cuota de almacenamiento de Firebase.'
};

export function errorMessage(error) {
    if (!error) return 'Error desconocido.';
    if (typeof error === 'string') return error;
    if (error.code && ERRORS[error.code]) return ERRORS[error.code];
    return error.message || String(error);
}

// ---------- Toasts ----------
export function toast(message, type = 'success') {
    const host = document.getElementById('toasts');
    if (!host) return;
    const item = el('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' },
        el('span', { class: 'toast-text', text: message }),
        el('button', { type: 'button', class: 'toast-close', 'aria-label': 'Cerrar aviso', text: '×', onclick: () => item.remove() })
    );
    host.append(item);
    setTimeout(() => item.remove(), type === 'error' ? 9000 : 4500);
}

// ---------- Diálogo de confirmación ----------
export function confirmDialog(message, { title = 'Confirmar', confirmText = 'Aceptar', cancelText = 'Cancelar', danger = false } = {}) {
    if (typeof HTMLDialogElement !== 'function') return Promise.resolve(window.confirm(message));
    return new Promise(resolve => {
        const previous = document.activeElement;
        const cancelBtn = el('button', { type: 'button', class: 'btn btn-ghost', text: cancelText });
        const okBtn = el('button', { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, text: confirmText });
        const dialog = el('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title', 'aria-describedby': 'dialog-text' },
            el('h2', { id: 'dialog-title', class: 'dialog-title', text: title }),
            el('p', { id: 'dialog-text', class: 'dialog-text', text: message }),
            el('div', { class: 'dialog-actions' }, cancelBtn, okBtn)
        );
        let result = false;
        const close = value => { result = value; dialog.close(); };
        cancelBtn.addEventListener('click', () => close(false));
        okBtn.addEventListener('click', () => close(true));
        dialog.addEventListener('close', () => {
            dialog.remove();
            if (previous && typeof previous.focus === 'function' && previous.isConnected) previous.focus();
            resolve(result);
        });
        document.body.append(dialog);
        dialog.showModal();
        (danger ? cancelBtn : okBtn).focus();
    });
}

// Deshabilita un botón mientras corre una tarea asíncrona.
export async function withBusy(button, busyText, task) {
    const original = button.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    if (busyText) button.textContent = busyText;
    try {
        return await task();
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.textContent = original;
    }
}

export function loader(text = 'Cargando…') {
    return el('div', { class: 'loader', role: 'status' },
        el('span', { class: 'spinner', 'aria-hidden': 'true' }),
        el('span', { text })
    );
}

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Convierte un texto en slug: minúsculas, sin tildes, con guiones.
export function slugify(text) {
    return String(text || '')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)
        .replace(/-+$/g, '');
}

// Lectura / escritura con rutas tipo "highlights.0.title".
export function getPath(obj, path) {
    return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

export function setPath(obj, path, value) {
    const keys = path.split('.');
    let cur = obj;
    keys.forEach((key, i) => {
        if (i === keys.length - 1) {
            cur[key] = value;
            return;
        }
        if (cur[key] == null || typeof cur[key] !== 'object') cur[key] = /^\d+$/.test(keys[i + 1]) ? [] : {};
        cur = cur[key];
    });
    return obj;
}

export const clone = value => (value == null ? value : JSON.parse(JSON.stringify(value)));

// Acepta Timestamp de Firestore, Date o texto ISO.
export function toMillis(value) {
    if (!value) return null;
    if (typeof value.toMillis === 'function') return value.toMillis();
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? null : time;
}

export function formatDate(value) {
    const ms = toMillis(value);
    if (ms == null) return '';
    return new Date(ms).toLocaleDateString('es-EC', { year: 'numeric', month: 'short', day: 'numeric' });
}

// ---------- Registro de formularios con cambios sin guardar ----------
const forms = new Set();
export const registerForm = api => { forms.add(api); return api; };
export function hasUnsavedChanges() {
    for (const api of forms) {
        if (!api.element.isConnected) { forms.delete(api); continue; }
        if (api.isDirty()) return true;
    }
    return false;
}
export async function confirmDiscard() {
    if (!hasUnsavedChanges()) return true;
    return confirmDialog('Hay cambios sin guardar. Si continúas, se perderán.', {
        title: 'Cambios sin guardar', confirmText: 'Descartar cambios', cancelText: 'Seguir editando', danger: true
    });
}

window.addEventListener('beforeunload', event => {
    if (hasUnsavedChanges()) {
        event.preventDefault();
        event.returnValue = '';
    }
});
