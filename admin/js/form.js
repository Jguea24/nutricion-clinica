// Constructor genérico de formularios a partir de una lista de campos.
import { el, getPath, setPath, clone, slugify, toast, errorMessage, registerForm } from './dom.js';
import { createImageField } from './image-field.js';

let counter = 0;
const HTTPS_PATTERN = 'https://.+';
const SLUG_PATTERN = '[a-z0-9]+(-[a-z0-9]+)*';

/**
 * Tipos de campo:
 *  text | textarea | email | tel | url (solo https) | slug | checkbox | image | group | note
 * Propiedades comunes: name, label, help, required, maxLength, placeholder, rows, pattern, patternHelp
 * image: { name (imageUrl), pathName (imagePath), alt (imageAlt), folder, required }
 * slug:  { source: 'title' } genera el slug a partir de otro campo mientras no se edite a mano
 * group: { label, fields: [...] }
 */
export function buildForm({ fields, values = {}, preserve = false, submitLabel = 'Guardar cambios', onSubmit, onCancel, cancelLabel = 'Cancelar', successMessage = 'Cambios guardados.', validate }) {
    const formId = `form-${++counter}`;
    const original = clone(values) || {};
    const controls = []; // { field, input }
    const images = [];   // { field, api }
    const form = el('form', { class: 'form', id: formId, novalidate: false });
    const errorBox = el('p', { class: 'form-error', role: 'alert', hidden: true });

    function markChange() {
        form.dispatchEvent(new CustomEvent('nc:change'));
    }

    function renderField(field, parent) {
        const id = `${formId}-${(field.name || 'f').replace(/\W+/g, '-')}`;
        const helpId = field.help ? `${id}-help` : null;
        const current = field.name ? getPath(values, field.name) : undefined;

        if (field.type === 'note') {
            parent.append(el('p', { class: `note ${field.tone ? `note-${field.tone}` : ''}`, text: field.text }));
            return;
        }

        if (field.type === 'group') {
            const set = el('fieldset', { class: 'group' }, el('legend', { class: 'group-legend', text: field.label }));
            if (field.help) set.append(el('p', { class: 'field-help', text: field.help }));
            const grid = el('div', { class: 'group-grid' });
            field.fields.forEach(sub => renderField(sub, grid));
            set.append(grid);
            parent.append(set);
            return;
        }

        if (field.type === 'image') {
            const api = createImageField({
                label: field.label,
                folder: field.folder,
                required: Boolean(field.required),
                help: field.help,
                url: typeof current === 'string' ? current : '',
                path: getPath(values, field.pathName) || '',
                alt: field.alt ? getPath(values, field.alt) || '' : '',
                withAlt: Boolean(field.alt),
                variant: field.variant,
                onChange: markChange
            });
            images.push({ field, api });
            parent.append(el('div', { class: 'field field-wide' }, api.element));
            return;
        }

        if (field.type === 'checkbox') {
            const input = el('input', { type: 'checkbox', id, class: 'switch-input', checked: Boolean(current ?? field.default) });
            if (helpId) input.setAttribute('aria-describedby', helpId);
            input.addEventListener('change', markChange);
            controls.push({ field, input });
            parent.append(el('div', { class: 'field field-check' },
                el('label', { class: 'switch', htmlFor: id }, input, el('span', { class: 'switch-track', 'aria-hidden': 'true' }), el('span', { text: field.label })),
                helpId ? el('p', { class: 'field-help', id: helpId, text: field.help }) : null
            ));
            return;
        }

        let input;
        const common = {
            id, class: field.type === 'textarea' ? 'input textarea' : 'input',
            required: Boolean(field.required),
            placeholder: field.placeholder,
            autocomplete: field.autocomplete || 'off',
            spellcheck: field.type === 'textarea' || field.type === 'text' ? 'true' : 'false'
        };
        if (field.maxLength) common.maxLength = field.maxLength;
        if (field.type === 'textarea') {
            input = el('textarea', Object.assign(common, { rows: field.rows || 4 }));
        } else {
            const type = { email: 'email', tel: 'tel', url: 'url' }[field.type] || 'text';
            input = el('input', Object.assign(common, { type }));
            if (field.type === 'url') {
                input.pattern = HTTPS_PATTERN;
                input.inputMode = 'url';
            } else if (field.type === 'slug') {
                input.pattern = SLUG_PATTERN;
            } else if (field.pattern) {
                input.pattern = field.pattern;
            }
            if (field.inputMode) input.inputMode = field.inputMode;
        }
        input.value = current == null ? (field.default ?? '') : String(current);
        if (helpId) input.setAttribute('aria-describedby', helpId);
        input.addEventListener('input', markChange);
        input.addEventListener('invalid', () => {
            if (input.validity.patternMismatch) {
                if (field.type === 'url') input.setCustomValidity('La dirección debe empezar por https://');
                else if (field.type === 'slug') input.setCustomValidity('Usa solo minúsculas, números y guiones (ej. mi-articulo).');
                else if (field.patternHelp) input.setCustomValidity(field.patternHelp);
            }
        });
        input.addEventListener('input', () => input.setCustomValidity(''));
        controls.push({ field, input });

        parent.append(el('div', { class: `field ${field.wide || field.type === 'textarea' ? 'field-wide' : ''}` },
            el('label', { class: 'field-label', htmlFor: id }, field.label, field.required ? el('span', { class: 'req-mark', text: ' *' }) : null),
            input,
            helpId ? el('p', { class: 'field-help', id: helpId, text: field.help }) : null
        ));
    }

    const grid = el('div', { class: 'form-grid' });
    fields.forEach(field => renderField(field, grid));

    // Slugs automáticos
    controls.filter(c => c.field.type === 'slug' && c.field.source).forEach(slugCtl => {
        const source = controls.find(c => c.field.name === slugCtl.field.source);
        if (!source) return;
        let manual = Boolean(slugCtl.input.value) && slugCtl.input.value !== slugify(source.input.value);
        slugCtl.input.addEventListener('input', () => {
            manual = slugCtl.input.value.trim() !== '';
        });
        slugCtl.input.addEventListener('blur', () => {
            slugCtl.input.value = slugify(slugCtl.input.value) || slugCtl.input.value.trim();
        });
        source.input.addEventListener('input', () => {
            if (!manual) slugCtl.input.value = slugify(source.input.value);
        });
    });

    const submitBtn = el('button', { type: 'submit', class: 'btn btn-primary', text: submitLabel });
    const actions = el('div', { class: 'form-actions' }, submitBtn);
    if (onCancel) {
        actions.prepend(el('button', { type: 'button', class: 'btn btn-ghost', text: cancelLabel, onclick: onCancel }));
    }
    form.append(grid, errorBox, actions);

    function collect() {
        const out = preserve ? clone(original) : {};
        controls.forEach(({ field, input }) => {
            let v;
            if (field.type === 'checkbox') v = input.checked;
            else if (field.type === 'textarea') v = input.value.replace(/\r\n/g, '\n').trim();
            else v = input.value.trim();
            setPath(out, field.name, v);
        });
        images.forEach(({ field, api }) => {
            const v = api.getValue();
            setPath(out, field.name, v.url);
            setPath(out, field.pathName, v.path);
            if (field.alt) setPath(out, field.alt, api.getAlt());
        });
        return out;
    }

    let snapshot = JSON.stringify(collect());
    const isDirty = () => images.some(i => i.api.hasPending()) || JSON.stringify(collect()) !== snapshot;

    form.addEventListener('nc:change', () => form.classList.toggle('is-dirty', isDirty()));

    function setDisabled(disabled) {
        form.setAttribute('aria-busy', disabled ? 'true' : 'false');
        form.querySelectorAll('button').forEach(b => { b.disabled = disabled; });
        controls.forEach(({ input }) => { input.disabled = disabled; });
        images.forEach(({ api }) => api.setDisabled(disabled));
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        errorBox.hidden = true;
        for (const { field, api } of images) {
            if (field.required && !api.hasImage()) {
                toast(`Falta la imagen: ${field.label}.`, 'error');
                api.focus();
                return;
            }
        }
        if (!form.reportValidity()) return;

        const previous = images.map(({ api }) => api.getValue());
        const uploaded = [];
        const originalText = submitBtn.textContent;
        setDisabled(true);
        submitBtn.textContent = 'Guardando…';
        try {
            if (validate) {
                const problem = await validate(collect());
                if (problem) throw new Error(problem);
            }
            for (const { api } of images) {
                uploaded.push(await api.commit());
            }
            await onSubmit(collect());
            await Promise.all(images.map(({ api }, i) => api.finalize(previous[i])));
            snapshot = JSON.stringify(collect());
            form.classList.remove('is-dirty');
            if (successMessage) toast(successMessage, 'success');
        } catch (error) {
            await Promise.all(images.map(({ api }, i) => api.rollback(uploaded[i])));
            const message = errorMessage(error);
            errorBox.textContent = `No se pudo guardar: ${message}`;
            errorBox.hidden = false;
            toast(`Error al guardar: ${message}`, 'error');
        } finally {
            setDisabled(false);
            submitBtn.textContent = originalText;
        }
    });

    return registerForm({ element: form, isDirty, collect, setDisabled });
}
