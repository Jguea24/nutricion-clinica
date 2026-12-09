// Pie de página en celular: «Servicios» se vuelve un acordeón plegable
// para que el pie no sea una columna larguísima. En computadora se ven abiertos, como siempre.
// Mejora progresiva: sin JavaScript las listas quedan visibles.
(() => {
    const columns = Array.from(document.querySelectorAll('.footer-collapsible'));
    if (!columns.length || !window.matchMedia) return;

    const mobile = window.matchMedia('(max-width: 600px)');
    const chevron = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    const parts = columns.map((column, index) => {
        const heading = column.querySelector('h2');
        const list = column.querySelector('ul');
        if (!heading || !list) return null;
        if (!list.id) list.id = `footer-list-${index + 1}`;
        return { column, heading, list, label: heading.textContent.trim() };
    }).filter(Boolean);

    const setOpen = (part, open) => {
        part.button.setAttribute('aria-expanded', String(open));
        part.list.hidden = !open;
        part.column.classList.toggle('is-open', open);
    };

    const enable = () => {
        parts.forEach(part => {
            if (part.button) return;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'footer-toggle';
            button.setAttribute('aria-controls', part.list.id);
            button.innerHTML = chevron; // icono fijo (sin datos externos)
            button.prepend(document.createTextNode(part.label));
            button.addEventListener('click', () => setOpen(part, button.getAttribute('aria-expanded') !== 'true'));
            part.heading.replaceChildren(button);
            part.button = button;
            setOpen(part, false);
        });
    };

    const disable = () => {
        parts.forEach(part => {
            if (!part.button) return;
            part.heading.replaceChildren(document.createTextNode(part.label));
            part.button = null;
            part.list.hidden = false;
            part.column.classList.remove('is-open');
        });
    };

    const update = () => (mobile.matches ? enable() : disable());
    update();
    if (mobile.addEventListener) mobile.addEventListener('change', update);
    else if (mobile.addListener) mobile.addListener(update);
})();
