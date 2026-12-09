// Contenido inicial del sitio (copia del index.html actual) con la forma de firebase/CONTRATO.md.
// Lo usa el botón "Cargar contenido inicial" del panel, que solo escribe en colecciones/documentos vacíos.
// Sin createdAt/updatedAt: el panel los añade con serverTimestamp().
// blogPosts.publishedAt va como texto ISO; el panel lo convierte a Timestamp.

const WHATSAPP_MESSAGE = [
    '¡Hola! Buen día.',
    '',
    'Me gustaría obtener información y agendar una cita de nutrición clínica.',
    '',
    'Quisiera conocer la disponibilidad de horarios y los detalles de la consulta para recibir una atención nutricional personalizada.',
    '',
    'Muchas gracias. Quedo atento/a a su respuesta.'
].join('\n');

export const seedData = {
    settings: {
        brand: {
            name: 'Lisseth Gutiérrez',
            subtitle: 'Nutricionista · Magíster',
            logoUrl: '',
            logoPath: ''
        },
        nutritionist: {
            name: '',
            credentials: ''
        },
        contact: {
            whatsapp: '593981254952',
            whatsappMessage: WHATSAPP_MESSAGE,
            email: '',
            address: '',
            hours: 'Lunes a viernes: 8:00 a. m. – 5:00 p. m. · Sábado: 9:00 a. m. – 2:00 p. m. · Domingo: 10:00 a. m. – 12:30 p. m.',
            mapsQuery: 'Nutricionista Lisseth Gutiérrez, Av. Tsafiqui, Santo Domingo, Ecuador',
            mapsCoords: '-0.261062,-79.169563'
        },
        social: {
            instagram: '',
            facebook: '',
            tiktok: '',
            youtube: ''
        },
        about: {
            eyebrow: 'Conoce a tu nutricionista',
            title: 'Cuidar tu alimentación es invertir en tu salud',
            intro: 'Mi compromiso es acompañarte en el cuidado de tu salud mediante una atención nutricional personalizada, basada en evidencia científica y adaptada a tus necesidades.',
            imageUrl: 'assets/images/sobre-mi.webp',
            imagePath: '',
            imageAlt: 'Nutricionista en su consultorio, junto a alimentos saludables',
            caption: 'Nutrición clínica cercana y basada en evidencia',
            highlights: [
                {
                    title: 'Enfoque basado en evidencia',
                    text: 'Recomendaciones sustentadas en guías clínicas y estudios científicos actualizados.'
                },
                {
                    title: 'Atención personalizada',
                    text: 'Orientación nutricional adaptada a tu historia, necesidades y objetivos de salud.'
                },
                {
                    title: 'Compromiso con tu bienestar',
                    text: 'Acompañamiento cercano y respetuoso durante tu proceso de cuidado.'
                }
            ]
        },
        servicesHeading: {
            eyebrow: 'Atención integral',
            title: 'Mis Servicios',
            subtitle: 'Especialidades en nutrición clínica para el cuidado integral de tu salud'
        },
        methodologyHeading: {
            eyebrow: 'Mi metodología',
            title: 'Un proceso diseñado para cuidar tu salud',
            subtitle: 'Cada persona tiene necesidades diferentes. Por eso, mi atención nutricional se basa en un proceso personalizado, organizado y orientado al bienestar integral.',
            ctaTitle: 'Comienza hoy a cuidar tu salud',
            ctaText: 'Agenda tu consulta y recibe una atención nutricional adaptada a tus necesidades.'
        },
        reviews: {
            eyebrow: 'Opiniones de pacientes',
            title: 'Lo que dicen mis pacientes',
            subtitle: 'Personas reales que confiaron el cuidado de su salud a la Lcda. Lisseth Gutiérrez.',
            rating: '',
            count: '',
            googleUrl: 'https://share.google/bV1ccPv2X1FFZ8rr1',
            writeReviewUrl: 'https://share.google/bV1ccPv2X1FFZ8rr1'
        },
        faqHeading: {
            eyebrow: 'Preguntas frecuentes',
            title: 'Resolvemos tus dudas',
            subtitle: 'Lo que más me preguntan antes de la primera consulta.'
        },
        blogHeading: {
            eyebrow: 'Blog nutricional',
            title: 'Información para cuidar mejor tu salud',
            subtitle: 'Descubre artículos, recomendaciones y consejos sobre nutrición clínica y alimentación saludable.'
        }
    },

    // title = parte normal; titleHighlight = parte en verde (va en <span> después de un espacio).
    heroSlides: [
        {
            position: 1,
            eyebrow: 'Nutrición clínica',
            title: 'Tu salud también',
            titleHighlight: 'se nutre',
            description: 'Valoración, tratamiento y acompañamiento nutricional personalizado para prevenir, controlar y mejorar enfermedades crónicas.',
            imageUrl: 'assets/images/portada-1.webp',
            imagePath: '',
            imageAlt: 'Nutricionista en su consultorio junto a alimentos saludables',
            isActive: true
        },
        {
            position: 2,
            eyebrow: 'Atención personalizada',
            title: 'Un plan que',
            titleHighlight: 'se adapta a ti',
            description: 'Recomendaciones nutricionales pensadas según tus necesidades, preferencias y objetivos de salud.',
            imageUrl: 'assets/images/blog-alimentacion-equilibrada.webp',
            imagePath: '',
            imageAlt: 'Plato saludable con vegetales, legumbres, cereales y alimentos naturales',
            isActive: true
        },
        {
            position: 3,
            eyebrow: 'Acompañamiento continuo',
            title: 'Un proceso para cuidar',
            titleHighlight: 'tu bienestar',
            description: 'Valoramos tus necesidades, diseñamos recomendaciones y damos seguimiento a tu evolución.',
            imageUrl: 'assets/images/blog-habitos-saludables.webp',
            imagePath: '',
            imageAlt: 'Desayuno con avena, frutas frescas y cereales',
            isActive: true
        }
    ],

    // imageUrl vacío = se usa la ilustración SVG original del slug.
    services: [
        {
            position: 1,
            slug: 'diabetes',
            title: 'Diabetes',
            description: 'Control nutricional y prevención de complicaciones.',
            imageUrl: '',
            imagePath: '',
            imageAlt: 'Ilustración de medidor de glucosa y alimentos saludables',
            isActive: true
        },
        {
            position: 2,
            slug: 'hipertension',
            title: 'Hipertensión',
            description: 'Alimentación para el control de la presión arterial.',
            imageUrl: '',
            imagePath: '',
            imageAlt: 'Ilustración de medición de presión arterial',
            isActive: true
        },
        {
            position: 3,
            slug: 'sobrepeso',
            title: 'Sobrepeso y Obesidad',
            description: 'Plan nutricional personalizado, saludable y sostenible.',
            imageUrl: '',
            imagePath: '',
            imageAlt: 'Ilustración de cinta métrica para acompañamiento nutricional',
            isActive: true
        },
        {
            position: 4,
            slug: 'hipotiroidismo',
            title: 'Hipotiroidismo',
            description: 'Apoyo nutricional para favorecer el equilibrio y bienestar.',
            imageUrl: '',
            imagePath: '',
            imageAlt: 'Ilustración anatómica estilizada de la glándula tiroides',
            isActive: true
        },
        {
            position: 5,
            slug: 'digestiva',
            title: 'Salud Digestiva',
            description: 'Manejo nutricional de gastritis, colon irritable y otros trastornos digestivos.',
            imageUrl: '',
            imagePath: '',
            imageAlt: 'Ilustración médica estilizada del sistema digestivo',
            isActive: true
        }
    ],

    methodologySteps: [
        {
            position: 1,
            title: 'Valoración nutricional',
            description: 'Evaluamos tus hábitos alimentarios, antecedentes y necesidades nutricionales para conocer tu estado de salud.'
        },
        {
            position: 2,
            title: 'Plan nutricional personalizado',
            description: 'Diseñamos recomendaciones alimentarias adaptadas a tus objetivos, preferencias y condiciones de salud.'
        },
        {
            position: 3,
            title: 'Seguimiento y evaluación',
            description: 'Realizamos un seguimiento de tu evolución para evaluar los avances y ajustar las recomendaciones cuando sea necesario.'
        }
    ],

    // content: texto plano, párrafos separados por una línea en blanco.
    // publishedAt escalonado 1 minuto para conservar el orden actual (el más reciente primero).
    blogPosts: [
        {
            slug: 'alimentacion-equilibrada',
            title: 'Cómo construir una alimentación equilibrada',
            excerpt: 'Conoce los principios de una alimentación variada y equilibrada para cuidar tu bienestar.',
            content: [
                'Una alimentación equilibrada no depende de un alimento "milagroso", sino de la combinación de distintos grupos de alimentos a lo largo del día. Verduras, frutas, cereales preferentemente integrales, legumbres, proteínas de buena calidad y grasas saludables aportan nutrientes diferentes que se complementan entre sí.',
                'Una forma práctica de organizar las comidas es pensar en el plato: una buena parte de verduras y hortalizas, una porción de alimentos con proteína (como legumbres, huevo, pescado, pollo o lácteos) y una porción de cereales o tubérculos. Acompañar las comidas con agua y preferir preparaciones caseras ayuda a reducir el consumo de azúcares añadidos, sal en exceso y productos ultraprocesados.',
                'La variedad y la regularidad también son importantes. Incluir alimentos de diferentes colores, respetar horarios de comida razonables y comer con calma favorece una mejor relación con la alimentación y facilita reconocer las señales de hambre y saciedad.',
                'Cada persona tiene necesidades distintas según su edad, actividad física, estado de salud y preferencias. Si quieres un plan adaptado a ti, te recomiendo agendar una consulta nutricional personalizada.'
            ].join('\n\n'),
            category: 'Alimentación saludable',
            imageUrl: 'assets/images/blog-alimentacion-equilibrada.webp',
            imagePath: '',
            imageAlt: 'Plato equilibrado con vegetales, legumbres, cereales y alimentos naturales',
            published: true,
            publishedAt: '2026-12-01T12:02:00.000Z'
        },
        {
            slug: 'alimentacion-e-hipertension',
            title: 'Alimentación y control de la hipertensión',
            excerpt: 'Conoce cómo los hábitos alimentarios pueden contribuir al cuidado de la salud cardiovascular.',
            content: [
                'La alimentación es uno de los pilares en el cuidado de la presión arterial, junto con la actividad física, el descanso adecuado y el tratamiento indicado por el equipo de salud. Algunos cambios en los hábitos diarios pueden contribuir a cuidar la salud cardiovascular.',
                'Uno de los aspectos más conocidos es moderar el consumo de sal y de alimentos con mucho sodio, como embutidos, snacks salados, sopas instantáneas y muchos productos ultraprocesados. Cocinar en casa y dar sabor a las comidas con hierbas, especias, ajo, cebolla o limón es una buena alternativa para reducir la sal sin perder el gusto.',
                'También se recomienda incluir con frecuencia verduras, frutas, legumbres, cereales integrales y lácteos bajos en grasa, así como preferir grasas saludables como las del aceite de oliva, los frutos secos y el pescado. Limitar el alcohol y las bebidas azucaradas complementa estos cambios.',
                'Estas son orientaciones generales y no reemplazan las indicaciones de tu médico ni la medicación prescrita. Para recibir recomendaciones ajustadas a tu situación, agenda una consulta nutricional personalizada.'
            ].join('\n\n'),
            category: 'Nutrición clínica',
            imageUrl: 'assets/images/blog-hipertension.webp',
            imagePath: '',
            imageAlt: 'Preparación de un plato con pescado, vegetales y hierbas frescas',
            published: true,
            publishedAt: '2026-12-01T12:01:00.000Z'
        },
        {
            slug: 'habitos-alimentarios',
            title: 'La importancia de los hábitos alimentarios',
            excerpt: 'Descubre cómo pequeños cambios pueden favorecer una mejor relación con la alimentación.',
            content: [
                'Los hábitos alimentarios son las costumbres que repetimos cada día al elegir, preparar y consumir los alimentos. Más que las decisiones aisladas, son estas rutinas las que, con el tiempo, influyen en nuestra salud y bienestar.',
                'Los cambios sostenibles suelen comenzar con pasos pequeños: planificar las compras de la semana, incluir una porción de verduras en el almuerzo y la cena, tener fruta a la mano, tomar agua durante el día o preparar un desayuno sencillo en casa. Es más fácil mantener un cambio a la vez que intentar modificarlo todo de golpe.',
                'También importa cómo comemos. Comer sin prisa, sentarse a la mesa, evitar distracciones como el celular o la televisión y prestar atención a las señales de hambre y saciedad ayudan a construir una relación más tranquila y consciente con la comida.',
                'No existe un único camino correcto: cada persona avanza a su propio ritmo y según su contexto. Si deseas acompañamiento para crear hábitos que se adapten a tu vida, te invito a agendar una consulta nutricional personalizada.'
            ].join('\n\n'),
            category: 'Bienestar',
            imageUrl: 'assets/images/blog-habitos-saludables.webp',
            imagePath: '',
            imageAlt: 'Desayuno saludable con avena, frutas frescas y cereales',
            published: true,
            publishedAt: '2026-12-01T12:00:00.000Z'
        }
    ],
    faqs: [
        { position: 1, question: "¿Cómo agendo mi cita?", answer: "Escríbeme por WhatsApp al 098 125 4952 y coordinamos el día y la hora que mejor te convengan.", isActive: true },
        { position: 2, question: "¿Dónde queda el consultorio?", answer: "En la Av. Tsáfiqui y Tulcán, en Santo Domingo de los Tsáchilas. Más abajo, en «Ubicación», tienes el mapa y el botón «Cómo llegar».", isActive: true },
        { position: 3, question: "¿Qué enfermedades tratas?", answer: "Enfermedades tiroideas, gastrointestinales y renales, obesidad, diabetes, colesterol alto e hipertensión, con un plan de alimentación adaptado a cada caso.", isActive: true },
        { position: 4, question: "¿Cómo es la primera consulta?", answer: "Conversamos sobre tu historia clínica, tus hábitos y tus objetivos. Con esa información diseño un plan de alimentación personalizado y luego hacemos seguimiento para ajustarlo a tu evolución.", isActive: true },
        { position: 5, question: "¿Qué debo llevar a la consulta?", answer: "Si tienes exámenes de laboratorio recientes o indicaciones de tu médico, tráelos: ayudan a ajustar mejor tu plan.", isActive: true }
    ]
};
