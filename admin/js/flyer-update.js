// Tarjeta del Inicio: aplica de una vez los datos del volante «Tratamientos nutricionales»
// (nombre, contacto, dirección y servicios). Solo cambia lo que falta o está mal; no borra
// fotos, el logo ni otros textos. Se puede pulsar varias veces: si ya está todo, no hace nada.
import { el, toast, confirmDialog, withBusy, errorMessage } from './dom.js';
import * as data from './data.js';

const NAME = 'Lisseth Gutiérrez';
const ADDRESS = 'Av. Tsáfiqui y Tulcán, Santo Domingo';
const MAPS_QUERY = 'Nutricionista Lisseth Gutiérrez, Av. Tsáfiqui y Tulcán, Santo Domingo, Ecuador';
const WHATSAPP = '593981254952';

// Servicios del volante. «match» = slug del servicio existente que se renombra.
const SERVICES = [
    { slug: 'diabetes', title: 'Diabetes' },
    { slug: 'hipertension', title: 'Hipertensión' },
    { slug: 'sobrepeso', title: 'Sobrepeso y obesidad' },
    { slug: 'hipotiroidismo', title: 'Enfermedades tiroideas', description: 'Alimentación para hipotiroidismo, hipertiroidismo y otros trastornos de la tiroides.' },
    { slug: 'digestiva', title: 'Enfermedades gastrointestinales', description: 'Manejo nutricional de gastritis, reflujo, colon irritable y otros trastornos digestivos.' },
    { slug: 'renales', title: 'Enfermedades renales', description: 'Plan de alimentación para cuidar la función de los riñones, controlando sodio, potasio y proteínas según cada etapa.', isNew: true },
    { slug: 'colesterol', title: 'Colesterol alto', description: 'Alimentación para bajar el colesterol y los triglicéridos, y proteger tu corazón.', isNew: true }
];

const str = v => (typeof v === 'string' ? v.trim() : '');
const fixName = text => str(text).replace(/Lisbeth/g, 'Lisseth').replace(/Gutierrez/g, 'Gutiérrez');

// Portada (primera diapositiva): qué hace, para quién y dónde.
const HERO = {
    eyebrow: 'Lcda. Lisseth Gutiérrez · Magíster',
    title: 'Nutricionista en',
    titleHighlight: 'Santo Domingo',
    description: 'Planes de alimentación personalizados para diabetes, tiroides, colesterol, sobrepeso y enfermedades renales y digestivas.'
};
const REVIEW_URL = 'https://share.google/bV1ccPv2X1FFZ8rr1';
const FAQS = [
    {
        "question": "¿Cómo agendo mi cita?",
        "answer": "Escríbeme por WhatsApp al 098 125 4952 y coordinamos el día y la hora que mejor te convengan."
    },
    {
        "question": "¿Dónde queda el consultorio?",
        "answer": "En la Av. Tsáfiqui y Tulcán, en Santo Domingo de los Tsáchilas. Más abajo, en «Ubicación», tienes el mapa y el botón «Cómo llegar»."
    },
    {
        "question": "¿Qué enfermedades tratas?",
        "answer": "Enfermedades tiroideas, gastrointestinales y renales, obesidad, diabetes, colesterol alto e hipertensión, con un plan de alimentación adaptado a cada caso."
    },
    {
        "question": "¿Cómo es la primera consulta?",
        "answer": "Conversamos sobre tu historia clínica, tus hábitos y tus objetivos. Con esa información diseño un plan de alimentación personalizado y luego hacemos seguimiento para ajustarlo a tu evolución."
    },
    {
        "question": "¿Qué debo llevar a la consulta?",
        "answer": "Si tienes exámenes de laboratorio recientes o indicaciones de tu médico, tráelos: ayudan a ajustar mejor tu plan."
    }
];

// Horario de la ficha de Google Maps.
const HOURS = 'Lunes a viernes: 8:00 a. m. – 5:00 p. m. · Sábado: 9:00 a. m. – 2:00 p. m. · Domingo: 10:00 a. m. – 12:30 p. m.';
const HOURS_FAQ = {
    question: '¿Qué horario de atención tienes?',
    answer: 'De lunes a viernes de 8:00 a. m. a 5:00 p. m., los sábados de 9:00 a. m. a 2:00 p. m. y los domingos de 10:00 a. m. a 12:30 p. m. Escríbeme por WhatsApp para reservar tu hora.'
};

