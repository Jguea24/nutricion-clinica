// Panel administrativo de Nutrición Clínica (Firebase).
// index.html carga antes ../js/env.js como script clásico.
import { el, toast, loader, withBusy, errorMessage, confirmDiscard } from './js/dom.js';
import * as data from './js/data.js';
import { SECTIONS } from './js/sections.js';

const app = document.getElementById('app');
window.__ncAdminBooted = true;
const REQUIRED_ENV = ['FIREBASE_API_KEY', 'FIREBASE_AUTH_DOMAIN', 'FIREBASE_PROJECT_ID', 'FIREBASE_STORAGE_BUCKET', 'FIREBASE_APP_ID'];

// ------------------------------------------------------------------
// Pantallas básicas
// ------------------------------------------------------------------
function brandMark() {
    return el('div', { class: 'brand' },
        el('img', { src: '../assets/icons/favicon.svg', alt: '', width: 36, height: 36, class: 'brand-logo' }),
        el('div', null,
            el('p', { class: 'brand-name', text: 'Nutrición Clínica' }),
            el('p', { class: 'brand-sub', text: 'Panel administrativo' })
        )
    );
}

function showScreen(...children) {
    app.replaceChildren(el('main', { class: 'screen screen-center' },
        el('div', { class: 'auth-card' }, brandMark(), ...children)
    ));
}

function showNotConfigured() {
    document.title = 'Configuración pendiente · Panel administrativo';
    const env = window.__ENV__ || {};
    const envComplete = REQUIRED_ENV.every(k => typeof env[k] === 'string' && env[k].trim());
    const code = text => el('code', { text });
    showScreen(
        el('h1', { class: 'auth-title', text: envComplete ? 'No se pudo conectar con Firebase' : 'Falta configurar la conexión con Firebase' }),
        envComplete
            ? el('p', { text: 'El archivo js/env.js está completo, pero no se pudo cargar o iniciar Firebase. Revisa tu conexión a internet, que los valores sean correctos y recarga la página.' })
            : el('p', { text: 'El panel no encuentra el archivo js/env.js o le faltan valores. Ese archivo contiene la configuración web de Firebase y no se guarda en el repositorio.' }),
        el('h2', { class: 'auth-subtitle', text: 'Cómo solucionarlo' }),
        el('ol', { class: 'steps' },
            el('li', null, 'En local: crea un archivo ', code('.env'), ' (puedes copiar ', code('.env.example'), ') con las variables ',
                code('FIREBASE_API_KEY'), ', ', code('FIREBASE_AUTH_DOMAIN'), ', ', code('FIREBASE_PROJECT_ID'), ', ',
                code('FIREBASE_STORAGE_BUCKET'), ', ', code('FIREBASE_MESSAGING_SENDER_ID'), ' y ', code('FIREBASE_APP_ID'),
                ' y ejecuta ', code('npm run env'), '.'),
            el('li', null, 'En GitHub Pages: define esas mismas variables en Settings → Secrets and variables → Actions y vuelve a publicar.'),
            el('li', null, 'Consulta el README del proyecto para ver los pasos completos.')
        ),
        el('p', { class: 'note', text: 'Usa solo la configuración web de Firebase. Nunca pongas una cuenta de servicio (service account) en el sitio.' }),
        el('div', { class: 'form-actions' },
            el('a', { class: 'btn btn-ghost', href: '../index.html', text: 'Ir al sitio' }),
            el('button', { type: 'button', class: 'btn btn-primary', text: 'Reintentar', onclick: () => location.reload() })
        )
    );
}

function showLogin(message) {
    document.title = 'Iniciar sesión · Panel administrativo';
    const email = el('input', { type: 'email', id: 'login-email', class: 'input', required: true, autocomplete: 'username', inputmode: 'email' });
    const password = el('input', { type: 'password', id: 'login-password', class: 'input', required: true, autocomplete: 'current-password' });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: !message, text: message || '' });
    const info = el('p', { class: 'note', role: 'status', hidden: true });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary btn-block', text: 'Iniciar sesión' });
    // Abre la recuperación de contraseña en otra pestaña.
    const forgot = el('a', {
        class: 'link-button', href: 'recuperar.html', target: '_blank', rel: 'noopener',
        text: '¿Olvidaste tu contraseña?', 'aria-label': '¿Olvidaste tu contraseña? (se abre en otra pestaña)'
    });
    const form = el('form', { class: 'form' },
        el('div', { class: 'field' }, el('label', { class: 'field-label', htmlFor: 'login-email', text: 'Correo electrónico' }), email),
        el('div', { class: 'field' }, el('label', { class: 'field-label', htmlFor: 'login-password', text: 'Contraseña' }), password),
        error,
        info,
        submit,
        forgot
    );
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        error.hidden = true;
        info.hidden = true;
        await withBusy(submit, 'Entrando…', async () => {
            try {
                await data.auth.signIn(email.value.trim(), password.value);
                // onAuthStateChanged se encarga del resto.
            } catch (authError) {
                error.textContent = errorMessage(authError);
                error.hidden = false;
                password.focus();
            }
        });
    });
    showScreen(
        el('h1', { class: 'auth-title', text: 'Iniciar sesión' }),
        el('p', { class: 'muted', text: 'Acceso solo para la administración del sitio.' }),
        form
    );
    email.focus();
}

