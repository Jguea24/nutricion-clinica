// Definición de las secciones del panel y sus editores (nombres según firebase/CONTRATO.md).
import { el, formatDate, toast, confirmDialog, withBusy, errorMessage } from './dom.js';
import { createListEditor } from './list-editor.js';
import { createSettingsEditor } from './settings-editor.js';
import * as data from './data.js';
import { createAdminsSection, createAccountSection } from './users-section.js';
import { createFlyerUpdateCard } from './flyer-update.js';

const HEADING_FIELDS = [
    { name: 'eyebrow', label: 'Antetítulo', help: 'Texto pequeño sobre el título.', maxLength: 80 },
    { name: 'title', label: 'Título', required: true, maxLength: 140 },
    { name: 'subtitle', label: 'Subtítulo', type: 'textarea', rows: 3, maxLength: 400 }
];
const HEADING_DEFAULTS = { eyebrow: '', title: '', subtitle: '' };

const toggleActive = {
    field: 'isActive', on: 'Visible', off: 'Oculto',
    onAction: 'Mostrar', offAction: 'Ocultar',
    onToast: 'Ahora se muestra en el sitio.', offToast: 'Oculto en el sitio.'
};

const ORIGINAL_SERVICE_SLUGS = ['diabetes', 'hipertension', 'sobrepeso', 'hipotiroidismo', 'digestiva'];

const COLLECTION_LABELS = {
    heroSlides: 'Diapositivas de portada',
    services: 'Servicios',
    methodologySteps: 'Pasos de metodología',
    blogPosts: 'Artículos del blog',
    testimonials: 'Reseñas',
    faqs: 'Preguntas frecuentes'
};

// ---------------- Inicio: resumen + contenido inicial ----------------
function createDashboard(goTo) {
    const counts = el('ul', { class: 'stats' });
    const result = el('div', { class: 'seed-result', 'aria-live': 'polite' });
    const seedBtn = el('button', { type: 'button', class: 'btn btn-primary', text: 'Cargar contenido inicial' });

    async function loadCounts() {
        counts.replaceChildren();
        await Promise.all(Object.entries(COLLECTION_LABELS).map(async ([name, label]) => {
            const value = el('span', { class: 'stat-value', text: '…' });
            counts.append(el('li', { class: 'stat' }, value, el('span', { class: 'stat-label', text: label })));
            try {
                value.textContent = String(await data.countCollection(name));
            } catch (_) {
                value.textContent = '—';
            }
        }));
    }

    seedBtn.addEventListener('click', async () => {
        const ok = await confirmDialog(
            'Se copiará el contenido original del sitio (textos e imágenes de index.html) en la base de datos. Solo se rellenan los bloques y listas que están vacíos; nunca se sobrescribe nada.',
            { title: 'Cargar contenido inicial', confirmText: 'Cargar contenido' }
        );
        if (!ok) return;
        await withBusy(seedBtn, 'Cargando…', async () => {
            try {
                const module = await import('./seed-data.js');
                const report = await data.seedContent(module.seedData);
                const lines = [];
                report.settings.forEach(key => lines.push(`Bloque de configuración creado: ${key}`));
                report.collections.forEach(c => lines.push(`${COLLECTION_LABELS[c.name] || c.name}: ${c.count} creados`));
                report.skipped.forEach(name => lines.push(`Omitido (ya tenía contenido): ${name}`));
                const created = report.settings.length + report.collections.length;
                result.replaceChildren(
                    el('p', { class: 'note', text: created ? 'Contenido inicial cargado.' : 'No había nada que cargar: todo ya tenía contenido.' }),
                    el('ul', { class: 'seed-list' }, lines.map(line => el('li', { text: line })))
                );
                toast(created ? 'Contenido inicial cargado.' : 'Todo ya tenía contenido; no se cambió nada.', created ? 'success' : 'info');
                loadCounts();
            } catch (error) {
                toast(`No se pudo cargar el contenido inicial: ${errorMessage(error)}`, 'error');
            }
        });
    });

    loadCounts();

    const shortcuts = el('div', { class: 'shortcuts' },
        SECTIONS.filter(s => s.id !== 'inicio').map(s => el('a', {
            class: 'btn btn-secondary btn-sm', href: `#${s.id}`, text: s.label,
            onclick: event => { event.preventDefault(); goTo(s.id); }
        }))
    );

    return [
        createFlyerUpdateCard(),
        {
            element: el('section', { class: 'card', 'aria-labelledby': 'dash-summary' },
                el('header', { class: 'card-header' }, el('h2', { class: 'card-title', id: 'dash-summary', text: 'Resumen' })),
                counts,
                shortcuts
            )
        },
        {
            element: el('section', { class: 'card', 'aria-labelledby': 'dash-seed' },
                el('header', { class: 'card-header' },
                    el('div', null,
                        el('h2', { class: 'card-title', id: 'dash-seed', text: 'Contenido inicial' }),
                        el('p', { class: 'card-subtitle', text: 'Útil la primera vez: copia el contenido actual del sitio a la base de datos para poder editarlo desde aquí.' })
                    )
                ),
                el('div', { class: 'form-actions form-actions-start' }, seedBtn),
                result
            )
        }
    ];
}