// Reseñas reales de Google Maps, copiadas tal cual (diciembre de 2026). La fecha es aproximada
// a partir de «Hace N meses». Las que Google corta con «…» se pueden completar en el panel.
const TESTIMONIALS = [
    { name: 'Alex Trujillo', rating: '5', date: 'Octubre de 2026', text: 'Excelente Profesional. Pesaba 85 kg en menos de 3 meses he bajado 10 Kgs . Atención muy profesional.' },
    { name: 'Heidy Mera G.', rating: '5', date: 'Octubre de 2026', text: 'Excelente profesional, gracias por su apoyo en todo mi proceso!\nSi buscas Nutricionista no dudes en visitarla.😉' },
    { name: 'Luis Armando', rating: '5', date: 'Mayo de 2026', text: 'Excelente profesional. Me ha ayudado a perder peso de una manera sencilla y efectiva, y también ha contribuido a que mis pacientes con diabetes logren un mejor control de su glucosa. Sin duda, es la mejor especialista en nutrición. 🍊' },
    { name: 'LEOONNA', rating: '5', date: 'Abril de 2026', text: 'Debo agradecer muchísimo a nuestra nutricionista Lisseth Gutiérrez ha ayudado y está ayudando muchísimo a mi madrecita en su salud sus controles y su dieta ,ha mejorado en cuanto a ánimos fuerza y a saber comer para mantener su glucosa bien…' }
];

// Devuelve [{ label, apply }] con los cambios pendientes.
async function planChanges() {
    const [brand, person, contact, about, services, slides, reviews, faqHeading, faqs, testimonials] = await Promise.all([
        data.getSetting('brand'), data.getSetting('nutritionist'), data.getSetting('contact'), data.getSetting('about'),
        data.listCollection('services'), data.listCollection('heroSlides'), data.getSetting('reviews'),
        data.getSetting('faqHeading'), data.listCollection('faqs'), data.listCollection('testimonials')
    ]);
    const changes = [];
    const setting = (key, current, patch, label) => {
        const value = current.value || {};
        const diff = Object.fromEntries(Object.entries(patch).filter(([k, v]) => JSON.stringify(value[k]) !== JSON.stringify(v)));
        if (Object.keys(diff).length) changes.push({ label, apply: () => data.saveSetting(key, diff, !current.exists) });
    };

    setting('brand', brand, { name: NAME, subtitle: 'Nutricionista · Magíster' }, `Marca: «${NAME}» · «Nutricionista · Magíster»`);
    setting('nutritionist', person, { name: NAME, credentials: 'Licenciada en Nutrición · Magíster' }, `Nutricionista: «${NAME}» · «Licenciada en Nutrición · Magíster»`);
    setting('contact', contact, { whatsapp: WHATSAPP, address: ADDRESS, mapsQuery: MAPS_QUERY }, `Contacto: WhatsApp 098 125 4952 (${WHATSAPP}) y dirección «${ADDRESS}»`);
    if (!str((contact.value || {}).hours)) {
        changes.push({ label: `Horario de atención: ${HOURS}`, apply: () => data.saveSetting('contact', { hours: HOURS }, !contact.exists) });
    }

    if (about.exists) {
        const a = about.value;
        const patch = {};
        ['intro', 'caption', 'imageAlt'].forEach(k => { if (str(a[k]) && fixName(a[k]) !== str(a[k])) patch[k] = fixName(a[k]); });
        if (Array.isArray(a.highlights)) {
            const highlights = a.highlights.map(h => Object.assign({}, h));
            const h = highlights[1];
            if (h && (/Texto:/i.test(str(h.title)) || !str(h.text))) {
                highlights[1] = { title: 'Atención personalizada', text: 'Orientación nutricional adaptada a tu historia, necesidades y objetivos de salud.' };
                patch.highlights = highlights;
            }
        }
        if (Object.keys(patch).length) changes.push({ label: 'Sobre mí: corrige «Lisbeth» → «Lisseth» y el segundo punto destacado', apply: () => data.saveSetting('about', patch, false) });
    }

    // Portada: mensaje claro en la primera diapositiva
    const first = slides.slice().sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0))[0];
    if (first) {
        const patch = Object.fromEntries(Object.entries(HERO).filter(([k, v]) => str(first[k]) !== v));
        if (Object.keys(patch).length) {
            changes.push({ label: `Portada: «${HERO.title} ${HERO.titleHighlight}» (qué haces y dónde, en vez de un lema)`, apply: () => data.updateItem('heroSlides', first.id, patch) });
        }
    }

    // Reseñas: textos y enlaces a Google (sin tocar la calificación que pongas tú)
    const reviewDefaults = {
        eyebrow: 'Opiniones de pacientes', title: 'Lo que dicen mis pacientes',
        subtitle: 'Personas reales que confiaron el cuidado de su salud a la Lcda. Lisseth Gutiérrez.',
        googleUrl: REVIEW_URL, writeReviewUrl: REVIEW_URL
    };
    const missingReviews = Object.fromEntries(Object.entries(reviewDefaults).filter(([k]) => !str((reviews.value || {})[k])));
    if (Object.keys(missingReviews).length) {
        changes.push({ label: 'Reseñas: encabezado y enlaces «Ver reseñas» / «Dejar mi reseña» en Google', apply: () => data.saveSetting('reviews', missingReviews, !reviews.exists) });
    }

    // Preguntas frecuentes: se cargan solo si la lista está vacía
    if (!faqHeading.exists) {
        changes.push({ label: 'Preguntas frecuentes: encabezado', apply: () => data.saveSetting('faqHeading', { eyebrow: 'Preguntas frecuentes', title: 'Resolvemos tus dudas', subtitle: 'Lo que más me preguntan antes de la primera consulta.' }, true) });
    }
    if (!faqs.length) {
        changes.push({
            label: `Preguntas frecuentes: ${FAQS.length + 1} preguntas iniciales, con el horario (podrás editarlas)`,
            apply: async () => {
                for (const [i, faq] of [...FAQS, HOURS_FAQ].entries()) await data.createItem('faqs', Object.assign({ position: i + 1, isActive: true }, faq));
            }
        });
    } else if (!faqs.some(f => /horario/i.test(str(f.question)))) {
        const pos = faqs.reduce((max, f) => Math.max(max, Number(f.position) || 0), 0) + 1;
        changes.push({ label: `Preguntas frecuentes: «${HOURS_FAQ.question}»`, apply: () => data.createItem('faqs', Object.assign({ position: pos, isActive: true }, HOURS_FAQ)) });
    }

    // Reseñas de Google Maps: se cargan solo si la lista está vacía
    if (!testimonials.length) {
        changes.push({
            label: `Reseñas: ${TESTIMONIALS.length} opiniones de 5 estrellas copiadas de Google Maps`,
            apply: async () => {
                for (const [i, t] of TESTIMONIALS.entries()) await data.createItem('testimonials', Object.assign({ position: i + 1, isActive: true }, t));
            }
        });
    }

    const bySlug = new Map(services.map(s => [s.slug, s]));
    let position = services.reduce((max, s) => Math.max(max, Number(s.position) || 0), 0);
    SERVICES.forEach(service => {
        const current = bySlug.get(service.slug);
        if (!current) {
            if (!service.isNew) return;
            const pos = ++position;
            changes.push({
                label: `Servicio nuevo: ${service.title}`,
                apply: () => data.createItem('services', {
                    position: pos, slug: service.slug, title: service.title, description: service.description,
                    imageUrl: '', imagePath: '', imageAlt: '', isActive: true
                })
            });
            return;
        }
        const patch = {};
        if (str(current.title) !== service.title) patch.title = service.title;
        if (service.description && str(current.description) !== service.description && !service.isNew) patch.description = service.description;
        if (current.isActive === false) patch.isActive = true;
        if (Object.keys(patch).length) {
            changes.push({ label: `Servicio: «${str(current.title)}» → «${service.title}»`, apply: () => data.updateItem('services', current.id, patch) });
        }
    });
    return changes;
}

