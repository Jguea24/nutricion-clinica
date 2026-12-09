// Medición con Google Analytics 4 (opcional).
// Se activa solo si js/env.js trae GA_MEASUREMENT_ID (ej. G-ABC123XYZ); si no, no carga nada.
// Registra como evento cada clic que acerca a una cita:
//   contacto_whatsapp (con el lugar del botón), como_llegar, ver_mapa, resena_escribir, resena_ver
(() => {
    const id = String((window.__ENV__ || {}).GA_MEASUREMENT_ID || '').trim();
    if (!/^G-[A-Z0-9]{4,16}$/.test(id)) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);

    const eventFor = link => {
        const track = link.dataset.track || '';
        const href = link.getAttribute('href') || '';
        if (href.startsWith('https://wa.me/')) return ['contacto_whatsapp', { ubicacion: track.replace(/^whatsapp-/, '') || 'otro' }];
        if (link.matches('[data-location-directions]')) return ['como_llegar', {}];
        if (link.matches('[data-location-open]')) return ['ver_mapa', {}];
        if (track === 'resena-escribir') return ['resena_escribir', {}];
        if (track === 'resena-ver') return ['resena_ver', {}];
        if (href.startsWith('tel:')) return ['contacto_llamada', {}];
        return null;
    };

    document.addEventListener('click', event => {
        const link = event.target.closest && event.target.closest('a[href]');
        if (!link) return;
        const found = eventFor(link);
        if (found) window.gtag('event', found[0], Object.assign({ transport_type: 'beacon' }, found[1]));
    }, { capture: true });
})();
