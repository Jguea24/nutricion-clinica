// Editor genérico de colecciones (heroSlides, services, methodologySteps, blogPosts):
// listar, crear, editar, borrar, reordenar y activar/desactivar.
import { el, loader, toast, confirmDialog, confirmDiscard, errorMessage, toMillis } from './dom.js';
import { buildForm } from './form.js';
import { previewSrc } from './image-field.js';
import * as data from './data.js';

const byPosition = (a, b) => (a.position ?? 0) - (b.position ?? 0) || (toMillis(a.createdAt) ?? 0) - (toMillis(b.createdAt) ?? 0);
// Blog: sin fecha primero (borradores), luego publishedAt desc, luego createdAt desc.
const byPublished = (a, b) => {
    const pa = toMillis(a.publishedAt);
    const pb = toMillis(b.publishedAt);
    if (pa == null && pb != null) return -1;
    if (pb == null && pa != null) return 1;
    return (pb ?? 0) - (pa ?? 0) || (toMillis(b.createdAt) ?? 0) - (toMillis(a.createdAt) ?? 0);
};

/**
 * createListEditor({ collection, title, singular, description, notes, fields, order: 'position' | 'published',
 *   itemTitle, itemMeta, thumbnail: 'imageUrl', toggle, defaults, beforeSave(values, item, isToggle), uniqueSlug })
 */
