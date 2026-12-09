# Contrato de datos — Nutrición Clínica dinámica (Firebase)

Fuente única de verdad para la base de datos (Firestore), las fotos (Cloud Storage),
el panel admin y la página pública. Si algo no está aquí, no se inventa: se consulta.

## 1. Configuración (variables de entorno)

| Variable | Ejemplo |
|---|---|
| `FIREBASE_API_KEY` | `AIza...` |
| `FIREBASE_AUTH_DOMAIN` | `mi-proyecto.firebaseapp.com` |
| `FIREBASE_PROJECT_ID` | `mi-proyecto` |
| `FIREBASE_STORAGE_BUCKET` | `mi-proyecto.firebasestorage.app` |
| `FIREBASE_MESSAGING_SENDER_ID` | `1234567890` (opcional) |
| `FIREBASE_APP_ID` | `1:1234567890:web:abc123` |
| `FIREBASE_STORAGE_ENABLED` | `false` (por defecto) o `true` — subir fotos a Cloud Storage requiere el plan Blaze |
| `GA_MEASUREMENT_ID` | `G-ABC123XYZ` (opcional) — Google Analytics 4; vacío = sin medición |

La configuración web de Firebase es pública por diseño; la seguridad la dan las **reglas**
(`firebase/firestore.rules`, `firebase/storage.rules`). Nunca se usa una cuenta de servicio
(service account / Admin SDK) en el navegador ni en el repositorio.

`scripts/build-env.mjs` lee `.env` (local) o `process.env` (GitHub Actions) y genera `js/env.js`
(en `.gitignore`):

```js
window.__ENV__ = { FIREBASE_API_KEY: "...", FIREBASE_AUTH_DOMAIN: "...", ... };
```

Si `js/env.js` no existe o está incompleto, la página pública funciona con el HTML estático.

## 2. Cliente compartido — `js/firebase-client.js` (módulo ES)

SDK modular por CDN, versión fijada: `https://www.gstatic.com/firebasejs/10.14.1/firebase-*.js`.
`js/env.js` (script clásico) debe cargarse **antes** del módulo.

```js
import { NC } from '<ruta>/js/firebase-client.js';
NC.isConfigured   // boolean
NC.storageEnabled // boolean: true solo si FIREBASE_STORAGE_ENABLED=true
NC.app, NC.db, NC.auth, NC.storage   // instancias o null
NC.SDK            // URL base del CDN, para importar más funciones de firestore/auth/storage
NC.imageUrl(v)    // URL usable en <img src>: https://... o ruta relativa del sitio (assets/...); si no, ''
```

Los módulos que necesiten funciones de Firestore/Auth/Storage las importan de la **misma** URL
versionada (`${NC.SDK}/firebase-firestore.js`, etc.) para no cargar dos copias del SDK.

## 3. Firestore — colecciones

Todos los documentos de contenido tienen `createdAt` y `updatedAt` (`serverTimestamp()`).
Nombres de campos en camelCase.

### `admins/{uid}`
Existe el documento ⇒ ese usuario es administrador. Campos: `email` (string, informativo).
Se crea a mano en la consola de Firebase. Nadie lo escribe desde el navegador.

### `settings/{key}` — un documento por bloque

- `brand` → `{ name: "Lisseth Gutiérrez", subtitle: "Nutricionista · Magíster", logoUrl: "", logoPath: "" }` (`logoUrl` vacío = logo original; si tiene imagen reemplaza la manzana en encabezado, pie, pantalla de carga, firma y favicon; `logoPath` = ruta en Storage, `media/brand/...`)
- `nutritionist` → `{ name: "", credentials: "" }` (vacío = no se muestra)
- `contact` → `{ whatsapp: "593981254952", whatsappMessage: "...", email: "", address: "", hours: "", mapsQuery: "Nutricionista Lisseth Gutiérrez, Av. Tsafiqui, Santo Domingo, Ecuador", mapsCoords: "-0.261062,-79.169563" }` (vacíos = no se muestran; `mapsQuery` = nombre en Google Maps o dirección para la sección Ubicación; vacío = sección oculta; ausente = HTML estático; `mapsCoords` = "lat,lng" opcional que centra el mapa)
- `social` → `{ instagram: "", facebook: "", tiktok: "", youtube: "" }` (URLs https; vacíos = no se muestran)
- `about` → `{ eyebrow, title, intro, imageUrl, imagePath, imageAlt, caption, highlights: [{ title, text }] }` (exactamente 3 highlights; iconos fijos por posición)
- `servicesHeading` → `{ eyebrow, title, subtitle }`
- `methodologyHeading` → `{ eyebrow, title, subtitle, ctaTitle, ctaText }`
- `blogHeading` → `{ eyebrow, title, subtitle }`

