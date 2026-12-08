// Secciones "Administradores" y "Mi cuenta" del panel.
// Regla: datos siempre con textContent (vía el()), nunca innerHTML.
import { el, toast, confirmDialog, withBusy, errorMessage, formatDate, loader } from './dom.js';
import * as data from './data.js';

const MIN_PASSWORD = 8;
const UID_RE = /^[A-Za-z0-9]{20,128}$/;

let fieldCounter = 0;
const nextId = prefix => `${prefix}-${++fieldCounter}`;

function field(label, input, help) {
    const helpId = help ? `${input.id}-help` : null;
    if (helpId) input.setAttribute('aria-describedby', helpId);
    return el('div', { class: 'field' },
        el('label', { class: 'field-label', htmlFor: input.id, text: label }),
        input,
        help ? el('p', { class: 'field-help', id: helpId, text: help }) : null
    );
}

function textInput(props) {
    return el('input', Object.assign({ class: 'input', id: nextId('f'), autocomplete: 'off' }, props));
}

// Campo de contraseña con botón Mostrar/Ocultar.
function passwordField(label, { autocomplete = 'new-password', help } = {}) {
    const input = textInput({ type: 'password', required: true, autocomplete, minLength: MIN_PASSWORD });
    input.minLength = MIN_PASSWORD;
    const toggle = el('button', {
        type: 'button', class: 'btn btn-ghost btn-sm password-toggle', text: 'Mostrar', 'aria-pressed': 'false',
        'aria-label': `Mostrar ${label.toLowerCase()}`,
        onclick: () => {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            toggle.textContent = show ? 'Ocultar' : 'Mostrar';
            toggle.setAttribute('aria-pressed', String(show));
        }
    });
    const wrapper = el('div', { class: 'field' },
        el('label', { class: 'field-label', htmlFor: input.id, text: label }),
        el('div', { class: 'password-row' }, input, toggle),
        help ? el('p', { class: 'field-help', text: help }) : null
    );
    return { input, element: wrapper };
}

// Contraseña temporal aleatoria (14 caracteres, sin caracteres confusos).
function randomPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%*?';
    const bytes = crypto.getRandomValues(new Uint32Array(14));
    return Array.from(bytes, n => chars[n % chars.length]).join('');
}

const resetUrl = () => new URL('./', location.href).href;

async function sendReset(email, button) {
    await withBusy(button, 'Enviando…', async () => {
        try {
            await data.auth.resetPassword(email, resetUrl());
            toast(`Se envió un enlace para crear contraseña a ${email}.`);
        } catch (error) {
            if (error && error.code === 'auth/unauthorized-continue-uri') {
                await data.auth.resetPassword(email);
                toast(`Se envió un enlace para crear contraseña a ${email}.`);
            } else {
                toast(errorMessage(error), 'error');
            }
        }
    });
}