function signOutButton(cls = 'btn btn-ghost') {
    return el('button', {
        type: 'button', class: cls, text: 'Cerrar sesión',
        onclick: async event => {
            if (!(await confirmDiscard())) return;
            await withBusy(event.currentTarget, 'Saliendo…', async () => {
                try {
                    await data.auth.signOut();
                } catch (error) {
                    toast(`No se pudo cerrar sesión: ${errorMessage(error)}`, 'error');
                }
            });
        }
    });
}

function showNoPermission(user) {
    document.title = 'Sin permisos · Panel administrativo';
    showScreen(
        el('h1', { class: 'auth-title', text: 'Tu usuario no tiene permisos de administrador' }),
        el('p', null, 'Sesión iniciada como ', el('strong', { text: user.email || user.uid }), '.'),
        el('p', { class: 'muted', text: 'Para obtener acceso, una persona con acceso a la consola de Firebase debe crear el documento admins/{uid} con tu identificador de usuario:' }),
        el('p', null, el('code', { class: 'uid', text: user.uid })),
        el('div', { class: 'form-actions' }, signOutButton('btn btn-primary'))
    );
}

function showCheckError(user, message) {
    showScreen(
        el('h1', { class: 'auth-title', text: 'No se pudo verificar tu acceso' }),
        el('p', { class: 'form-error', role: 'alert', text: message }),
        el('div', { class: 'form-actions' },
            signOutButton(),
            el('button', { type: 'button', class: 'btn btn-primary', text: 'Reintentar', onclick: () => handleUser(user, true) })
        )
    );
}

// ------------------------------------------------------------------
// Layout del panel
// ------------------------------------------------------------------
let shell = null; // { content, navLinks, current }

const sectionById = id => SECTIONS.find(s => s.id === id);
const sectionFromHash = () => sectionById(location.hash.replace(/^#/, '')) || SECTIONS[0];

async function goTo(id) {
    const section = sectionById(id);
    if (!shell || !section || shell.current === id) return;
    if (!(await confirmDiscard())) return;
    history.pushState(null, '', `#${id}`);
    renderSection(section, true);
}

function showPanel(user) {
    const navLinks = new Map();
    const list = el('ul', { class: 'nav-list' });
    SECTIONS.forEach(section => {
        const link = el('a', {
            class: 'nav-link', href: `#${section.id}`, text: section.label,
            onclick: event => {
                event.preventDefault();
                goTo(section.id);
            }
        });
        navLinks.set(section.id, link);
        list.append(el('li', null, link));
    });

    const content = el('main', { class: 'content', id: 'content', tabIndex: -1 });
    const sidebar = el('aside', { class: 'sidebar' },
        brandMark(),
        el('nav', { class: 'nav', 'aria-label': 'Secciones del panel' }, list),
        el('div', { class: 'sidebar-footer' },
            el('a', { class: 'btn btn-ghost btn-sm', href: '../index.html', target: '_blank', rel: 'noopener', text: 'Ver sitio ↗' }),
            el('p', { class: 'user-email', title: user.email || '', text: user.email || '' }),
            signOutButton('btn btn-secondary btn-sm')
        )
    );

    app.replaceChildren(el('div', { class: 'layout' }, sidebar, content));
    shell = { content, navLinks, current: null };
    renderSection(sectionFromHash(), false);
}

function renderSection(section, moveFocus) {
    if (!shell) return;
    shell.current = section.id;
    shell.navLinks.forEach((link, id) => {
        if (id === section.id) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    document.title = `${section.title} · Panel administrativo`;
    const activeLink = shell.navLinks.get(section.id);
    if (activeLink && typeof activeLink.scrollIntoView === 'function') activeLink.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const heading = el('h1', { class: 'page-title', tabIndex: -1, text: section.title });
    shell.content.replaceChildren(
        el('header', { class: 'page-header' }, heading, section.intro ? el('p', { class: 'page-intro', text: section.intro }) : null),
        ...section.build(goTo).map(editor => editor.element)
    );
    if (moveFocus) {
        heading.focus();
        window.scrollTo(0, 0);
    }
}

window.addEventListener('popstate', async () => {
    if (!shell) return;
    const section = sectionFromHash();
    if (section.id === shell.current) return;
    if (!(await confirmDiscard())) {
        history.pushState(null, '', `#${shell.current}`);
        return;
    }
    renderSection(section, true);
});

// ------------------------------------------------------------------
// Sesión
// ------------------------------------------------------------------
let currentUid = null;

async function handleUser(user, force = false) {
    if (!user) {
        currentUid = null;
        shell = null;
        showLogin();
        return;
    }
    if (!force && user.uid === currentUid && shell) return;
    app.replaceChildren(el('div', { class: 'screen screen-center' }, loader('Verificando permisos…')));
    let isAdmin = false;
    try {
        isAdmin = await data.auth.isAdmin(user.uid);
    } catch (error) {
        // Las reglas solo permiten leer admins/{uid} propio; un permission-denied aquí indica reglas sin desplegar.
        showCheckError(user, errorMessage(error));
        return;
    }
    if (!isAdmin) {
        currentUid = null;
        shell = null;
        showNoPermission(user);
        return;
    }
    currentUid = user.uid;
    showPanel(user);
}

if (!data.ready) {
    showNotConfigured();
} else {
    data.auth.onChange(user => { handleUser(user); });
}