export const SECTIONS = [
    {
        id: 'inicio', label: 'Inicio', title: 'Inicio',
        intro: 'Resumen del contenido del sitio.',
        build: goTo => createDashboard(goTo)
    },
    {
        id: 'portada', label: 'Portada', title: 'Portada',
        intro: 'Diapositivas del carrusel principal de la página de inicio.',
        build: () => [createListEditor({
            collection: 'heroSlides', title: 'Diapositivas', singular: 'diapositiva', feminine: true,
            thumbnail: 'imageUrl', toggle: toggleActive,
            itemTitle: s => [s.title, s.titleHighlight].filter(Boolean).join(' '),
            itemMeta: s => s.eyebrow || '',
            defaults: { isActive: true },
            fields: [
                { name: 'eyebrow', label: 'Antetítulo', maxLength: 80, help: 'Texto pequeño sobre el título.' },
                { name: 'title', label: 'Título', required: true, maxLength: 120, help: 'Parte normal del título.' },
                { name: 'titleHighlight', label: 'Título resaltado (verde)', maxLength: 80, help: 'Se muestra en verde a continuación del título, separado por un espacio. Ej.: «Nutrición que» + «transforma».' },
                { name: 'description', label: 'Descripción', type: 'textarea', rows: 3, maxLength: 400 },
                { name: 'imageUrl', pathName: 'imagePath', alt: 'imageAlt', type: 'image', label: 'Imagen de fondo', folder: 'hero', required: true },
                { name: 'isActive', label: 'Mostrar en el sitio', type: 'checkbox', default: true }
            ]
        })]
    },
    {
        id: 'servicios', label: 'Servicios', title: 'Servicios',
        intro: 'Encabezado de la sección y tarjetas de servicios.',
        build: () => [
            createSettingsEditor({ key: 'servicesHeading', title: 'Encabezado de Servicios', fields: HEADING_FIELDS, defaults: HEADING_DEFAULTS }),
            createListEditor({
                collection: 'services', title: 'Tarjetas de servicios', singular: 'servicio',
                thumbnail: 'imageUrl', toggle: toggleActive, uniqueSlug: true,
                notes: [`Los servicios con slug ${ORIGINAL_SERVICE_SLUGS.join(', ')} conservan su ilustración original cuando no tienen imagen. Los demás necesitan una imagen para verse completos.`],
                itemTitle: s => s.title,
                itemMeta: s => `Slug: ${s.slug || '—'}${!s.imageUrl && ORIGINAL_SERVICE_SLUGS.includes(s.slug) ? ' · ilustración original' : ''}`,
                defaults: { isActive: true },
                fields: [
                    { name: 'title', label: 'Título', required: true, maxLength: 120 },
                    { name: 'slug', label: 'Slug (identificador)', type: 'slug', source: 'title', required: true, maxLength: 80, help: 'Minúsculas, números y guiones. Se genera desde el título; puedes editarlo.' },
                    { name: 'description', label: 'Descripción', type: 'textarea', rows: 3, maxLength: 500 },
                    { name: 'imageUrl', pathName: 'imagePath', alt: 'imageAlt', type: 'image', label: 'Imagen (opcional)', folder: 'services', help: 'Si se deja vacía y el slug es uno de los originales, se usa la ilustración original.' },
                    { name: 'isActive', label: 'Mostrar en el sitio', type: 'checkbox', default: true }
                ]
            })
        ]
    },
    {
        id: 'sobre-mi', label: 'Sobre mí', title: 'Sobre mí',
        intro: 'Presentación de la nutricionista.',
        build: () => [createSettingsEditor({
            key: 'about', title: 'Sección «Sobre mí»',
            notes: ['Los tres destacados tienen iconos fijos según su posición.'],
            defaults: {
                eyebrow: '', title: '', intro: '', imageUrl: '', imagePath: '', imageAlt: '', caption: '',
                highlights: [{ title: '', text: '' }, { title: '', text: '' }, { title: '', text: '' }]
            },
            normalize: value => Object.assign(value, { highlights: (value.highlights || []).slice(0, 3) }),
            fields: [
                { name: 'eyebrow', label: 'Antetítulo', maxLength: 80 },
                { name: 'title', label: 'Título', required: true, maxLength: 140 },
                { name: 'intro', label: 'Introducción', type: 'textarea', rows: 5, maxLength: 1200 },
                { name: 'imageUrl', pathName: 'imagePath', alt: 'imageAlt', type: 'image', label: 'Foto', folder: 'about' },
                { name: 'caption', label: 'Pie de foto', maxLength: 140, wide: true },
                ...[0, 1, 2].map(i => ({
                    type: 'group', label: `Destacado ${i + 1}`,
                    fields: [
                        { name: `highlights.${i}.title`, label: 'Título', required: true, maxLength: 80 },
                        { name: `highlights.${i}.text`, label: 'Texto', type: 'textarea', rows: 2, maxLength: 300 }
                    ]
                }))
            ]
        })]
    },
    {
        id: 'metodologia', label: 'Metodología', title: 'Metodología',
        intro: 'Encabezado, llamada a la acción y pasos del método.',
        build: () => [
            createSettingsEditor({
                key: 'methodologyHeading', title: 'Encabezado de Metodología',
                defaults: Object.assign({ ctaTitle: '', ctaText: '' }, HEADING_DEFAULTS),
                fields: [
                    ...HEADING_FIELDS,
                    { name: 'ctaTitle', label: 'Título de la llamada a la acción', maxLength: 140 },
                    { name: 'ctaText', label: 'Texto de la llamada a la acción', type: 'textarea', rows: 2, maxLength: 300 }
                ]
            }),
            createListEditor({
                collection: 'methodologySteps', title: 'Pasos', singular: 'paso',
                notes: ['Los iconos son fijos por posición (1, 2 y 3).'],
                itemTitle: s => s.title,
                itemMeta: (s, i) => `Paso ${i + 1}`,
                fields: [
                    { name: 'title', label: 'Título', required: true, maxLength: 120 },
                    { name: 'description', label: 'Descripción', type: 'textarea', rows: 3, maxLength: 500 }
                ]
            })
        ]
    },
    {
        id: 'blog', label: 'Blog', title: 'Blog',
        intro: 'Encabezado de la sección y artículos.',
        build: () => [
            createSettingsEditor({ key: 'blogHeading', title: 'Encabezado del Blog', fields: HEADING_FIELDS, defaults: HEADING_DEFAULTS }),
            createListEditor({
                collection: 'blogPosts', title: 'Artículos', singular: 'artículo', order: 'published',
                thumbnail: 'imageUrl', uniqueSlug: true,
                toggle: {
                    field: 'published', on: 'Publicado', off: 'Borrador',
                    onAction: 'Publicar', offAction: 'Despublicar',
                    onToast: 'Artículo publicado.', offToast: 'Artículo pasado a borrador.'
                },
                itemTitle: p => p.title,
                itemMeta: p => [p.category, p.publishedAt ? `Publicado: ${formatDate(p.publishedAt)}` : 'Sin fecha de publicación'].filter(Boolean).join(' · '),
                defaults: { published: false },
                // Al publicar por primera vez se fija publishedAt; nunca se borra al despublicar.
                beforeSave: (values, item) => {
                    if (values.published && !(item && item.publishedAt)) return { publishedAt: data.now() };
                    if (!item) return { publishedAt: null };
                    return {};
                },
                fields: [
                    { name: 'title', label: 'Título', required: true, maxLength: 160, wide: true },
                    { name: 'slug', label: 'Slug (dirección)', type: 'slug', source: 'title', required: true, maxLength: 80, help: 'Se genera desde el título; puedes editarlo. Solo minúsculas, números y guiones. Debe ser único.' },
                    { name: 'category', label: 'Categoría', maxLength: 60 },
                    { name: 'excerpt', label: 'Resumen', type: 'textarea', rows: 3, maxLength: 400 },
                    { name: 'content', label: 'Contenido', type: 'textarea', rows: 14, help: 'Texto plano. Separa los párrafos con una línea en blanco.' },
                    { name: 'imageUrl', pathName: 'imagePath', alt: 'imageAlt', type: 'image', label: 'Imagen', folder: 'blog' },
                    { name: 'published', label: 'Publicado', type: 'checkbox', help: 'Al publicar por primera vez se guarda la fecha de publicación.' }
                ]
            })
        ]
    },
    {
        id: 'resenas', label: 'Reseñas', title: 'Reseñas de pacientes',
        intro: 'Copia aquí las reseñas reales de Google Maps. Son la prueba de confianza que más convence a un paciente nuevo.',
        build: () => [
            createSettingsEditor({
                key: 'reviews', title: 'Encabezado y calificación de Google',
                notes: ['La calificación y el número de reseñas se muestran como «4,9 ★ · 27 reseñas en Google». Déjalos vacíos si aún no tienes reseñas.'],
                defaults: {
                    eyebrow: 'Opiniones de pacientes', title: 'Lo que dicen mis pacientes',
                    subtitle: 'Personas reales que confiaron el cuidado de su salud a la Lcda. Lisseth Gutiérrez.',
                    rating: '', count: '', googleUrl: 'https://share.google/bV1ccPv2X1FFZ8rr1', writeReviewUrl: 'https://share.google/bV1ccPv2X1FFZ8rr1'
                },
                fields: [
                    { name: 'eyebrow', label: 'Antetítulo', maxLength: 60 },
                    { name: 'title', label: 'Título', required: true, maxLength: 120 },
                    { name: 'subtitle', label: 'Subtítulo', type: 'textarea', rows: 2, maxLength: 240 },
                    { name: 'rating', label: 'Calificación en Google (ej. 4,9)', maxLength: 3, inputMode: 'decimal', pattern: '[1-5]([.,][0-9])?', patternHelp: 'Escribe un número del 1 al 5, por ejemplo 4,9.' },
                    { name: 'count', label: 'Número de reseñas en Google', maxLength: 5, inputMode: 'numeric', pattern: '[0-9]{1,5}', patternHelp: 'Solo números.' },
                    { name: 'googleUrl', label: 'Enlace «Ver reseñas en Google»', type: 'url', maxLength: 500, wide: true, help: 'El enlace de la ficha en Google Maps (botón Compartir).' },
                    { name: 'writeReviewUrl', label: 'Enlace «Dejar mi reseña»', type: 'url', maxLength: 500, wide: true, help: 'En tu Perfil de Empresa de Google: «Pedir reseñas» te da un enlace directo para escribir la reseña. Compártelo también por WhatsApp con tus pacientes.' }
                ]
            }),
            createListEditor({
                collection: 'testimonials', title: 'Reseñas', singular: 'reseña', feminine: true, toggle: toggleActive,
                notes: ['Copia el texto tal como lo escribió el paciente en Google, sin cambiarlo. Usa solo el nombre que aparece en Google (o nombre e inicial).'],
                itemTitle: t => t.name,
                itemMeta: t => `${'★'.repeat(Math.min(5, Math.max(1, parseInt(t.rating, 10) || 5)))}${t.date ? ' · ' + t.date : ''}`,
                defaults: { isActive: true, rating: '5' },
                fields: [
                    { name: 'name', label: 'Nombre del paciente', required: true, maxLength: 60, help: 'Como aparece en Google, por ejemplo «María P.».' },
                    { name: 'rating', label: 'Estrellas (1 a 5)', required: true, maxLength: 1, inputMode: 'numeric', pattern: '[1-5]', patternHelp: 'Escribe un número del 1 al 5.' },
                    { name: 'date', label: 'Fecha (opcional)', maxLength: 40, placeholder: 'Ej. hace 2 meses' },
                    { name: 'text', label: 'Reseña', type: 'textarea', rows: 5, required: true, maxLength: 1200 },
                    { name: 'isActive', label: 'Visible en el sitio', type: 'checkbox' }
                ]
            })
        ]
    },
    {
        id: 'preguntas', label: 'Preguntas frecuentes', title: 'Preguntas frecuentes',
        intro: 'Responde aquí las dudas que te hacen antes de agendar: precio, duración, si atiendes en línea, horarios…',
        build: () => [
            createSettingsEditor({
                key: 'faqHeading', title: 'Encabezado',
                defaults: { eyebrow: 'Preguntas frecuentes', title: 'Resolvemos tus dudas', subtitle: 'Lo que más me preguntan antes de la primera consulta.' },
                fields: HEADING_FIELDS
            }),
            createListEditor({
                collection: 'faqs', title: 'Preguntas', singular: 'pregunta', feminine: true, toggle: toggleActive,
                notes: ['Si la lista está vacía, la página muestra las preguntas originales. En Inicio puedes cargarlas aquí con «Aplicar actualizaciones».'],
                itemTitle: f => f.question,
                itemMeta: f => (f.answer || '').slice(0, 90),
                defaults: { isActive: true },
                fields: [
                    { name: 'question', label: 'Pregunta', required: true, maxLength: 160, wide: true },
                    { name: 'answer', label: 'Respuesta', type: 'textarea', rows: 4, required: true, maxLength: 1200 },
                    { name: 'isActive', label: 'Visible en el sitio', type: 'checkbox' }
                ]
            })
        ]
    },
    {
        id: 'contacto', label: 'Contacto y redes', title: 'Contacto y redes',
        intro: 'Marca, datos de la nutricionista, contacto y redes sociales. Los campos vacíos no se muestran en el sitio.',
        build: () => [
            createSettingsEditor({
                key: 'brand', title: 'Marca',
                defaults: { name: 'Lisseth Gutiérrez', subtitle: 'Nutricionista · Magíster', logoUrl: '', logoPath: '' },
                fields: [
                    { name: 'name', label: 'Nombre', required: true, maxLength: 80 },
                    { name: 'subtitle', label: 'Subtítulo', maxLength: 80 },
                    { name: 'logoUrl', pathName: 'logoPath', type: 'image', variant: 'logo', label: 'Logo', folder: 'brand', help: 'Aparece junto al nombre en el encabezado, en el pie de página, en la pantalla de carga y en la pestaña del navegador. Si lo quitas, vuelve el logo original (la manzana).' }
                ]
            }),
            createSettingsEditor({
                key: 'nutritionist', title: 'Nutricionista',
                defaults: { name: '', credentials: '' },
                fields: [
                    { name: 'name', label: 'Nombre', maxLength: 100 },
                    { name: 'credentials', label: 'Títulos / credenciales', maxLength: 160 }
                ]
            }),
            createSettingsEditor({
                key: 'contact', title: 'Contacto',
                // Número local de Ecuador (09…) → formato internacional (5939…) para que funcione wa.me
                normalize: value => Object.assign({}, value, { whatsapp: /^0\d{9}$/.test(String(value.whatsapp || '')) ? `593${String(value.whatsapp).slice(1)}` : value.whatsapp }),
                defaults: { whatsapp: '', whatsappMessage: '', email: '', address: '', hours: '', mapsQuery: 'Nutricionista Lisseth Gutiérrez, Av. Tsafiqui, Santo Domingo, Ecuador', mapsCoords: '-0.261062,-79.169563' },
                fields: [
                    { name: 'whatsapp', label: 'WhatsApp', type: 'tel', inputMode: 'numeric', pattern: '[0-9]{8,15}', patternHelp: 'Escribe solo números con código de país, sin + ni espacios (ej. 593981254952).', help: 'Solo números con código de país (ej. 593981254952).', maxLength: 15 },
                    { name: 'whatsappMessage', label: 'Mensaje inicial de WhatsApp', type: 'textarea', rows: 2, maxLength: 300 },
                    { name: 'email', label: 'Correo electrónico', type: 'email', maxLength: 120 },
                    { name: 'address', label: 'Dirección', maxLength: 200 },
                    { name: 'hours', label: 'Horario de atención', maxLength: 160 },
                    { name: 'mapsQuery', label: 'Ubicación en Google Maps', maxLength: 300, wide: true, help: 'Escribe el nombre del consultorio exactamente como aparece en Google Maps (o su dirección completa). Se usa para el mapa y el botón «Cómo llegar». Déjalo vacío para ocultar la sección Ubicación.' },
                    { name: 'mapsCoords', label: 'Coordenadas del consultorio (opcional)', maxLength: 40, pattern: '\\s*-?\\d{1,2}(\\.\\d+)?\\s*,\\s*-?\\d{1,3}(\\.\\d+)?\\s*', patternHelp: 'Escribe latitud y longitud separadas por coma, por ejemplo -0.261062,-79.169563.', help: 'Centran el mapa justo en el consultorio. En Google Maps, haz clic derecho sobre el local y copia los números que aparecen arriba (ej. -0.261062,-79.169563).' }
                ]
            }),
            createSettingsEditor({
                key: 'social', title: 'Redes sociales',
                notes: ['Las direcciones deben empezar por https://. Deja vacío lo que no uses.'],
                defaults: { instagram: '', facebook: '', tiktok: '', youtube: '' },
                fields: [
                    { name: 'instagram', label: 'Instagram', type: 'url', placeholder: 'https://www.instagram.com/usuario', maxLength: 300 },
                    { name: 'facebook', label: 'Facebook', type: 'url', placeholder: 'https://www.facebook.com/pagina', maxLength: 300 },
                    { name: 'tiktok', label: 'TikTok', type: 'url', placeholder: 'https://www.tiktok.com/@usuario', maxLength: 300 },
                    { name: 'youtube', label: 'YouTube', type: 'url', placeholder: 'https://www.youtube.com/@canal', maxLength: 300 }
                ]
            })
        ]
    },
    {
        id: 'administradores', label: 'Administradores', title: 'Administradores',
        intro: 'Personas con acceso al panel. Agrega, quita o ayuda a recuperar el acceso de otros administradores.',
        build: () => createAdminsSection()
    },
    {
        id: 'mi-cuenta', label: 'Mi cuenta', title: 'Mi cuenta',
        intro: 'Tu nombre y tu contraseña de acceso al panel.',
        build: () => createAccountSection()
    }
];
