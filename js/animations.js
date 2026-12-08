(() => {
    const selectors = [
        '.hero-content',
        '.hero-visual',
        '.services-heading',
        '.service-card',
        '.about-visual',
        '.about-content',
        '.methodology-heading',
        '.methodology-steps > li',
        '.methodology-cta',
        '.blog-heading',
        '.blog-card',
        '.blog-cta',
        '.footer-column',
        '.footer-bottom-inner'
    ];
    const staggerGroups = ['.service-card', '.methodology-steps > li', '.blog-card', '.footer-column'];

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const enabled = !reduceMotion && 'IntersectionObserver' in window;

    // Sin animación: refresh() no hace nada y el contenido se muestra tal cual.
    if (!enabled) {
        window.NCReveal = Object.freeze({ refresh: () => {} });
        return;
    }

    const observer = new IntersectionObserver((entries, activeObserver) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            activeObserver.unobserve(entry.target);
        });
    }, {
        threshold: 0.12,
        rootMargin: '0px 0px -6% 0px'
    });

    const applyStagger = () => {
        staggerGroups.forEach(selector => {
            document.querySelectorAll(selector).forEach((element, index) => {
                element.style.setProperty('--reveal-delay', `${Math.min(index * 80, 240)}ms`);
            });
        });
    };

    // Prepara (o vuelve a preparar) los elementos revelables, incluidos los
    // insertados dinámicamente por content-loader.js.
    const refresh = () => {
        const pending = [];
        document.querySelectorAll(selectors.join(',')).forEach(element => {
            element.classList.add('js-reveal');
            if (!element.classList.contains('is-visible')) pending.push(element);
        });
        if (!pending.length) return;

        document.documentElement.classList.add('js-reveal-ready');
        applyStagger();
        pending.forEach(element => observer.observe(element));

        // Fail-safe for local previews or browsers where observer callbacks are delayed.
        window.setTimeout(() => {
            pending.forEach(element => {
                element.classList.add('is-visible');
                observer.unobserve(element);
            });
        }, 1200);
    };

    window.NCReveal = Object.freeze({ refresh });
    refresh();
})();