// ------------------------------------------------------------------
// Lista de administradores
// ------------------------------------------------------------------
function createAdminList() {
    const list = el('div', { class: 'item-list', 'aria-live': 'polite' });
    const count = el('p', { class: 'card-subtitle' });
    const element = el('section', { class: 'card', 'aria-labelledby': 'admins-title' },
        el('header', { class: 'card-header' },
            el('div', null,
                el('h2', { class: 'card-title', id: 'admins-title', text: 'Administradores' }),
                count
            )
        ),
        el('p', { class: 'note', text: 'Los administradores pueden editar todo el contenido del sitio y gestionar a otros administradores. Nadie puede quitarse el acceso a sí mismo, así el sitio nunca se queda sin administrador.' }),
        list
    );

    async function load() {
        list.replaceChildren(loader('Cargando administradores…'));
        try {
            const me = data.currentUser();
            const admins = (await data.listAdmins()).sort((a, b) => {
                if (me && a.uid === me.uid) return -1;
                if (me && b.uid === me.uid) return 1;
                return String(a.name || a.email).localeCompare(String(b.name || b.email), 'es');
            });
            count.textContent = admins.length === 1 ? '1 administrador' : `${admins.length} administradores`;
            list.replaceChildren(...admins.map(admin => renderAdmin(admin, me && admin.uid === me.uid)));
        } catch (error) {
            list.replaceChildren(el('p', { class: 'form-error', role: 'alert', text: `No se pudo cargar la lista: ${errorMessage(error)}` }));
        }
    }

    function renderAdmin(admin, isMe) {
        const label = admin.name || admin.email || admin.uid;
        const initial = (label || '?').trim().charAt(0).toUpperCase();
        const meta = [admin.email && admin.name ? admin.email : '', admin.createdAt ? `Agregado el ${formatDate(admin.createdAt)}` : ''].filter(Boolean).join(' · ');
        const resetBtn = el('button', { type: 'button', class: 'btn btn-secondary btn-sm', text: 'Enviar enlace de contraseña' });
        resetBtn.addEventListener('click', async () => {
            if (!admin.email) {
                toast('Este administrador no tiene correo registrado.', 'error');
                return;
            }
            const ok = await confirmDialog(`Se enviará a ${admin.email} un correo con un enlace para crear una contraseña nueva.`, { title: 'Enviar enlace', confirmText: 'Enviar' });
            if (ok) await sendReset(admin.email, resetBtn);
        });
        const removeBtn = el('button', {
            type: 'button', class: 'btn btn-danger-ghost btn-sm', text: 'Quitar acceso', disabled: isMe,
            title: isMe ? 'No puedes quitarte el acceso a ti mismo' : null
        });
        removeBtn.addEventListener('click', async () => {
            const ok = await confirmDialog(
                `${label} dejará de poder entrar al panel. Su cuenta de usuario no se borra: si quieres eliminarla del todo, hazlo en la consola de Firebase → Authentication.`,
                { title: 'Quitar acceso de administrador', confirmText: 'Quitar acceso', danger: true }
            );
            if (!ok) return;
            await withBusy(removeBtn, 'Quitando…', async () => {
                try {
                    await data.removeAdmin(admin.uid);
                    toast(`${label} ya no es administrador.`);
                    load();
                } catch (error) {
                    toast(errorMessage(error), 'error');
                }
            });
        });
        return el('article', { class: 'item admin-item' },
            el('span', { class: 'avatar', 'aria-hidden': 'true', text: initial }),
            el('div', { class: 'item-main' },
                el('p', { class: 'item-title' }, label, isMe ? el('span', { class: 'badge badge-on badge-inline', text: 'Tú' }) : null),
                meta ? el('p', { class: 'item-meta', text: meta }) : null,
                el('p', { class: 'item-meta item-uid', text: `UID: ${admin.uid}` })
            ),
            el('div', { class: 'item-actions' }, resetBtn, removeBtn)
        );
    }

    load();
    return { element, reload: load };
}

