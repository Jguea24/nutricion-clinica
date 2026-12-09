// Componente de imagen: selector + arrastrar y soltar, vista previa,
// conversión a WebP en el navegador y subida a Cloud Storage.
// La imagen se sube al guardar el formulario (commit), no al elegirla.
import { el, toast } from './dom.js';
import { NC, uploadImage, deleteImage } from './data.js';

const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // límite de las reglas de Storage
const MAX_WIDTH = 1600;
const QUALITY = 0.82;
let counter = 0;

// Fotos que ya forman parte del sitio. Se usan cuando la subida a Storage está desactivada (plan Spark).
const SITE_IMAGES = [
    { url: 'assets/images/sobre-mi.webp', label: 'Lisseth (Sobre mí)' },
    { url: 'assets/images/portada-1.webp', label: 'Lisseth en consultorio' },
    { url: 'assets/images/portada-2.webp', label: 'Portada 2' },
    { url: 'assets/images/portada-3.webp', label: 'Portada 3' },
    { url: 'assets/images/blog-alimentacion-equilibrada.webp', label: 'Plato equilibrado' },
    { url: 'assets/images/blog-hipertension.webp', label: 'Pescado con vegetales' },
    { url: 'assets/images/blog-habitos-saludables.webp', label: 'Desayuno saludable' }
];

const uuid = () => {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

// URL para la vista previa dentro de admin/: las rutas relativas del sitio necesitan "../".
export function previewSrc(url) {
    const safe = NC.imageUrl(url);
    if (!safe || /^(https:\/\/|data:)/i.test(safe) || safe.startsWith('../') || safe.startsWith('/')) return safe;
    return `../${safe.replace(/^\.\//, '')}`;
}

async function decode(file) {
    if (typeof createImageBitmap === 'function') {
        try {
            return await createImageBitmap(file);
        } catch (_) { /* se intenta con <img> */ }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        await img.decode();
        return img;
    } finally {
        URL.revokeObjectURL(url);
    }
}

const extensionFor = type => ({
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif'
})[type] || 'img';

// Devuelve { blob, ext, type }. Si el navegador no sabe codificar WebP, usa el archivo original.
async function toWebp(file, maxWidth = MAX_WIDTH, quality = QUALITY, keepAlpha = false) {
    let source;
    try {
        source = await decode(file);
    } catch (_) {
        throw new Error('No se pudo leer la imagen. Usa un archivo JPG, PNG o WebP.');
    }
    const width = source.width || source.naturalWidth;
    const height = source.height || source.naturalHeight;
    if (!width || !height) throw new Error('La imagen no tiene dimensiones válidas.');
    const scale = Math.min(1, maxWidth / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (typeof source.close === 'function') source.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.type === 'image/webp') return { blob, ext: 'webp', type: 'image/webp' };
    if (keepAlpha) {
        // Logos: JPEG pierde el fondo transparente, así que se usa PNG.
        const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (png && png.type === 'image/png') return { blob: png, ext: 'png', type: 'image/png' };
    }
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (jpeg && jpeg.type === 'image/jpeg' && jpeg.size < file.size) return { blob: jpeg, ext: 'jpg', type: 'image/jpeg' };
    return { blob: file, ext: extensionFor(file.type), type: file.type || 'image/jpeg' };
}

// Plan gratis (sin Storage): la foto se comprime y se guarda como data URL dentro del documento de Firestore.
// Firestore admite documentos de hasta 1 MiB, así que se busca un tamaño pequeño (≈ 250 KB).
const EMBED_TARGET_BYTES = 260 * 1024;
const EMBED_MAX_BYTES = 560 * 1024;
const EMBED_STEPS = [[1280, 0.8], [1280, 0.7], [1024, 0.72], [900, 0.66], [800, 0.6]];
// Logos: se muestran pequeños (48–94 px), así que basta con 512 px y se conserva la transparencia.
const LOGO = { target: 80 * 1024, max: 300 * 1024, steps: [[512, 0.9], [384, 0.88], [256, 0.85], [192, 0.8]], uploadWidth: 512 };

const blobToDataUrl = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen optimizada.'));
    reader.readAsDataURL(blob);
});

