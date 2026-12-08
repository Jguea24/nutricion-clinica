// Formulario para un documento de settings/{key}. Guarda con setDoc (merge).
import { el, loader, clone, errorMessage } from './dom.js';
import { buildForm } from './form.js';
import { getSetting, saveSetting } from './data.js';

// Rellena con los valores por defecto los campos que falten.
function withDefaults(value, defaults) {
    const out = clone(defaults) || {};
    if (value && typeof value === 'object') {
        Object.entries(value).forEach(([k, v]) => {
            if (Array.isArray(v) && Array.isArray(out[k])) {
                out[k] = out[k].map((d, i) => Object.assign({}, d, v[i] || {}));
            } else {
                out[k] = v;
            }
        });
    }
    return out;
}

/**
 * createSettingsEditor({ key, title, description, notes, fields, defaults, normalize })
 */
export function createSettingsEditor({ key, title, description, notes = [], fields, defaults = {}, normalize }) {
    const headingId = `settings-${key}`;
    const body = el('div', { class: 'settings-body' });
    const element = el('section', { class: 'card', 'aria-labelledby': headingId },
        el('header', { class: 'card-header' },
            el('div', null,
                el('h2', { class: 'card-title', id: headingId, text: title }),
                description ? el('p', { class: 'card-subtitle', text: description }) : null
            )
        ),
        notes.map(text => el('p', { class: 'note', text })),
        body
    );

    async function load() {
        body.replaceChildren(loader('Cargando…'));
        let result;
        try {
            result = await getSetting(key);
        } catch (error) {
            body.replaceChildren(
                el('p', { class: 'form-error', role: 'alert', text: `No se pudo cargar: ${errorMessage(error)}` }),
                el('button', { type: 'button', class: 'btn btn-secondary', text: 'Reintentar', onclick: load })
            );
            return;
        }
        let exists = result.exists;
        const form = buildForm({
            fields,
            values: withDefaults(result.value, defaults),
            preserve: true,
            onSubmit: async next => {
                await saveSetting(key, normalize ? normalize(next) : next, !exists);
                exists = true;
            }
        });
        const warning = el('p', { class: 'note note-warn', text: 'Este bloque aún no está guardado en la base de datos; el sitio muestra el texto original.' });
        body.replaceChildren(...(exists ? [] : [warning]), form.element);
    }

    load();
    return { element, load };
}
