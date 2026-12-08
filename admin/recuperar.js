// Recuperación de contraseña del panel: envía el correo de Firebase Auth con el enlace para crear una nueva.
import { withBusy, errorMessage } from './js/dom.js';
import * as data from './js/data.js';

const form = document.getElementById('reset-form');
const email = document.getElementById('reset-email');
const submit = document.getElementById('reset-submit');
const error = document.getElementById('reset-error');
const done = document.getElementById('reset-done');
const sentTo = document.getElementById('reset-sent-to');
const again = document.getElementById('reset-again');

const showError = message => {
    error.textContent = message;
    error.hidden = false;
};

if (!data.ready) {
    showError('No se pudo conectar con Firebase. Revisa la configuración (js/env.js) o tu conexión a internet y recarga la página.');
} else {
    submit.disabled = false;
    email.focus();
}

// Tras crear la contraseña nueva, el correo de Firebase ofrece volver al panel.
const continueUrl = new URL('./', location.href).href;

form.addEventListener('submit', async event => {
    event.preventDefault();
    error.hidden = true;
    const value = email.value.trim();
    if (!value || !email.checkValidity()) {
        showError('Escribe un correo electrónico válido.');
        email.focus();
        return;
    }
    await withBusy(submit, 'Enviando…', async () => {
        try {
            await data.auth.resetPassword(value, continueUrl);
            showDone(value);
        } catch (resetError) {
            // Por seguridad no se revela si el correo existe o no.
            if (resetError && resetError.code === 'auth/user-not-found') {
                showDone(value);
            } else if (resetError && resetError.code === 'auth/unauthorized-continue-uri') {
                // El dominio no está autorizado para volver al panel: se envía el correo sin enlace de regreso.
                try {
                    await data.auth.resetPassword(value);
                    showDone(value);
                } catch (retryError) {
                    showError(errorMessage(retryError));
                }
            } else {
                showError(errorMessage(resetError));
            }
        }
    });
});

function showDone(value) {
    sentTo.textContent = value;
    form.hidden = true;
    done.hidden = false;
    done.focus();
}

again.addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    email.value = '';
    email.focus();
});
