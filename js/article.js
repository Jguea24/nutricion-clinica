// Página de artículo del blog: lee ?slug=, carga el artículo publicado desde
// Firestore y lo muestra. El contenido se inserta solo con textContent.
import { NC } from './firebase-client.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SVG_NS = 'http://www.w3.org/2000/svg';
const QUERY_TIMEOUT = 8000;

const $ = selector => document.querySelector(selector);
const str = value => (typeof value === 'string' ? value.trim() : '');

const stateBox = $('[data-article-state]');
const articleBox = $('[data-article]');

const toDate = value => {
    if (!value) return null;
    let date = null;
    if (typeof value.toDate === 'function') date = value.toDate();
    else if (value instanceof Date) date = value;
    else if (typeof value === 'string' || typeof value === 'number') date = new Date(value);
    return date && !Number.isNaN(date.getTime()) ? date : null;
};

const setMetaDescription = text => {
    const meta = document.querySelector('meta[name="description"]');
    if (meta && text) meta.setAttribute('content', text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text);
};

const stateIcon = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#brand-mark');
    svg.appendChild(use);
    return svg;
};

const arrowIcon = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M5 12h14m-6-6 6 6-6 6');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
};

// Muestra un estado amable (no encontrado / no disponible) con enlace de regreso.
const showState = (title, message) => {
    if (!stateBox) return;
    document.title = `${title} | Nutrición Clínica`;
    if (articleBox) articleBox.hidden = true;

    const icon = document.createElement('span');
    icon.className = 'article-state-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.appendChild(stateIcon());

    const heading = document.createElement('h1');
    heading.textContent = title;

    const text = document.createElement('p');
    text.textContent = message;

    const link = document.createElement('a');
    link.className = 'blog-all-link';
    link.href = 'index.html#blog';
    link.textContent = 'Ver artículos del blog';
    link.appendChild(arrowIcon());

    stateBox.replaceChildren(icon, heading, text, link);
    stateBox.hidden = false;
};

const showNotFound = () => showState(
    'Artículo no encontrado',
    'El artículo que buscas no existe o ya no está publicado. Puedes revisar otros artículos del blog.'
);
const showUnavailable = () => showState(
    'El blog no está disponible',
    'En este momento no podemos mostrar el artículo. Inténtalo de nuevo más tarde.'
);

const renderPost = post => {
    const title = str(post.title);
    const category = str(post.category);
    const excerpt = str(post.excerpt);
    const content = typeof post.content === 'string' ? post.content : '';
    const date = toDate(post.publishedAt);

    $('[data-article-title]').textContent = title;
    document.title = `${title} | Nutrición Clínica`;

    const categoryNode = $('[data-article-category]');
    if (category) {
        categoryNode.textContent = category;
        categoryNode.hidden = false;
    } else {
        categoryNode.remove();
    }

    const dateNode = $('[data-article-date]');
    if (date) {
        dateNode.textContent = new Intl.DateTimeFormat('es-EC', { dateStyle: 'long' }).format(date);
        dateNode.setAttribute('datetime', date.toISOString());
        dateNode.hidden = false;
    } else {
        dateNode.remove();
    }
    if (!category && !date) $('.article-meta')?.remove();

    const excerptNode = $('[data-article-excerpt]');
    if (excerpt) {
        excerptNode.textContent = excerpt;
        excerptNode.hidden = false;
    } else {
        excerptNode.remove();
    }

    const figure = $('[data-article-figure]');
    const imageUrl = NC.imageUrl(post.imageUrl);
    if (imageUrl) {
        const img = $('[data-article-image]');
        img.setAttribute('src', imageUrl);
        img.setAttribute('alt', str(post.imageAlt));
        figure.hidden = false;
    } else {
        figure.remove();
    }

    // Párrafos separados por línea en blanco; cada uno como <p> con textContent.
    const body = $('[data-article-body]');
    const paragraphs = content.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
    body.replaceChildren(...paragraphs.map(text => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
    }));
    const note = document.createElement('p');
    note.className = 'article-note';
    note.textContent = 'Este contenido es informativo y no sustituye una consulta nutricional personalizada.';
    body.appendChild(note);

    setMetaDescription(excerpt || paragraphs[0] || title);

    stateBox?.replaceChildren();
    if (stateBox) stateBox.hidden = true;
    articleBox.hidden = false;
};

const withTimeout = promise => Promise.race([
    promise,
    new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout')), QUERY_TIMEOUT))
]);

const load = async () => {
    const slug = str(new URLSearchParams(window.location.search).get('slug')).toLowerCase();

    if (!NC.isConfigured || !NC.db) {
        showUnavailable();
        return;
    }
    if (!slug || !SLUG_PATTERN.test(slug)) {
        showNotFound();
        return;
    }

    try {
        const { collection, getDocs, query, where, limit } = await import(`${NC.SDK}/firebase-firestore.js`);
        const snapshot = await withTimeout(getDocs(query(
            collection(NC.db, 'blogPosts'),
            where('slug', '==', slug),
            where('published', '==', true),
            limit(1)
        )));
        const post = snapshot.docs[0]?.data();
        const date = post ? toDate(post.publishedAt) : null;
        if (!post || !str(post.title) || (date && date.getTime() > Date.now())) {
            showNotFound();
            return;
        }
        renderPost(post);
    } catch (error) {
        console.warn('[NC] No se pudo cargar el artículo:', error?.message || error);
        showUnavailable();
    }
};

load();
