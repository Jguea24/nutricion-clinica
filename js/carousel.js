// Carrusel del Hero. Se inicializa con el contenido estático y puede
// reinicializarse (window.NCCarousel.init()) cuando content-loader.js
// reemplaza las diapositivas. Los listeners se registran con un
// AbortController para no duplicarlos entre inicializaciones.
(() => {
    const autoplayDelay = 6000;
    let controller = null;
    let timer = null;

    const destroy = () => {
        if (controller) controller.abort();
        controller = null;
        window.clearInterval(timer);
        timer = null;
    };

    const init = () => {
        destroy();

        const carousel = document.querySelector('[data-hero-carousel]');
        if (!carousel) return;

        const track = carousel.querySelector('.hero-carousel-track');
        const slides = Array.from(carousel.querySelectorAll('[data-carousel-slide]'));
        const dots = Array.from(carousel.querySelectorAll('[data-carousel-go]'));
        const toggles = Array.from(carousel.querySelectorAll('[data-carousel-toggle]'));
        const status = carousel.querySelector('[data-carousel-status]');
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        const count = slides.length;

        // El ancho de la pista y de cada diapositiva depende del número de diapositivas.
        if (track && count) {
            track.style.width = `${count * 100}%`;
            slides.forEach(slide => {
                slide.style.width = `${100 / count}%`;
                slide.style.flex = `0 0 ${100 / count}%`;
            });
        }

        const setTrackPosition = index => {
            if (!track || !count) return;
            track.style.transform = index ? `translateX(-${(index * 100) / count}%)` : 'translateX(0)';
        };

        if (count < 2) {
            carousel.dataset.activeSlide = '0';
            setTrackPosition(0);
            slides.forEach(slide => {
                slide.classList.add('is-active');
                slide.setAttribute('aria-hidden', 'false');
                slide.removeAttribute('inert');
            });
            carousel.querySelectorAll('.hero-carousel-controls').forEach(controls => { controls.hidden = true; });
            if (status) status.textContent = count ? 'Diapositiva 1 de 1' : '';
            return;
        }

        carousel.querySelectorAll('.hero-carousel-controls').forEach(controls => { controls.hidden = false; });

        controller = new AbortController();
        const { signal } = controller;

        let activeIndex = 0;
        let manuallyPaused = Boolean(reduceMotion?.matches);
        let hoverPaused = false;
        let focusPaused = false;
        let touchStartX = null;

        const showSlide = index => {
            activeIndex = (index + count) % count;
            carousel.dataset.activeSlide = String(activeIndex);
            setTrackPosition(activeIndex);

            slides.forEach((slide, slideIndex) => {
                const isActive = slideIndex === activeIndex;
                slide.classList.toggle('is-active', isActive);
                slide.setAttribute('aria-hidden', String(!isActive));
                if (isActive) slide.removeAttribute('inert');
                else slide.setAttribute('inert', '');
            });

            dots.forEach(dot => {
                const isActive = Number(dot.dataset.carouselGo) === activeIndex;
                dot.classList.toggle('is-active', isActive);
                dot.setAttribute('aria-pressed', String(isActive));
            });
            if (status) status.textContent = `Diapositiva ${activeIndex + 1} de ${count}`;
        };

        const syncPlaybackControls = () => {
            const paused = manuallyPaused || hoverPaused || focusPaused || document.hidden || Boolean(reduceMotion?.matches);
            toggles.forEach(toggle => {
                toggle.setAttribute('aria-pressed', String(manuallyPaused));
                toggle.setAttribute('aria-label', manuallyPaused ? 'Reanudar carrusel' : 'Pausar carrusel');
                const pauseIcon = toggle.querySelector('[data-icon-pause]');
                const playIcon = toggle.querySelector('[data-icon-play]');
                if (pauseIcon) pauseIcon.hidden = manuallyPaused;
                if (playIcon) playIcon.hidden = !manuallyPaused;
            });
            window.clearInterval(timer);
            timer = null;
            if (!paused) {
                timer = window.setInterval(() => showSlide(activeIndex + 1), autoplayDelay);
            }
        };

        const go = index => {
            showSlide(index);
            syncPlaybackControls();
        };

        carousel.querySelectorAll('[data-carousel-prev]').forEach(button => {
            button.addEventListener('click', () => go(activeIndex - 1), { signal });
        });
        carousel.querySelectorAll('[data-carousel-next]').forEach(button => {
            button.addEventListener('click', () => go(activeIndex + 1), { signal });
        });
        dots.forEach(dot => dot.addEventListener('click', () => go(Number(dot.dataset.carouselGo)), { signal }));
        toggles.forEach(toggle => toggle.addEventListener('click', () => {
            manuallyPaused = !manuallyPaused;
            syncPlaybackControls();
        }, { signal }));

        carousel.addEventListener('keydown', event => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                go(activeIndex - 1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                go(activeIndex + 1);
            }
        }, { signal });

        carousel.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse') return;
            hoverPaused = true;
            syncPlaybackControls();
        }, { signal });
        carousel.addEventListener('pointerleave', event => {
            if (event.pointerType !== 'mouse') return;
            hoverPaused = false;
            syncPlaybackControls();
        }, { signal });
        carousel.addEventListener('focusin', () => {
            focusPaused = true;
            syncPlaybackControls();
        }, { signal });
        carousel.addEventListener('focusout', event => {
            if (carousel.contains(event.relatedTarget)) return;
            focusPaused = false;
            syncPlaybackControls();
        }, { signal });
        carousel.addEventListener('touchstart', event => {
            touchStartX = event.changedTouches[0]?.clientX ?? null;
        }, { passive: true, signal });
        carousel.addEventListener('touchend', event => {
            if (touchStartX === null) return;
            const delta = event.changedTouches[0].clientX - touchStartX;
            if (Math.abs(delta) > 45) go(activeIndex + (delta < 0 ? 1 : -1));
            touchStartX = null;
        }, { passive: true, signal });
        document.addEventListener('visibilitychange', syncPlaybackControls, { signal });
        reduceMotion?.addEventListener?.('change', event => {
            if (event.matches) manuallyPaused = true;
            syncPlaybackControls();
        }, { signal });

        // Si el foco quedó dentro del carrusel al reinicializar, se conserva la pausa.
        focusPaused = carousel.contains(document.activeElement) && document.activeElement !== document.body;

        showSlide(0);
        syncPlaybackControls();
    };

    window.NCCarousel = Object.freeze({ init, destroy });
    init();
})();