async function toEmbeddedDataUrl(file, isLogo = false) {
    const steps = isLogo ? LOGO.steps : EMBED_STEPS;
    const target = isLogo ? LOGO.target : EMBED_TARGET_BYTES;
    const max = isLogo ? LOGO.max : EMBED_MAX_BYTES;
    let best = null;
    for (const [width, quality] of steps) {
        const result = await toWebp(file, width, quality, isLogo);
        if (!best || result.blob.size < best.blob.size) best = result;
        if (result.blob.size <= target) break;
    }
    if (!best || best.blob.size > max || !/^image\/(webp|jpeg|png)$/.test(best.type)) {
        throw new Error('No se pudo reducir la imagen lo suficiente. Prueba con otra foto o recórtala antes de subirla.');
    }
    return { dataUrl: await blobToDataUrl(best.blob), size: best.blob.size };
}

const formatKb = bytes => `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * createImageField({ label, folder, url, path, alt, withAlt, variant, required, help, onChange })
 * El valor es { url, path }: url = imageUrl (descarga o assets/...), path = imagePath en Storage.
 * variant: 'photo' (por defecto) o 'logo' (pequeño, conserva transparencia, sin «Fotos del sitio»).
 * withAlt: false oculta el texto alternativo (imágenes decorativas como el logo).
 */
export function createImageField(options) {
    const { label, folder, required = false, help, onChange = () => {} } = options;
    const isLogo = options.variant === 'logo';
    const withAlt = options.withAlt !== false;
    const id = `img-${++counter}`;
    let value = { url: options.url || '', path: options.path || '' };
    let pending = null; // File elegido aún no subido
    let previewUrl = '';
    let beforeCommit = null;

    const preview = el('img', { class: 'image-preview-img', alt: '', hidden: true });
    const empty = el('span', { class: 'image-preview-empty', text: 'Sin imagen' });
    const previewBox = el('div', { class: 'image-preview' }, preview, empty);
    const status = el('p', { class: 'image-status', id: `${id}-status`, 'aria-live': 'polite' });
    const fileInput = el('input', {
        type: 'file', id: `${id}-file`, accept: 'image/*', class: 'visually-hidden',
        tabIndex: -1, 'aria-hidden': 'true'
    });
    const pick = el('button', {
        type: 'button', class: 'btn btn-secondary btn-sm', text: 'Elegir imagen',
        'aria-describedby': `${id}-status`, onclick: () => fileInput.click()
    });
    const removeBtn = el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Quitar imagen' });
    const drop = el('div', { class: 'dropzone' },
        el('p', { class: 'dropzone-text', text: 'Arrastra una imagen aquí o' }),
        el('div', { class: 'dropzone-actions' }, pick),
        el('p', { class: 'field-help', text: isLogo
            ? 'PNG con fondo transparente (recomendado), WebP o JPG. Mejor si es cuadrado. Se optimiza al guardar.'
            : NC.storageEnabled ? 'JPG, PNG o WebP hasta 15 MB. Se convierte a WebP (máx. 1600 px de ancho).' : 'JPG, PNG o WebP hasta 15 MB. Se optimiza automáticamente al guardar.' })
    );

    const altInput = el('input', {
        type: 'text', id: `${id}-alt`, class: 'input', value: options.alt || '',
        maxLength: 300, autocomplete: 'off'
    });
    const altField = !withAlt ? null : el('div', { class: 'field' },
        el('label', { htmlFor: `${id}-alt`, class: 'field-label' }, 'Texto alternativo (descripción de la imagen)', el('span', { class: 'req-mark', text: ' *' })),
        altInput,
        el('p', { class: 'field-help', text: 'Obligatorio si hay imagen. Describe lo que se ve, para lectores de pantalla.' })
    );

    // Pestañas: Subir desde la PC | Pegar enlace | Fotos del sitio.
    const uploadsEnabled = NC.storageEnabled;
    const libraryButtons = (isLogo ? [] : SITE_IMAGES).map(image => el('button', {
        type: 'button', class: 'library-item', 'aria-pressed': 'false', title: image.label,
        onclick: () => chooseUrl(image.url, `Foto elegida: ${image.label}. Guarda para confirmar.`)
    }, el('img', { src: previewSrc(image.url), alt: '', loading: 'lazy' }), el('span', { text: image.label })));
    const urlInput = el('input', {
        type: 'url', id: `${id}-url`, class: 'input', placeholder: 'https://…', inputMode: 'url', autocomplete: 'off'
    });
    const useUrl = el('button', {
        type: 'button', class: 'btn btn-secondary btn-sm', text: 'Usar enlace',
        onclick: () => {
            const url = urlInput.value.trim();
            if (!/^https:\/\/[^\s]+$/i.test(url)) {
                setStatus('El enlace debe empezar por https://', true);
                urlInput.focus();
                return;
            }
            chooseUrl(url, 'Enlace de imagen aplicado. Guarda para confirmar.');
        }
    });
    urlInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            useUrl.click();
        }
    });

    const panels = {
        upload: el('div', { class: 'tab-panel', role: 'tabpanel', id: `${id}-panel-upload`, 'aria-labelledby': `${id}-tab-upload` },
            drop,
            uploadsEnabled ? null : el('p', { class: 'field-help', text: isLogo
                ? 'Plan gratis: el logo se reduce a 512 px y se guarda junto con el contenido en Firestore.'
                : 'Plan gratis: la foto se comprime (≈ 250 KB) y se guarda junto con el contenido en Firestore.' })
        ),
        link: el('div', { class: 'tab-panel', role: 'tabpanel', id: `${id}-panel-link`, 'aria-labelledby': `${id}-tab-link`, hidden: true },
            el('div', { class: 'field' },
                el('label', { htmlFor: `${id}-url`, class: 'field-label', text: 'Enlace (https) de una imagen publicada en internet' }),
                el('div', { class: 'library-url' }, urlInput, useUrl),
                el('p', { class: 'field-help', text: 'Usa el enlace directo a la imagen (suele terminar en .jpg, .png o .webp). Si ese sitio la borra, dejará de verse.' })
            )
        ),
        library: el('div', { class: 'tab-panel', role: 'tabpanel', id: `${id}-panel-library`, 'aria-labelledby': `${id}-tab-library`, hidden: true },
            el('div', { class: 'library-grid' }, ...libraryButtons)
        )
    };
    const tabDefs = [['upload', 'Subir desde la PC'], ['link', 'Pegar enlace'], ['library', 'Fotos del sitio']]
        .filter(([key]) => !(isLogo && key === 'library'));
    const tabs = tabDefs.map(([key, text], index) => el('button', {
        type: 'button', role: 'tab', id: `${id}-tab-${key}`, class: 'tab', text,
        'aria-controls': `${id}-panel-${key}`, 'aria-selected': index === 0 ? 'true' : 'false', tabIndex: index === 0 ? 0 : -1,
        onclick: () => selectTab(key)
    }));
    const tabList = el('div', { class: 'tabs', role: 'tablist', 'aria-label': `Origen de la imagen: ${label}` }, ...tabs);
    tabList.addEventListener('keydown', event => {
        const index = tabs.indexOf(document.activeElement);
        if (index === -1) return;
        let next = null;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        selectTab(tabDefs[next][0]);
        tabs[next].focus();
    });
    function selectTab(key) {
        tabDefs.forEach(([k], i) => {
            const active = k === key;
            tabs[i].setAttribute('aria-selected', String(active));
            tabs[i].tabIndex = active ? 0 : -1;
            panels[k].hidden = !active;
        });
    }

    const element = el('fieldset', { class: isLogo ? 'image-field image-field-logo' : 'image-field' },
        el('legend', { class: 'field-label' }, label, required ? el('span', { class: 'req-mark', text: ' *' }) : null),
        help ? el('p', { class: 'field-help', text: help }) : null,
        el('div', { class: 'image-field-body' }, previewBox,
            el('div', { class: 'image-source' }, tabList, panels.upload, panels.link, panels.library,
                required ? null : el('div', { class: 'dropzone-actions image-remove' }, removeBtn))
        ),
        fileInput, status, altField
    );

    const hasImage = () => Boolean(pending || value.url);

    function render() {
        const src = previewUrl || previewSrc(value.url);
        if (src) {
            preview.src = src;
            preview.hidden = false;
            empty.hidden = true;
        } else {
            preview.removeAttribute('src');
            preview.hidden = true;
            empty.hidden = false;
        }
        removeBtn.disabled = !hasImage();
        altInput.required = withAlt && hasImage();
        libraryButtons.forEach((button, index) => {
            const selected = SITE_IMAGES[index].url === value.url;
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
        if (/^https:\/\//i.test(value.url) && !value.path && !urlInput.value) urlInput.value = value.url;
    }

    function chooseUrl(url, message) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = '';
        pending = null;
        value = { url, path: '' };
        setStatus(message);
        render();
        onChange();
    }

    function setStatus(text, isError = false) {
        status.textContent = text;
        status.classList.toggle('is-error', isError);
    }

    function acceptFile(file) {
        if (!file) return;
        if (!/^image\//.test(file.type) || file.type === 'image/svg+xml') {
            setStatus('El archivo no es una imagen compatible (JPG, PNG o WebP).', true);
            toast('El archivo seleccionado no es una imagen compatible.', 'error');
            return;
        }
        if (file.size > MAX_ORIGINAL_BYTES) {
            setStatus('La imagen pesa más de 15 MB. Reduce su tamaño e inténtalo de nuevo.', true);
            toast('La imagen pesa más de 15 MB. Elige una más liviana.', 'error');
            return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        pending = file;
        previewUrl = URL.createObjectURL(file);
        setStatus(`Imagen lista: ${file.name}. Se ${uploadsEnabled ? 'subirá' : 'guardará'} al pulsar «Guardar».`);
        render();
        onChange();
    }

    fileInput.addEventListener('change', () => {
        acceptFile(fileInput.files && fileInput.files[0]);
        fileInput.value = '';
    });
    ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, event => {
        event.preventDefault();
        if (!pick.disabled) drop.classList.add('is-dragging');
    }));
    ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, () => drop.classList.remove('is-dragging')));
    drop.addEventListener('drop', event => {
        event.preventDefault();
        if (pick.disabled) return;
        acceptFile(event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]);
    });
    removeBtn.addEventListener('click', () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = '';
        pending = null;
        value = { url: '', path: '' };
        setStatus('Imagen quitada. Guarda para aplicar el cambio.');
        render();
        onChange();
        pick.focus();
    });
    altInput.addEventListener('input', onChange);

    render();

    return {
        element,
        altInput,
        focus: () => (uploadsEnabled ? pick : (libraryButtons[0] || urlInput)).focus(),
        getValue: () => Object.assign({}, value),
        getAlt: () => (withAlt ? altInput.value.trim() : ''),
        hasPending: () => Boolean(pending),
        hasImage,
        setDisabled(disabled) {
            fileInput.disabled = disabled;
            pick.disabled = disabled;
            libraryButtons.forEach(button => { button.disabled = disabled; });
            urlInput.disabled = disabled;
            useUrl.disabled = disabled;
            removeBtn.disabled = disabled || !hasImage();
        },
        // Sube la imagen pendiente. Devuelve la ruta nueva en Storage (o null si no había nada que subir).
        async commit() {
            if (!pending) return null;
            if (!uploadsEnabled) {
                setStatus('Optimizando imagen…');
                try {
                    const { dataUrl, size } = await toEmbeddedDataUrl(pending, isLogo);
                    beforeCommit = value;
                    value = { url: dataUrl, path: '' };
                    setStatus(`Imagen optimizada (${formatKb(size)}).`);
                    return null; // nada que deshacer en Storage
                } catch (error) {
                    setStatus(error.message, true);
                    throw error;
                }
            }
            setStatus('Optimizando imagen…');
            const { blob, ext, type } = isLogo ? await toWebp(pending, LOGO.uploadWidth, 0.9, true) : await toWebp(pending);
            if (blob.size > MAX_UPLOAD_BYTES) {
                const error = new Error('La imagen optimizada sigue pesando más de 5 MB. Usa una imagen más pequeña.');
                setStatus(error.message, true);
                throw error;
            }
            const path = `media/${folder}/${uuid()}.${ext}`;
            setStatus('Subiendo imagen…');
            try {
                const url = await uploadImage(path, blob, type);
                beforeCommit = value;
                value = { url, path };
                setStatus('');
                return path;
            } catch (error) {
                setStatus('Error al subir la imagen.', true);
                throw error;
            }
        },
        // Si falló el guardado en Firestore, se borra lo recién subido y se conserva la imagen pendiente.
        async rollback(path) {
            if (path) await deleteImage(path);
            if (beforeCommit) value = beforeCommit;
            beforeCommit = null;
        },
        // Tras guardar con éxito: limpia el estado pendiente y borra la imagen anterior de Storage.
        async finalize(previous) {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            previewUrl = '';
            pending = null;
            beforeCommit = null;
            setStatus('');
            render();
            if (previous && previous.path && previous.path !== value.path) await deleteImage(previous.path);
        }
    };
}
