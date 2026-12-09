(() => {
    const preloader = document.querySelector('[data-preloader]');
    if (!preloader || !document.body) return;

    // Presentación de marca. Si la página carga contenido del panel (Firebase), espera a que llegue
    // para no mostrar primero el contenido antiguo del HTML. Nunca bloquea más de maxWaitTime.
    const env = window.__ENV__ || {};
    const waitsForContent = Boolean(env.FIREBASE_API_KEY && env.FIREBASE_PROJECT_ID)
        && Boolean(document.querySelector('script[src*="content-loader"]'));
    const minimumDisplayTime = 600;
    const maxWaitTime = waitsForContent ? 7000 : 2500;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const appRegions = Array.from(document.querySelectorAll('body > header, body > main, body > footer'));
    const previousStates = appRegions.map(region => ({
        region,
        inert: region.inert,
        ariaHidden: region.getAttribute('aria-hidden')
    }));

    document.body.classList.add('preloader-active');
    appRegions.forEach(region => {
        region.inert = true;
        region.setAttribute('aria-hidden', 'true');
    });

    const pageLoaded = document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
    const minimumTimePassed = new Promise(resolve => window.setTimeout(resolve, minimumDisplayTime));
    const contentLoaded = !waitsForContent || window.__ncContentLoaded
        ? Promise.resolve()
        : new Promise(resolve => document.addEventListener('nc:content-loaded', resolve, { once: true }));
    const maxWaitPassed = new Promise(resolve => window.setTimeout(resolve, maxWaitTime));

    Promise.race([Promise.all([pageLoaded, minimumTimePassed, contentLoaded]), maxWaitPassed]).then(() => {
        preloader.classList.add('is-hiding');
        const fadeDuration = reduceMotion?.matches ? 0 : 600;

        window.setTimeout(() => {
            previousStates.forEach(({ region, inert, ariaHidden }) => {
                region.inert = inert;
                if (ariaHidden === null) region.removeAttribute('aria-hidden');
                else region.setAttribute('aria-hidden', ariaHidden);
            });
            document.body.classList.remove('preloader-active');
            preloader.remove();
        }, fadeDuration);
    });
})();