export function createFlyerUpdateCard() {
    const list = el('ul', { class: 'seed-list' });
    const status = el('p', { class: 'note', 'aria-live': 'polite', text: 'Revisando qué falta…' });
    const button = el('button', { type: 'button', class: 'btn btn-primary', text: 'Aplicar actualizaciones', disabled: true });
    let changes = [];

    async function refresh() {
        try {
            changes = await planChanges();
            list.replaceChildren(...changes.map(c => el('li', { text: c.label })));
            status.textContent = changes.length
                ? `${changes.length} cambio(s) pendiente(s):`
                : 'Todo está al día: no hay actualizaciones pendientes.';
            button.disabled = !changes.length;
        } catch (error) {
            status.textContent = `No se pudo revisar el contenido: ${errorMessage(error)}`;
        }
    }

    button.addEventListener('click', async () => {
        if (!changes.length) return;
        const ok = await confirmDialog(
            `Se guardarán ${changes.length} cambio(s) en la página. No se borran fotos, el logo, reseñas ni otros textos.`,
            { title: 'Aplicar actualizaciones', confirmText: 'Aplicar cambios' }
        );
        if (!ok) return;
        await withBusy(button, 'Guardando…', async () => {
            let done = 0;
            try {
                for (const change of changes) {
                    await change.apply();
                    done++;
                }
                toast('Actualizaciones aplicadas. Recarga la página pública para verlas.', 'success');
            } catch (error) {
                toast(`Se aplicaron ${done} de ${changes.length} cambios. Error: ${errorMessage(error)}`, 'error');
            }
            await refresh();
        });
    });

    refresh();

    return {
        element: el('section', { class: 'card', 'aria-labelledby': 'dash-flyer' },
            el('header', { class: 'card-header' },
                el('div', null,
                    el('h2', { class: 'card-title', id: 'dash-flyer', text: 'Actualizaciones recomendadas' }),
                    el('p', { class: 'card-subtitle', text: 'Datos del volante (nombre, WhatsApp 098 125 4952, dirección y 7 tratamientos) y mejoras de marketing: portada con mensaje claro, reseñas y preguntas frecuentes.' })
                )
            ),
            status, list,
            el('div', { class: 'form-actions form-actions-start' }, button)
        )
    };
}