// ------------------------------------------------------------------
// Crear administrador nuevo
// ------------------------------------------------------------------
function createNewAdminForm(onCreated) {
    const name = textInput({ type: 'text', maxLength: 100, autocomplete: 'off' });
    const email = textInput({ type: 'email', required: true, maxLength: 200, inputMode: 'email' });
    const password = passwordField('Contraseña temporal', { help: `Mínimo ${MIN_PASSWORD} caracteres. Compártela por un medio seguro o envía el enlace para que la persona elija la suya.` });
    const generate = el('button', {
        type: 'button', class: 'btn btn-ghost btn-sm', text: 'Generar contraseña segura',
        onclick: () => {
            password.input.value = randomPassword();
            password.input.type = 'text';
            password.element.querySelector('.password-toggle').textContent = 'Ocultar';
            password.input.focus();
        }
    });
    const sendLink = el('input', { type: 'checkbox', id: nextId('chk'), checked: true });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary', text: 'Crear administrador' });

    const form = el('form', { class: 'form', novalidate: true },
        el('div', { class: 'form-grid' },
            field('Nombre', name, 'Opcional. Se muestra en la lista de administradores.'),
            field('Correo electrónico', email)
        ),
        password.element,
        el('div', { class: 'form-actions form-actions-start' }, generate),
        el('label', { class: 'check-row', htmlFor: sendLink.id }, sendLink, el('span', { text: 'Enviarle un correo para que elija su propia contraseña' })),
        error,
        el('div', { class: 'form-actions form-actions-start' }, submit)
    );

    form.addEventListener('submit', async event => {
        event.preventDefault();
        error.hidden = true;
        const emailValue = email.value.trim().toLowerCase();
        if (!emailValue || !email.checkValidity()) return showError('Escribe un correo electrónico válido.', email);
        if (password.input.value.length < MIN_PASSWORD) return showError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`, password.input);
        const ok = await confirmDialog(`Se creará una cuenta para ${emailValue} con acceso completo al panel.`, { title: 'Crear administrador', confirmText: 'Crear' });
        if (!ok) return;
        await withBusy(submit, 'Creando…', async () => {
            let uid = null;
            try {
                uid = await data.createAccount(emailValue, password.input.value);
                await data.saveAdmin(uid, { email: emailValue, name: name.value }, true);
            } catch (createError) {
                if (uid) {
                    showError(`La cuenta se creó (UID ${uid}) pero no se pudo darle permisos: ${errorMessage(createError)}. Agrégala con «Agregar cuenta existente».`);
                } else {
                    showError(errorMessage(createError));
                }
                return;
            }
            toast(`${emailValue} ya es administrador.`);
            if (sendLink.checked) await sendReset(emailValue, submit);
            form.reset();
            sendLink.checked = true;
            password.input.type = 'password';
            onCreated();
        });
    });

    function showError(message, focusTarget) {
        error.textContent = message;
        error.hidden = false;
        if (focusTarget) focusTarget.focus();
    }

    return el('section', { class: 'card', 'aria-labelledby': 'new-admin-title' },
        el('header', { class: 'card-header' },
            el('div', null,
                el('h2', { class: 'card-title', id: 'new-admin-title', text: 'Agregar administrador' }),
                el('p', { class: 'card-subtitle', text: 'Crea la cuenta de una persona nueva con acceso al panel.' })
            )
        ),
        form
    );
}

// ------------------------------------------------------------------
// Dar acceso a una cuenta que ya existe en Firebase Authentication
// ------------------------------------------------------------------
function createExistingAdminForm(onCreated) {
    const uid = textInput({ type: 'text', required: true, maxLength: 128, spellcheck: 'false' });
    const email = textInput({ type: 'email', required: true, maxLength: 200, inputMode: 'email' });
    const name = textInput({ type: 'text', maxLength: 100 });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const submit = el('button', { type: 'submit', class: 'btn btn-secondary', text: 'Dar acceso' });
    const form = el('form', { class: 'form', novalidate: true },
        field('UID del usuario', uid, 'Lo ves en Firebase → Authentication → Usuarios, o en la pantalla «no tiene permisos» del panel cuando esa persona inicia sesión.'),
        el('div', { class: 'form-grid' }, field('Correo electrónico', email), field('Nombre (opcional)', name)),
        error,
        el('div', { class: 'form-actions form-actions-start' }, submit)
    );
    form.addEventListener('submit', async event => {
        event.preventDefault();
        error.hidden = true;
        const uidValue = uid.value.trim();
        if (!UID_RE.test(uidValue)) {
            error.textContent = 'El UID no es válido: son 28 letras y números, sin espacios.';
            error.hidden = false;
            uid.focus();
            return;
        }
        if (!email.value.trim() || !email.checkValidity()) {
            error.textContent = 'Escribe un correo electrónico válido.';
            error.hidden = false;
            email.focus();
            return;
        }
        await withBusy(submit, 'Guardando…', async () => {
            try {
                await data.saveAdmin(uidValue, { email: email.value, name: name.value }, true);
                toast('Acceso de administrador concedido.');
                form.reset();
                onCreated();
            } catch (saveError) {
                error.textContent = errorMessage(saveError);
                error.hidden = false;
            }
        });
    });
    return el('section', { class: 'card' },
        el('details', { class: 'card-details' },
            el('summary', { class: 'card-title', text: 'Agregar cuenta existente (con su UID)' }),
            el('p', { class: 'card-subtitle', text: 'Para alguien que ya tiene usuario en Firebase Authentication pero todavía no es administrador.' }),
            form
        )
    );
}

export function createAdminsSection() {
    const list = createAdminList();
    return [
        list,
        { element: createNewAdminForm(list.reload) },
        { element: createExistingAdminForm(list.reload) }
    ];
}

// ------------------------------------------------------------------
// Mi cuenta
// ------------------------------------------------------------------
export function createAccountSection() {
    const user = data.currentUser();
    const email = user ? user.email || '' : '';

    // Datos personales (nombre visible en la lista de administradores).
    const name = textInput({ type: 'text', maxLength: 100 });
    const emailInput = textInput({ type: 'email', value: email, readOnly: true });
    const saveName = el('button', { type: 'submit', class: 'btn btn-primary', text: 'Guardar nombre' });
    const profileForm = el('form', { class: 'form' },
        el('div', { class: 'form-grid' },
            field('Nombre', name),
            field('Correo electrónico', emailInput, 'El correo de acceso no se puede cambiar desde aquí.')
        ),
        el('div', { class: 'form-actions form-actions-start' }, saveName)
    );
    if (user) {
        data.listAdmins()
            .then(admins => {
                const mine = admins.find(a => a.uid === user.uid);
                if (mine && mine.name) name.value = mine.name;
            })
            .catch(() => {});
    }
    profileForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!user) return;
        await withBusy(saveName, 'Guardando…', async () => {
            try {
                await data.saveAdmin(user.uid, { email, name: name.value }, false);
                toast('Nombre actualizado.');
            } catch (error) {
                toast(errorMessage(error), 'error');
            }
        });
    });

    // Cambio de contraseña.
    const current = passwordField('Contraseña actual', { autocomplete: 'current-password' });
    current.input.removeAttribute('minlength');
    const next = passwordField('Contraseña nueva', { help: `Mínimo ${MIN_PASSWORD} caracteres. Usa letras, números y algún símbolo.` });
    const repeat = passwordField('Repite la contraseña nueva');
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary', text: 'Cambiar contraseña' });
    const passwordForm = el('form', { class: 'form', novalidate: true },
        el('input', { type: 'email', value: email, autocomplete: 'username', hidden: true, readOnly: true, 'aria-hidden': 'true', tabIndex: -1 }),
        current.element, next.element, repeat.element, error,
        el('div', { class: 'form-actions form-actions-start' }, submit)
    );
    passwordForm.addEventListener('submit', async event => {
        event.preventDefault();
        error.hidden = true;
        const fail = (message, target) => {
            error.textContent = message;
            error.hidden = false;
            target.focus();
        };
        if (!current.input.value) return fail('Escribe tu contraseña actual.', current.input);
        if (next.input.value.length < MIN_PASSWORD) return fail(`La contraseña nueva debe tener al menos ${MIN_PASSWORD} caracteres.`, next.input);
        if (next.input.value !== repeat.input.value) return fail('Las contraseñas nuevas no coinciden.', repeat.input);
        if (next.input.value === current.input.value) return fail('La contraseña nueva debe ser distinta de la actual.', next.input);
        await withBusy(submit, 'Cambiando…', async () => {
            try {
                await data.changeOwnPassword(current.input.value, next.input.value);
                passwordForm.reset();
                toast('Contraseña cambiada correctamente.');
            } catch (changeError) {
                const code = changeError && changeError.code;
                if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials') {
                    fail('La contraseña actual no es correcta.', current.input);
                } else {
                    fail(errorMessage(changeError), next.input);
                }
            }
        });
    });

    return [
        {
            element: el('section', { class: 'card', 'aria-labelledby': 'account-profile' },
                el('header', { class: 'card-header' }, el('h2', { class: 'card-title', id: 'account-profile', text: 'Mis datos' })),
                profileForm
            )
        },
        {
            element: el('section', { class: 'card', 'aria-labelledby': 'account-password' },
                el('header', { class: 'card-header' },
                    el('div', null,
                        el('h2', { class: 'card-title', id: 'account-password', text: 'Cambiar contraseña' }),
                        el('p', { class: 'card-subtitle', text: 'Por seguridad, Firebase pide confirmar tu contraseña actual.' })
                    )
                ),
                passwordForm
            )
        }
    ];
}
