// Carga el contenido editable desde Firestore y lo aplica sobre el HTML estático.
// Mejora progresiva: si NC no está configurado o una consulta falla, la sección
// correspondiente conserva el contenido estático tal cual.
// Los datos se insertan solo con textContent / setAttribute (ver firebase/CONTRATO.md).
import { NC } from './firebase-client.js';

{
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const QUERY_TIMEOUT = 8000;
    const isHome = Boolean(document.querySelector('[data-hero-carousel]'));

    // Imágenes locales que tienen variante -768.webp para srcset.
    const LOCAL_RESPONSIVE = new Set([
        'assets/images/blog-alimentacion-equilibrada.webp',
        'assets/images/blog-habitos-saludables.webp',
        'assets/images/blog-hipertension.webp'
    ]);
    // Orden de las tarjetas de servicios en el HTML estático.
    const KNOWN_SERVICE_SLUGS = ['diabetes', 'hipertension', 'sobrepeso', 'hipotiroidismo', 'digestiva'];
    const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

    const domReady = new Promise(resolve => {
        if (document.readyState === 'complete') resolve();
        else {
            document.addEventListener('DOMContentLoaded', resolve, { once: true });
            window.addEventListener('load', resolve, { once: true });
        }
    });

    const finish = detail => {
        window.__ncContentLoaded = true; // la pantalla de carga lo consulta si llega tarde
        document.dispatchEvent(new CustomEvent('nc:content-loaded', { detail }));
    };

    /* ---------- Utilidades ---------- */

    const str = value => (typeof value === 'string' ? value.trim() : '');
    const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const setText = (element, value) => {
        const text = str(value);
        if (!element || !text) return false;
        element.textContent = text;
        return true;
    };

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };

    const svgNode = (name, attrs = {}) => {
        const node = document.createElementNS(SVG_NS, name);
        Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
        return node;
    };

    // shapes: [[tag, attrs], ...]
    const svgIcon = (viewBox, shapes, rootAttrs = {}) => {
        const svg = svgNode('svg', { viewBox, 'aria-hidden': 'true', focusable: 'false', ...rootAttrs });
        shapes.forEach(([tag, attrs]) => svg.appendChild(svgNode(tag, attrs)));
        return svg;
    };

    const isHttpsUrl = value => {
        const text = str(value);
        if (!/^https:\/\/\S+$/i.test(text)) return false;
        try {
            return new URL(text).protocol === 'https:';
        } catch {
            return false;
        }
    };

    // Asigna src (y srcset solo para imágenes locales con variante -768).
    const setImage = (img, path, alt, sizes) => {
        const url = NC.imageUrl(path);
        if (!img || !url) return false;
        const local = str(path).replace(/^\.\//, '');
        if (LOCAL_RESPONSIVE.has(local)) {
            img.setAttribute('srcset', `${local.replace(/\.webp$/, '-768.webp')} 768w, ${local} 1536w`);
            if (sizes) img.setAttribute('sizes', sizes);
        } else {
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
        }
        img.setAttribute('src', url);
        img.setAttribute('alt', str(alt));
        return true;
    };

    const dateFormatter = new Intl.DateTimeFormat('es-EC', { dateStyle: 'long' });
    // Acepta Timestamp de Firestore, Date, número o cadena ISO.
    const toDate = value => {
        if (!value) return null;
        let date = null;
        if (typeof value.toDate === 'function') date = value.toDate();
        else if (value instanceof Date) date = value;
        else if (typeof value === 'string' || typeof value === 'number') date = new Date(value);
        return date && !Number.isNaN(date.getTime()) ? date : null;
    };

    // Acepta también el formato local de Ecuador (09…) y lo pasa a internacional (5939…).
    const phoneDigits = raw => {
        const digits = String(raw ?? '').replace(/\D/g, '');
        return /^0\d{9}$/.test(digits) ? `593${digits.slice(1)}` : digits;
    };

    const whatsappHref = contact => {
        const number = phoneDigits(contact.whatsapp);
        if (number.length < 8) return '';
        const message = str(contact.whatsappMessage);
        return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
    };

    const formatPhone = raw => {
        const number = phoneDigits(raw);
        if (/^593\d{9}$/.test(number)) {
            return `+593 ${number.slice(3, 5)} ${number.slice(5, 8)} ${number.slice(8)}`;
        }
        return `+${number}`;
    };

    const withTimeout = promise => Promise.race([
        promise,
        new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout')), QUERY_TIMEOUT))
    ]);

    // Ejecuta una lectura y devuelve los datos de los documentos (o null si falló).
    const readDocs = async promise => {
        try {
            const snapshot = await withTimeout(promise);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.warn('[NC] Consulta fallida, se mantiene el contenido estático:', error?.message || error);
            return null;
        }
    };

    const byPosition = (a, b) => (Number(a.position) || 0) - (Number(b.position) || 0);
    const activeSorted = rows => (rows ? rows.filter(row => row.isActive !== false).sort(byPosition) : null);

    const safely = (name, fn) => {
        try {
            return fn() !== false;
        } catch (error) {
            console.warn(`[NC] No se pudo renderizar "${name}":`, error);
            return false;
        }
    };

    /* ---------- Iconos ---------- */

    const ICONS = {
        whatsapp: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4A8 8 0 1 1 20 11.5Z', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['path', { d: 'M9 8.5c.5 2.8 2 4.3 4.8 5', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }]
        ], { fill: 'none' }),
        mail: () => svgIcon('0 0 24 24', [
            ['rect', { x: '3', y: '5', width: '18', height: '14', rx: '2', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['path', { d: 'm4 7 8 6 8-6', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }]
        ], { fill: 'none' }),
        location: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['circle', { cx: '12', cy: '10', r: '2.5', stroke: 'currentColor', 'stroke-width': '1.8' }]
        ], { fill: 'none' }),
        clock: () => svgIcon('0 0 24 24', [
            ['circle', { cx: '12', cy: '12', r: '9', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['path', { d: 'M12 7v5l3 2', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }]
        ], { fill: 'none' }),
        instagram: () => svgIcon('0 0 24 24', [
            ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '5', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['circle', { cx: '12', cy: '12', r: '4', stroke: 'currentColor', 'stroke-width': '1.8' }],
            ['circle', { cx: '17.5', cy: '6.5', r: '1', fill: 'currentColor' }]
        ], { fill: 'none' }),
        facebook: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V4a22 22 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4Z' }]
        ], { fill: 'currentColor' }),
        tiktok: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M18.2 5.2A5.7 5.7 0 0 1 15.4 3v-.5h-3.5v13.1a2.4 2.4 0 1 1-2.4-2.4c.4 0 .8.1 1.1.3V10a6 6 0 1 0 4.8 5.9V9.2a9.1 9.1 0 0 0 5.3 1.7V7.4c-.9 0-1.8-.3-2.5-.9Z' }]
        ], { fill: 'currentColor' }),
        youtube: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M21 7.2a2.5 2.5 0 0 0-1.8-1.8C17.6 5 12 5 12 5s-5.6 0-7.2.4A2.5 2.5 0 0 0 3 7.2 26 26 0 0 0 2.6 12c0 1.6.1 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C6.4 19 12 19 12 19s5.6 0 7.2-.4a2.5 2.5 0 0 0 1.8-1.8c.3-1.6.4-3.2.4-4.8s-.1-3.2-.4-4.8Z', stroke: 'currentColor', 'stroke-width': '1.6' }],
            ['path', { d: 'm10 9 5 3-5 3V9Z', fill: 'currentColor' }]
        ], { fill: 'none' }),
        arrow: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M5 12h14m-6-6 6 6-6 6', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]
        ], { fill: 'none' }),
        leaf: () => svgIcon('0 0 24 24', [
            ['path', { d: 'M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linejoin': 'round' }],
            ['path', { d: 'm5 19 8-8', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' }]
        ], { fill: 'none' }),
        brandMark: () => {
            const svg = svgNode('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' });
            svg.appendChild(svgNode('use', { href: '#brand-mark' }));
            return svg;
        },
        // Ilustración neutra para servicios sin imagen ni ilustración propia.
        serviceGeneric: () => svgIcon('0 0 280 150', [
            ['circle', { cx: '228', cy: '30', r: '56', fill: '#fff', opacity: '.55' }],
            ['ellipse', { cx: '140', cy: '100', rx: '70', ry: '30', fill: '#fff', stroke: '#dce9e2', 'stroke-width': '3' }],
            ['ellipse', { cx: '140', cy: '100', rx: '46', ry: '18', fill: '#e9f6ed' }],
            ['path', { d: 'M140 98c-20-11-25-34-9-52 18 11 22 34 9 52Z', fill: '#83C94A' }],
            ['path', { d: 'M140 98c-3-16-1-29 6-41', stroke: '#078568', 'stroke-width': '3', 'stroke-linecap': 'round', fill: 'none' }],
            ['circle', { cx: '112', cy: '100', r: '7', fill: '#078568', opacity: '.75' }],
            ['circle', { cx: '168', cy: '102', r: '6', fill: '#f4c4aa' }]
        ], { xmlns: SVG_NS })
    };

    /* ---------- Ajustes generales ---------- */

    // Logo personalizado: reemplaza la manzana (SVG) por la imagen guardada en el panel.
    const LOGO_SLOTS = ['.brand-icon', '.footer-logo', '.preloader-logo', '.about-signature-mark'];
    const applyLogo = logoUrl => {
        const url = NC.imageUrl(logoUrl);
        if (!url) return false;
        LOGO_SLOTS.forEach(selector => $$(selector).forEach(slot => {
            let img = $('img.brand-logo-img', slot);
            if (!img) {
                img = el('img', 'brand-logo-img');
                img.setAttribute('alt', ''); // decorativo: el nombre ya está escrito al lado
                img.setAttribute('decoding', 'async');
                $$('svg', slot).forEach(svg => { svg.style.display = 'none'; });
                slot.appendChild(img);
            }
            img.setAttribute('src', url);
            slot.classList.add('has-custom-logo');
        }));
        // Ícono de la pestaña del navegador
        let icon = $('link[rel="icon"]');
        if (!icon) {
            icon = el('link');
            icon.setAttribute('rel', 'icon');
            document.head.appendChild(icon);
        }
        icon.setAttribute('type', url.startsWith('data:') ? url.slice(5, url.indexOf(';')) : 'image/png');
        icon.setAttribute('href', url);
        return true;
    };

    const applyBrand = brand => {
        const name = str(brand.name);
        const subtitle = str(brand.subtitle);
        const logo = applyLogo(brand.logoUrl);
        if (!name && !subtitle) return logo;

        if (name) {
            $$('.brand-name').forEach(node => { node.textContent = name; });
            $$('a.brand').forEach(node => node.setAttribute('aria-label', `${name} - Inicio`));
            setText($('#footer-brand-title'), name);
            $$('.footer-brand-link').forEach(node => node.setAttribute('aria-label', `${name}, ir al inicio`));
            setText($('.preloader-brand'), name.toLocaleUpperCase('es'));
            setText($('.footer-bottom-inner > p'), `© ${new Date().getFullYear()} ${name}. Todos los derechos reservados.`);
        }
        if (subtitle) {
            $$('.brand-description').forEach(node => { node.textContent = subtitle; });
            setText($('.footer-brand-link > span:last-child > span'), subtitle);
        }
        return true;
    };

    const applyNutritionist = person => {
        const name = str(person.name);
        if (!name) return false;
        const credentials = str(person.credentials);

        setText($('.footer-brand-link > span:last-child > span'), credentials ? `${name} · ${credentials}` : name);

        const intro = $('.about-intro');
        if (intro) {
            $('[data-nc-signature]')?.remove();
            const signature = el('p', 'about-signature');
            signature.dataset.ncSignature = '';
            const mark = el('span', 'about-signature-mark');
            mark.setAttribute('aria-hidden', 'true');
            mark.appendChild(ICONS.brandMark());
            const textWrap = el('span', 'about-signature-text');
            textWrap.appendChild(el('strong', '', name));
            if (credentials) textWrap.appendChild(el('span', '', credentials));
            signature.append(mark, textWrap);
            intro.after(signature);
        }
        return true;
    };

    const contactItem = (type, icon, label, valueNode) => {
        const item = el('li');
        item.dataset.contact = type;
        const wrap = el('span');
        wrap.append(el('strong', '', label), valueNode);
        item.append(icon, wrap);
        return item;
    };

    const applyContact = contact => {
        let changed = false;
        const href = whatsappHref(contact);
        if (href) {
            $$('a[href^="https://wa.me/"]').forEach(link => link.setAttribute('href', href));
            const phone = $('.footer-contact-list [data-contact="whatsapp"] > span > span');
            setText(phone, formatPhone(contact.whatsapp));
            changed = true;
        }

        const list = $('.footer-contact-list');
        if (!list) return changed;
        $$('[data-contact="email"], [data-contact="address"], [data-contact="hours"]', list).forEach(node => node.remove());

        const email = str(contact.email);
        if (email && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
            const value = el('span');
            const link = el('a', 'footer-contact-link', email);
            link.setAttribute('href', `mailto:${email}`);
            value.appendChild(link);
            list.appendChild(contactItem('email', ICONS.mail(), 'Correo electrónico', value));
            changed = true;
        }
        const address = str(contact.address);
        if (address) {
            list.appendChild(contactItem('address', ICONS.location(), 'Consultorio', el('span', 'footer-contact-multiline', address)));
            changed = true;
        }
        const hours = str(contact.hours);
        if (hours) {
            list.appendChild(contactItem('hours', ICONS.clock(), 'Horario de atención', el('span', 'footer-contact-multiline', hours)));
            changed = true;
        }
        return changed;
    };

    // Ubicación: mapa embebido de Google Maps + enlaces "Cómo llegar" y "Abrir en Google Maps".
    // contact.mapsQuery = nombre del negocio tal como aparece en Google Maps (o una dirección).
    // Sin el campo se conserva el HTML estático; con el campo vacío se oculta la sección.
    const MAPS_BASE = 'https://www.google.com/maps';
    const applyLocation = contact => {
        let changed = false;
        const address = $('[data-location-address]');
        if (address) {
            const value = str(contact.address);
            address.textContent = value;
            address.hidden = !value;
            changed = true;
        }
        const hours = $('[data-location-hours]');
        if (hours) {
            const value = str(contact.hours);
            hours.textContent = value ? `Horario: ${value}` : '';
            hours.hidden = !value;
        }
        if (!Object.prototype.hasOwnProperty.call(contact, 'mapsQuery')) return changed;

        const query = str(contact.mapsQuery).slice(0, 300);
        const hide = !query;
        const section = $('[data-location]');
        if (section) section.hidden = hide;
        $$('[data-location-link], [data-contact="location"]').forEach(node => { node.hidden = hide; });
        if (hide) return true;

        const q = encodeURIComponent(query);
        $$('[data-location-open]').forEach(link => link.setAttribute('href', `${MAPS_BASE}/search/?api=1&query=${q}`));
        $$('[data-location-directions]').forEach(link => link.setAttribute('href', `${MAPS_BASE}/dir/?api=1&destination=${q}`));
        const map = $('[data-location-map]');
        // Coordenadas opcionales ("lat,lng") para centrar el mapa justo en el consultorio.
        const coords = str(contact.mapsCoords).replace(/\s+/g, '');
        const center = /^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/.test(coords) ? `&ll=${coords}&z=16` : '';
        const src = `${MAPS_BASE}?q=${q}${center}&output=embed&hl=es`;
        if (map && map.getAttribute('src') !== src) map.setAttribute('src', src);
        return true;
    };

    const SOCIAL_NETWORKS = [
        ['instagram', 'Instagram'],
        ['facebook', 'Facebook'],
        ['tiktok', 'TikTok'],
        ['youtube', 'YouTube']
    ];

    const applySocial = social => {
        const container = $('.footer-brand');
        if (!container) return false;
        $('[data-nc-socials]', container)?.remove();

        const links = SOCIAL_NETWORKS.filter(([key]) => isHttpsUrl(social[key]));
        if (!links.length) return false;

        const list = el('ul', 'footer-socials');
        list.dataset.ncSocials = '';
        list.setAttribute('aria-label', 'Redes sociales');
        links.forEach(([key, label]) => {
            const item = el('li');
            const link = el('a', 'footer-social-link');
            link.setAttribute('href', str(social[key]));
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
            link.setAttribute('aria-label', `${label} (se abre en una pestaña nueva)`);
            link.appendChild(ICONS[key]());
            item.appendChild(link);
            list.appendChild(item);
        });
        container.appendChild(list);
        return true;
    };

    const applyHeading = (value, selectors) => {
        let changed = false;
        Object.entries(selectors).forEach(([field, selector]) => {
            if (setText($(selector), value[field])) changed = true;
        });
        return changed;
    };

    const applyAbout = about => {
        let changed = applyHeading(about, {
            eyebrow: '.about-eyebrow',
            title: '#about-title',
            intro: '.about-intro',
            caption: '.about-photo-frame figcaption'
        });

        const img = $('.about-photo-frame img');
        if (str(about.imageUrl) && setImage(img, about.imageUrl, about.imageAlt || img?.getAttribute('alt'), '(max-width: 980px) 92vw, 50vw')) {
            changed = true;
        }

        if (Array.isArray(about.highlights)) {
            const items = $$('.about-highlights > li');
            about.highlights.slice(0, items.length).forEach((highlight, index) => {
                if (!isObject(highlight)) return;
                if (setText($('strong', items[index]), highlight.title)) changed = true;
                if (setText($(':scope > span:last-child > span', items[index]), highlight.text)) changed = true;
            });
        }
        return changed;
    };

    /* ---------- Hero ---------- */

    const buildSlide = (template, data, index, total) => {
        const slide = template.cloneNode(true);
        const isFirst = index === 0;
        slide.removeAttribute('style');
        slide.classList.toggle('is-active', isFirst);
        slide.setAttribute('aria-label', `${index + 1} de ${total}`);
        slide.setAttribute('aria-hidden', String(!isFirst));
        if (isFirst) slide.removeAttribute('inert');
        else slide.setAttribute('inert', '');

        const eyebrow = $('.hero-eyebrow', slide);
        if (eyebrow) {
            const text = str(data.eyebrow);
            if (text) {
                const decor = $('span', eyebrow) || el('span');
                decor.setAttribute('aria-hidden', 'true');
                eyebrow.replaceChildren(document.createTextNode(`${text} `), decor);
            } else {
                eyebrow.remove();
            }
        }

        const oldTitle = $('.hero-title', slide);
        if (oldTitle) {
            const title = el(isFirst ? 'h1' : 'h2', 'hero-title');
            if (isFirst) title.id = 'hero-title';
            const main = str(data.title);
            const highlight = str(data.titleHighlight);
            if (main) title.append(main);
            if (main && highlight) title.append(' ');
            if (highlight) title.append(el('span', '', highlight));
            oldTitle.replaceWith(title);
        }

        const description = $('.hero-description', slide);
        if (description && !setText(description, data.description)) description.remove();

        const img = $('.hero-carousel-image', slide);
        if (img) {
            setImage(img, data.imageUrl, data.imageAlt, '(max-width: 980px) 92vw, 50vw');
            if (isFirst) {
                img.setAttribute('loading', 'eager');
                img.setAttribute('fetchpriority', 'high');
            } else {
                img.setAttribute('loading', 'lazy');
                img.removeAttribute('fetchpriority');
            }
        }

        const dots = $('.hero-carousel-dots', slide);
        const dotTemplate = dots && $('[data-carousel-go]', dots);
        if (dotTemplate) {
            const newDots = Array.from({ length: total }, (_, dotIndex) => {
                const dot = dotTemplate.cloneNode(false);
                const isActive = dotIndex === index;
                dot.dataset.carouselGo = String(dotIndex);
                dot.classList.toggle('is-active', isActive);
                dot.setAttribute('aria-label', `Mostrar diapositiva ${dotIndex + 1} de ${total}`);
                dot.setAttribute('aria-pressed', String(isActive));
                return dot;
            });
            dots.replaceChildren(...newDots);
        }
        return slide;
    };

    const renderHero = rows => {
        const carousel = $('[data-hero-carousel]');
        const track = carousel && $('.hero-carousel-track', carousel);
        const template = track && $('[data-carousel-slide]', track);
        if (!template) return false;

        const slides = rows.filter(row => isObject(row) && str(row.title) && NC.imageUrl(row.imageUrl));
        if (!slides.length) return false;

        const pristine = template.cloneNode(true);
        const nodes = slides.map((row, index) => buildSlide(pristine, row, index, slides.length));

        window.NCCarousel?.destroy();
        track.replaceChildren(...nodes);
        const status = $('[data-carousel-status]', carousel);
        if (status) status.textContent = `Diapositiva 1 de ${slides.length}`;
        window.NCCarousel?.init();
        return true;
    };

    /* ---------- Servicios ---------- */

    const renderServices = rows => {
        const grid = $('.services-grid');
        const cards = grid ? $$(':scope > .service-card', grid) : [];
        if (!cards.length) return false;

        const known = {};
        KNOWN_SERVICE_SLUGS.forEach((slug, index) => {
            if (cards[index]) known[slug] = cards[index];
        });

        const services = rows.filter(row => isObject(row) && str(row.title));
        if (!services.length) return false;

        const nodes = services.map(service => {
            const slug = str(service.slug);
            const base = known[slug] || cards[0];
            const card = base.cloneNode(true);
            const title = str(service.title);

            setText($('h3', card), title);
            const description = $('.service-card-content > p', card);
            if (description && !setText(description, service.description)) description.remove();

            const imageBox = $('.service-image', card);
            const imageUrl = NC.imageUrl(service.imageUrl);
            if (imageBox && imageUrl) {
                const box = el('div', 'service-image service-image-photo');
                const img = el('img');
                img.setAttribute('src', imageUrl);
                img.setAttribute('alt', str(service.imageAlt));
                img.setAttribute('width', '560');
                img.setAttribute('height', '300');
                img.setAttribute('loading', 'lazy');
                img.setAttribute('decoding', 'async');
                box.appendChild(img);
                imageBox.replaceWith(box);
            } else if (imageBox && !known[slug]) {
                const box = el('div', 'service-image service-image-generic');
                box.setAttribute('role', 'img');
                box.setAttribute('aria-label', `Ilustración de ${title}`);
                box.appendChild(ICONS.serviceGeneric());
                imageBox.replaceWith(box);
                const icon = $('.service-icon', card);
                if (icon) icon.replaceChildren(ICONS.leaf());
            }
            return card;
        });

        grid.replaceChildren(...nodes);
        grid.dataset.count = String(nodes.length);

        // Lista de servicios del pie de página (se conserva el primer enlace general).
        const footerList = $('#footer-services-title + .footer-link-list');
        if (footerList) {
            const first = $('li', footerList);
            const items = services.map(service => {
                const item = el('li');
                const link = el('a', '', str(service.title));
                link.setAttribute('href', isHome ? '#servicios' : 'index.html#servicios');
                item.appendChild(link);
                return item;
            });
            footerList.replaceChildren(...(first ? [first] : []), ...items);
        }
        return true;
    };

    /* ---------- Reseñas ---------- */

    const STAR_PATH = 'm12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8L12 2.8Z';
    const starsNode = (count, total = 5) => {
        const wrap = el('span', 'reviews-stars');
        wrap.setAttribute('role', 'img');
        wrap.setAttribute('aria-label', `${count} de ${total} estrellas`);
        for (let i = 0; i < count; i++) {
            const svg = svgNode('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
            svg.appendChild(svgNode('path', { d: STAR_PATH, fill: 'currentColor' }));
            wrap.appendChild(svg);
        }
        return wrap;
    };
    const httpsUrl = value => (/^https:\/\/[^\s]+$/i.test(str(value)) ? str(value) : '');

    const applyReviewsSettings = reviews => {
        let changed = false;
        changed = applyHeading(reviews, {
            eyebrow: '.reviews-eyebrow',
            title: '#reviews-title',
            subtitle: '.reviews-heading > p:last-child'
        }) || changed;
        const writeUrl = httpsUrl(reviews.writeReviewUrl);
        const googleUrl = httpsUrl(reviews.googleUrl);
        if (writeUrl) { $$('[data-reviews-write]').forEach(a => a.setAttribute('href', writeUrl)); changed = true; }
        if (googleUrl) { $$('[data-reviews-google]').forEach(a => a.setAttribute('href', googleUrl)); changed = true; }

        // Resumen «4,9 ★ · 27 reseñas en Google» (solo si se escribió la calificación)
        const rating = parseFloat(str(reviews.rating).replace(',', '.'));
        const count = parseInt(str(reviews.count), 10);
        const summary = $('[data-reviews-summary]');
        if (summary && rating >= 1 && rating <= 5) {
            setText($('[data-reviews-rating]', summary), rating.toLocaleString('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
            const countNode = $('[data-reviews-count]', summary);
            if (countNode) countNode.textContent = count > 0 ? `· ${count} ${count === 1 ? 'reseña' : 'reseñas'} en Google` : 'en Google';
            summary.setAttribute('aria-label', `Calificación ${rating} de 5 en Google`);
            summary.hidden = false;
            changed = true;
        }
        return changed;
    };

    const renderTestimonials = rows => {
        const list = $('[data-reviews-list]');
        if (!list) return false;
        const items = rows.filter(row => isObject(row) && str(row.text) && str(row.name)).map(row => {
            const item = el('li');
            const card = el('article', 'review-card');
            const rating = Math.min(5, Math.max(1, parseInt(str(row.rating), 10) || 5));
            card.appendChild(starsNode(rating));
            card.appendChild(el('p', 'review-text', str(row.text)));
            const author = el('footer', 'review-author');
            const name = str(row.name);
            const avatar = el('span', 'review-avatar', name.charAt(0).toLocaleUpperCase('es'));
            avatar.setAttribute('aria-hidden', 'true');
            const info = el('div');
            info.appendChild(el('strong', '', name));
            const meta = [str(row.date), 'Reseña de Google'].filter(Boolean).join(' · ');
            info.appendChild(el('span', '', str(row.source) || meta));
            author.append(avatar, info);
            card.appendChild(author);
            item.appendChild(card);
            return item;
        });
        if (!items.length) return false;
        list.replaceChildren(...items);
        return true;
    };

    /* ---------- Preguntas frecuentes ---------- */

    const renderFaqs = rows => {
        const list = $('[data-faq-list]');
        const template = list ? $('.faq-item', list) : null;
        if (!list || !template) return false;
        const items = rows.filter(row => isObject(row) && str(row.question) && str(row.answer)).map(row => {
            const item = template.cloneNode(true);
            item.open = false;
            const summary = $('summary', item);
            const icon = $('svg', summary);
            summary.replaceChildren(document.createTextNode(str(row.question)));
            if (icon) summary.appendChild(icon);
            setText($('p', item), str(row.answer));
            return item;
        });
        if (!items.length) return false;
        list.replaceChildren(...items);
        return true;
    };

    /* ---------- Metodología ---------- */

    const renderMethodology = rows => {
        const list = $('.methodology-steps');
        const templates = list ? $$(':scope > li', list) : [];
        if (!templates.length) return false;

        const steps = rows.filter(row => isObject(row) && str(row.title));
        if (!steps.length) return false;

        const nodes = steps.map((step, index) => {
            const item = templates[index % templates.length].cloneNode(true);
            const id = `methodology-step-${index + 1}`;
            const card = $('.methodology-card', item);
            card?.setAttribute('aria-labelledby', id);
            const title = $('h3', item);
            if (title) {
                title.id = id;
                title.textContent = str(step.title);
            }
            setText($('.methodology-number', item), String(index + 1).padStart(2, '0'));
            const description = $('h3 + p', item);
            if (description && !setText(description, step.description)) description.remove();
            return item;
        });
        list.replaceChildren(...nodes);
        return true;
    };

    /* ---------- Blog ---------- */

    const buildBlogCard = (template, post, index) => {
        const card = template.cloneNode(true);
        const titleText = str(post.title);
        const titleId = `blog-post-${index + 1}-title`;
        const href = `articulo.html?slug=${encodeURIComponent(post.slug)}`;
        card.setAttribute('aria-labelledby', titleId);

        // Imagen enlazada (fuera del orden de tabulación: el título ya es el enlace principal).
        const oldImage = $('.blog-image-link', card);
        if (oldImage) {
            const imageLink = el('a', 'blog-image-link');
            imageLink.setAttribute('href', href);
            imageLink.setAttribute('tabindex', '-1');
            imageLink.setAttribute('aria-hidden', 'true');
            const img = $('img', oldImage);
            if (img && str(post.imageUrl) && setImage(img, post.imageUrl, post.imageAlt, '(max-width: 640px) 92vw, (max-width: 1000px) 46vw, 400px')) {
                imageLink.appendChild(img);
            } else {
                const placeholder = el('span', 'blog-image-placeholder');
                placeholder.appendChild(ICONS.brandMark());
                imageLink.appendChild(placeholder);
            }
            oldImage.replaceWith(imageLink);
        }

        const meta = $('.blog-meta', card);
        if (meta) {
            const parts = [];
            const category = str(post.category);
            if (category) parts.push(el('span', 'blog-category', category));
            if (post.date) {
                const time = el('time', 'blog-date', dateFormatter.format(post.date));
                time.setAttribute('datetime', post.date.toISOString());
                parts.push(time);
            }
            if (parts.length) meta.replaceChildren(...parts);
            else meta.remove();
        }

        const heading = $('h3', card);
        if (heading) {
            heading.id = titleId;
            const link = el('a', 'blog-title-link', titleText);
            link.setAttribute('href', href);
            heading.replaceChildren(link);
        }

        const excerpt = $('.blog-card-content > p', card);
        if (excerpt && !setText(excerpt, post.excerpt)) excerpt.remove();

        const details = $('.blog-read-more', card);
        if (details) {
            const wrap = el('div', 'blog-read-more');
            const link = el('a', 'blog-read-link', 'Leer artículo');
            link.setAttribute('href', href);
            link.appendChild(el('span', 'visually-hidden', `: ${titleText}`));
            link.appendChild(ICONS.arrow());
            wrap.appendChild(link);
            details.replaceWith(wrap);
        }
        return card;
    };

    const renderBlog = rows => {
        const grid = $('#blog-grid');
        const template = grid && $('.blog-card', grid);
        if (!template) return false;

        const now = Date.now();
        const posts = rows
            .filter(row => isObject(row) && row.published === true && str(row.title) && SLUG_PATTERN.test(str(row.slug)))
            .map(row => ({ ...row, slug: str(row.slug), date: toDate(row.publishedAt) }))
            .filter(row => !row.date || row.date.getTime() <= now)
            .sort((a, b) => (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0))
            .slice(0, 3);
        if (!posts.length) return false;

        const pristine = template.cloneNode(true);
        grid.replaceChildren(...posts.map((post, index) => buildBlogCard(pristine, post, index)));
        return true;
    };

    /* ---------- Orquestación ---------- */

    const load = async () => {
        if (!NC || !NC.isConfigured || !NC.db) {
            await domReady;
            finish({ configured: false, rendered: [] });
            return;
        }

        let firestore;
        try {
            firestore = await import(`${NC.SDK}/firebase-firestore.js`);
        } catch (error) {
            console.warn('[NC] No se pudo cargar Firestore:', error);
            await domReady;
            finish({ configured: true, rendered: [], error: true });
            return;
        }
        const { collection, getDocs, query, where } = firestore;
        const db = NC.db;
        const reads = [readDocs(getDocs(collection(db, 'settings')))];
        if (isHome) {
            reads.push(
                readDocs(getDocs(collection(db, 'heroSlides'))),
                readDocs(getDocs(collection(db, 'services'))),
                readDocs(getDocs(collection(db, 'methodologySteps'))),
                readDocs(getDocs(query(collection(db, 'blogPosts'), where('published', '==', true)))),
                readDocs(getDocs(collection(db, 'testimonials'))),
                readDocs(getDocs(collection(db, 'faqs')))
            );
        }

        const results = await Promise.allSettled(reads);
        const [settingsRows, heroAll, serviceAll, stepAll, postRows, testimonialAll, faqAll] = results.map(result => (result.status === 'fulfilled' ? result.value : null));
        const heroRows = activeSorted(heroAll);
        const serviceRows = activeSorted(serviceAll);
        const stepRows = stepAll ? [...stepAll].sort(byPosition) : null;
        const testimonialRows = activeSorted(testimonialAll);
        const faqRows = activeSorted(faqAll);
        await domReady;

        const rendered = [];
        const mark = (name, fn) => {
            if (safely(name, fn)) rendered.push(name);
        };

        if (settingsRows && settingsRows.length) {
            const settings = {};
            settingsRows.forEach(({ id, ...value }) => {
                if (typeof id === 'string' && isObject(value)) settings[id] = value;
            });

            if (settings.brand) mark('brand', () => applyBrand(settings.brand));
            if (settings.nutritionist) mark('nutritionist', () => applyNutritionist(settings.nutritionist));
            // La firma de «Sobre mí» se crea en applyNutritionist: se le aplica también el logo.
            if (settings.brand) applyLogo(settings.brand.logoUrl);
            if (settings.contact) mark('contact', () => applyContact(settings.contact));
            if (settings.contact) mark('location', () => applyLocation(settings.contact));
            if (settings.social) mark('social', () => applySocial(settings.social));
            if (isHome) {
                if (settings.about) mark('about', () => applyAbout(settings.about));
                if (settings.servicesHeading) {
                    mark('servicesHeading', () => applyHeading(settings.servicesHeading, {
                        eyebrow: '.services-eyebrow',
                        title: '#services-title',
                        subtitle: '.services-heading > p:last-child'
                    }));
                }
                if (settings.methodologyHeading) {
                    mark('methodologyHeading', () => applyHeading(settings.methodologyHeading, {
                        eyebrow: '.methodology-eyebrow',
                        title: '#methodology-title',
                        subtitle: '.methodology-heading > p:last-child',
                        ctaTitle: '#methodology-cta-title',
                        ctaText: '#methodology-cta-title + p'
                    }));
                }
                if (settings.reviews) mark('reviewsSettings', () => applyReviewsSettings(settings.reviews));
                if (settings.faqHeading) {
                    mark('faqHeading', () => applyHeading(settings.faqHeading, {
                        eyebrow: '.faq-eyebrow',
                        title: '#faq-title',
                        subtitle: '.faq-heading > p:last-child'
                    }));
                }
                if (settings.blogHeading) {
                    mark('blogHeading', () => applyHeading(settings.blogHeading, {
                        eyebrow: '.blog-eyebrow',
                        title: '#blog-title',
                        subtitle: '.blog-heading > p:last-child'
                    }));
                }
            }
        }

        if (isHome) {
            if (heroRows && heroRows.length) mark('heroSlides', () => renderHero(heroRows));
            if (serviceRows && serviceRows.length) mark('services', () => renderServices(serviceRows));
            if (stepRows && stepRows.length) mark('methodologySteps', () => renderMethodology(stepRows));
            if (postRows && postRows.length) mark('blogPosts', () => renderBlog(postRows));
            if (testimonialRows && testimonialRows.length) mark('testimonials', () => renderTestimonials(testimonialRows));
            if (faqRows && faqRows.length) mark('faqs', () => renderFaqs(faqRows));
            window.NCReveal?.refresh();
        }

        finish({ configured: true, rendered });
    };

    load().catch(error => {
        console.warn('[NC] Error inesperado al cargar el contenido:', error);
        finish({ configured: Boolean(NC?.isConfigured), rendered: [], error: true });
    });
}