export function createListEditor(config) {
    const {
        collection, title, singular, feminine = false, description, notes = [], fields,
        order = 'position', itemTitle, itemMeta, thumbnail, toggle, defaults = {}, beforeSave, uniqueSlug
    } = config;
    const usesPosition = order === 'position';
    const newLabel = `${feminine ? 'Nueva' : 'Nuevo'} ${singular}`;
    const state = { items: [], busy: false };

    const body = el('div', { class: 'list-editor-body' });
    const headingId = `list-${collection}`;
    const addBtn = el('button', { type: 'button', class: 'btn btn-primary', text: newLabel, onclick: () => openForm(null) });
    const element = el('section', { class: 'card list-editor', 'aria-labelledby': headingId },
        el('header', { class: 'card-header' },
            el('div', null,
                el('h2', { class: 'card-title', id: headingId, text: title }),
                description ? el('p', { class: 'card-subtitle', text: description }) : null
            ),
            addBtn
        ),
        notes.map(text => el('p', { class: 'note', text })),
        body
    );

    async function load(focusSelector) {
        addBtn.hidden = false;
        addBtn.disabled = false;
        state.busy = false;
        body.replaceChildren(loader(`Cargando ${title.toLowerCase()}…`));
        try {
            const items = await data.listCollection(collection);
            state.items = items.sort(usesPosition ? byPosition : byPublished);
        } catch (error) {
            body.replaceChildren(
                el('p', { class: 'form-error', role: 'alert', text: `No se pudo cargar: ${errorMessage(error)}` }),
                el('button', { type: 'button', class: 'btn btn-secondary', text: 'Reintentar', onclick: () => load() })
            );
            return;
        }
        renderList();
        if (focusSelector) {
            const target = body.querySelector(focusSelector);
            if (target && !target.disabled) target.focus();
            else if (target) {
                const fallback = target.closest('.item').querySelector('button:not(:disabled)');
                if (fallback) fallback.focus();
            }
        }
    }

    function renderList() {
        if (!state.items.length) {
            body.replaceChildren(el('div', { class: 'empty' },
                el('p', { text: `Todavía no hay elementos. Usa «${newLabel}» o «Cargar contenido inicial» en la sección Inicio.` })
            ));
            return;
        }
        const list = el('ol', { class: 'item-list' });
        state.items.forEach((item, index) => list.append(renderItem(item, index)));
        body.replaceChildren(list);
    }

    function renderItem(item, index) {
        const name = itemTitle(item) || '(sin título)';
        const meta = itemMeta ? itemMeta(item, index) : '';
        const thumbSrc = thumbnail ? previewSrc(item[thumbnail]) : '';
        const thumb = thumbnail
            ? el('div', { class: 'item-thumb' }, thumbSrc ? el('img', { src: thumbSrc, alt: '', loading: 'lazy' }) : el('span', { text: 'Sin imagen' }))
            : el('div', { class: 'item-index', 'aria-hidden': 'true', text: String(index + 1) });

        const actions = el('div', { class: 'item-actions' });
        if (usesPosition) {
            actions.append(
                el('button', {
                    type: 'button', class: 'btn btn-icon', 'aria-label': `Subir «${name}»`, title: 'Subir',
                    dataset: { action: 'up', id: item.id }, disabled: index === 0, text: '↑',
                    onclick: () => move(index, -1, 'up')
                }),
                el('button', {
                    type: 'button', class: 'btn btn-icon', 'aria-label': `Bajar «${name}»`, title: 'Bajar',
                    dataset: { action: 'down', id: item.id }, disabled: index === state.items.length - 1, text: '↓',
                    onclick: () => move(index, 1, 'down')
                })
            );
        }
        if (toggle) {
            const on = Boolean(item[toggle.field]);
            actions.append(el('button', {
                type: 'button', class: 'btn btn-secondary btn-sm',
                dataset: { action: 'toggle', id: item.id },
                'aria-label': `${on ? toggle.offAction : toggle.onAction} «${name}»`,
                text: on ? toggle.offAction : toggle.onAction,
                onclick: () => toggleItem(item)
            }));
        }
        actions.append(
            el('button', { type: 'button', class: 'btn btn-secondary btn-sm', 'aria-label': `Editar «${name}»`, text: 'Editar', onclick: () => openForm(item) }),
            el('button', { type: 'button', class: 'btn btn-danger-ghost btn-sm', 'aria-label': `Eliminar «${name}»`, text: 'Eliminar', onclick: () => removeItem(item, name) })
        );

        const badges = el('div', { class: 'item-badges' });
        if (toggle) {
            const on = Boolean(item[toggle.field]);
            badges.append(el('span', { class: `badge ${on ? 'badge-on' : 'badge-off'}`, text: on ? toggle.on : toggle.off }));
        }

        return el('li', { class: 'item', dataset: { id: item.id } },
            thumb,
            el('div', { class: 'item-main' },
                el('p', { class: 'item-title', text: name }),
                meta ? el('p', { class: 'item-meta', text: meta }) : null,
                badges
            ),
            actions
        );
    }

    function setListBusy() {
        state.busy = true;
        body.setAttribute('aria-busy', 'true');
        body.querySelectorAll('button').forEach(b => { b.disabled = true; });
        addBtn.disabled = true;
    }

    async function move(index, delta, direction) {
        if (state.busy) return;
        const target = index + delta;
        if (target < 0 || target >= state.items.length) return;
        const items = state.items.slice();
        const moved = items[index];
        [items[index], items[target]] = [items[target], items[index]];
        const updates = items
            .map((item, i) => ({ id: item.id, position: i + 1, old: item.position }))
            .filter(u => u.old !== u.position);
        setListBusy();
        try {
            await data.updatePositions(collection, updates);
            toast('Orden actualizado.', 'success');
        } catch (error) {
            toast(`No se pudo cambiar el orden: ${errorMessage(error)}`, 'error');
        }
        body.removeAttribute('aria-busy');
        await load(`[data-action="${direction}"][data-id="${moved.id}"]`);
    }

    async function toggleItem(item) {
        if (state.busy) return;
        const next = !item[toggle.field];
        const patch = { [toggle.field]: next };
        if (beforeSave) Object.assign(patch, beforeSave(Object.assign({}, item, patch), item, true));
        setListBusy();
        try {
            await data.updateItem(collection, item.id, patch);
            toast(next ? toggle.onToast : toggle.offToast, 'success');
        } catch (error) {
            toast(`No se pudo actualizar: ${errorMessage(error)}`, 'error');
        }
        body.removeAttribute('aria-busy');
        await load(`[data-action="toggle"][data-id="${item.id}"]`);
    }

    async function removeItem(item, name) {
        const ok = await confirmDialog(`¿Eliminar «${name}»? Esta acción no se puede deshacer.`, {
            title: `Eliminar ${singular}`, confirmText: 'Eliminar', danger: true
        });
        if (!ok) return;
        setListBusy();
        try {
            await data.deleteItem(collection, item.id);
            if (item.imagePath) await data.deleteImage(item.imagePath);
            toast('Elemento eliminado.', 'success');
        } catch (error) {
            toast(`No se pudo eliminar: ${errorMessage(error)}`, 'error');
        }
        body.removeAttribute('aria-busy');
        await load();
        addBtn.focus();
    }

    async function backToList() {
        if (!(await confirmDiscard())) return;
        await load();
        addBtn.focus();
    }

    function openForm(item) {
        const isNew = !item;
        addBtn.hidden = true;
        const values = isNew ? Object.assign({}, defaults) : item;
        const heading = el('h3', { class: 'form-title', tabIndex: -1, text: isNew ? newLabel : `Editar: ${itemTitle(item) || singular}` });
        const form = buildForm({
            fields,
            values,
            submitLabel: isNew ? `Crear ${singular}` : 'Guardar cambios',
            successMessage: isNew ? 'Elemento creado.' : 'Cambios guardados.',
            onCancel: backToList,
            cancelLabel: 'Volver a la lista',
            validate: uniqueSlug ? async values => {
                if (await data.slugTaken(collection, values.slug, item && item.id)) {
                    return `Ya existe otro elemento con el slug «${values.slug}». Elige uno distinto.`;
                }
                return null;
            } : null,
            onSubmit: async formValues => {
                const payload = Object.assign({}, formValues, beforeSave ? beforeSave(formValues, item, false) : {});
                if (isNew) {
                    if (usesPosition) {
                        payload.position = state.items.reduce((max, it) => Math.max(max, it.position || 0), 0) + 1;
                    }
                    const id = await data.createItem(collection, payload);
                    const created = Object.assign({ id }, payload);
                    if (created.publishedAt && typeof created.publishedAt.toMillis !== 'function') created.publishedAt = new Date();
                    state.items.push(created);
                    // Tras crear, el formulario pasa a editar el registro nuevo.
                    setTimeout(() => openForm(created), 0);
                } else {
                    await data.updateItem(collection, item.id, payload);
                    Object.assign(item, payload);
                    if (payload.publishedAt && typeof payload.publishedAt.toMillis !== 'function') item.publishedAt = new Date();
                    heading.textContent = `Editar: ${itemTitle(item) || singular}`;
                }
            }
        });
        body.replaceChildren(el('div', { class: 'item-form' }, heading, form.element));
        heading.focus();
    }

    load();
    return { element, load };
}