- `reviews` → `{ eyebrow, title, subtitle, rating: "4,9", count: "27", googleUrl, writeReviewUrl }` (calificación vacía = no se muestra el resumen; enlaces https a la ficha de Google)
- `faqHeading` → `{ eyebrow, title, subtitle }`

### `testimonials/{autoId}` — reseñas reales copiadas de Google
`position`, `name`, `rating` ("1"–"5"), `date` (texto libre, ej. "hace 2 meses"), `text`, `isActive`.
Lista vacía = la sección muestra solo los botones «Dejar mi reseña» / «Ver reseñas en Google».
Nunca se inventan reseñas: solo texto real de pacientes.

### `faqs/{autoId}` — preguntas frecuentes
`position`, `question`, `answer` (texto plano), `isActive`. Lista vacía = se muestran las del HTML.

### `heroSlides/{autoId}`
`position` (number), `eyebrow`, `title` (parte normal), `titleHighlight` (parte verde, va en `<span>`
después de un espacio), `description`, `imageUrl`, `imagePath`, `imageAlt` (strings), `isActive` (bool).

### `services/{autoId}`
`position`, `slug` (`^[a-z0-9]+(-[a-z0-9]+)*$`; `diabetes`, `hipertension`, `sobrepeso`,
`hipotiroidismo`, `digestiva` conservan la ilustración SVG original), `title`, `description`,
`imageUrl` (vacío = ilustración), `imagePath`, `imageAlt`, `isActive`.

### `methodologySteps/{autoId}`
`position`, `title`, `description` (iconos fijos por posición 1–3).

### `blogPosts/{autoId}`
`slug` (único, mismo formato), `title`, `excerpt`, `content` (texto plano; párrafos separados por
línea en blanco; **nunca** se inserta como HTML), `category`, `imageUrl`, `imagePath`, `imageAlt`,
`published` (bool), `publishedAt` (Timestamp o null).

### Consultas (sin índices compuestos)
- Página pública: `heroSlides`, `services`, `methodologySteps` se leen completos; se filtra
  `isActive` y se ordena por `position` **en el cliente**.
- Blog público: `where('published', '==', true)`; se descartan `publishedAt` futuros y se ordena
  por `publishedAt` desc en el cliente.
- Artículo: `where('slug', '==', slug), where('published', '==', true), limit(1)`.
- Panel admin: lee las colecciones completas y ordena en el cliente.

## 4. Reglas de seguridad

- Función `isAdmin()`: `request.auth != null && exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
- `settings`, `heroSlides`, `services`, `methodologySteps`, `testimonials`, `faqs`: lectura pública; escritura solo `isAdmin()`.
- `blogPosts`: lectura si `resource.data.published == true` o `isAdmin()`; escritura solo `isAdmin()`.
- `admins/{uid}`: lectura solo si `request.auth.uid == uid`; escritura nunca.
- Todo lo demás: denegado.
- Storage: lectura pública en `media/**`; escritura/borrado solo si
  `firestore.exists(/databases/(default)/documents/admins/$(request.auth.uid))`, `contentType`
  `image/.*` y tamaño < 5 MB. Todo lo demás denegado.

## 5. Fotos (Cloud Storage)

Rutas: `media/hero/<uuid>.webp`, `media/about/<uuid>.webp`, `media/services/<uuid>.webp`, `media/blog/<uuid>.webp`.
El panel convierte a WebP (máx. 1600 px de ancho, calidad 0.82) antes de subir, guarda en el documento
`imageUrl` = `getDownloadURL()` e `imagePath` = ruta en Storage (para borrar la foto anterior al reemplazarla).
Las fotos originales del sitio usan `imageUrl: "assets/images/<nombre>.webp"` e `imagePath: ""`.

Sin Storage (`storageEnabled = false`, plan Spark), el panel permite elegir una foto del sitio
(`assets/images/*.webp`) o pegar un enlace `https://`; `imagePath` queda vacío.

## 6. Contenido inicial

`admin/js/seed-data.js` (módulo ES) exporta el contenido actual de `index.html` con la forma de este
contrato. El panel ofrece un botón **"Cargar contenido inicial"** que solo escribe en colecciones/
documentos vacíos (nunca sobrescribe).

## 7. Reglas para el código del navegador

- Texto de la base de datos solo con `textContent` / `setAttribute`, nunca con `innerHTML`.
- URLs: solo `https://` o rutas relativas del sitio (usar `NC.imageUrl()` para imágenes).
- Si Firebase no está configurado o falla, la página pública conserva el HTML estático.
- HTML, CSS y JavaScript sin frameworks ni compilación (aparte de `build-env.mjs`).
