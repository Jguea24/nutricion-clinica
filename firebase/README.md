# Firebase — guía de configuración

Esta guía explica, paso a paso, cómo crear la base de datos (Firestore), el inicio de sesión (Authentication) y el almacenamiento de fotos (Cloud Storage) que usan la página y el panel de administración.

No necesitas saber programar. Calcula unos 20–30 minutos.

| Archivo | Para qué sirve |
|---|---|
| `firestore.rules` | Reglas de seguridad de la base de datos. |
| `storage.rules` | Reglas de seguridad de las fotos. |
| `firestore.indexes.json` | Índices (vacío; no se necesitan). |
| `../firebase.json` | Indica a la herramienta `firebase` dónde están las reglas. |
| `CONTRATO.md` | Documento técnico de referencia (no hace falta tocarlo). |

---

## Paso 1 — Crear el proyecto

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google.
2. Pulsa **Crear un proyecto** (o *Add project*).
3. Escribe un nombre, por ejemplo `nutricion-clinica`.
4. Google Analytics: es **opcional**; puedes **desactivarlo**, no se usa.
5. Pulsa **Crear proyecto** y espera.

## Paso 2 — Activar el plan Blaze y crear una alerta de presupuesto (¡importante!)

Cloud Storage (las fotos) requiere el plan **Blaze** (pago por uso). Para un sitio pequeño como este, el uso normalmente queda **dentro de las cuotas gratuitas**, es decir, $0. Aun así, **protégete con una alerta**:

1. En la consola de Firebase, abajo a la izquierda, pulsa **Actualizar** / **Upgrade** → elige **Blaze** y vincula una cuenta de facturación (tarjeta).
2. **Inmediatamente después**, crea una alerta de presupuesto:
   - Abre <https://console.cloud.google.com/billing> → tu cuenta de facturación → **Presupuestos y alertas** (*Budgets & alerts*) → **Crear presupuesto**.
   - Elige tu proyecto, pon un monto pequeño (por ejemplo **1 a 5 USD**) y deja las alertas al 50 %, 90 % y 100 %.
   - Guarda. Si algo inusual ocurre, te llegará un correo.

> La alerta **avisa**, pero no detiene el servicio por sí sola. Si recibes un aviso, revisa el uso en la consola.

**Cuotas gratuitas (aproximadas):** Firestore incluye cada día decenas de miles de lecturas y miles de escrituras gratis, y Cloud Storage incluye algunos GB de almacenamiento y descarga al mes. Google puede cambiar estas cifras; consulta los valores actuales en <https://firebase.google.com/pricing>.

## Paso 3 — Registrar la app web y copiar la configuración

1. En la página principal del proyecto, pulsa el icono **Web** (`</>`) → **Agregar app**.
2. Ponle un nombre (por ejemplo `sitio web`). **No** marques Firebase Hosting (el sitio está en GitHub Pages).
3. Firebase mostrará un bloque `firebaseConfig` como este:

   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "mi-proyecto.firebaseapp.com",
     projectId: "mi-proyecto",
     storageBucket: "mi-proyecto.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abc123"
   };
   ```

4. Copia cada valor en tu archivo `.env` (en la raíz del proyecto; usa `.env.example` como guía) o en los *secrets* de GitHub:

   | Variable en `.env` | Valor de `firebaseConfig` |
   |---|---|
   | `FIREBASE_API_KEY` | `apiKey` |
   | `FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `FIREBASE_PROJECT_ID` | `projectId` |
   | `FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` (opcional) |
   | `FIREBASE_APP_ID` | `appId` |

   Si más tarde necesitas verlos otra vez: **⚙ Configuración del proyecto → General → Tus apps**.

> Estos valores son públicos por diseño; la seguridad la dan las reglas.
> **Nunca** subas al repositorio ni compartas un archivo JSON de **cuenta de servicio** (*service account*, "clave privada"). Ese archivo da control total del proyecto. Esta web no lo necesita.

## Paso 4 — Crear la base de datos (Firestore)

1. Menú izquierdo → **Compilación / Build** → **Firestore Database** → **Crear base de datos**.
2. Ubicación: elige una cercana, por ejemplo **`southamerica-east1` (São Paulo)** o **`nam5` (Estados Unidos)** / `us-central1`.
   **La ubicación no se puede cambiar después.**
3. Modo: **producción** (*production mode*). Las reglas correctas se publican en el paso 8.
4. Pulsa **Crear**.

## Paso 5 — Activar Storage (fotos)

1. Menú izquierdo → **Storage** → **Comenzar**.
2. Modo **producción**; ubicación en la **misma zona** que Firestore (por ejemplo `southamerica-east1` o una de Estados Unidos).
3. Pulsa **Listo**.

## Paso 6 — Activar el inicio de sesión y crear tu usuario

1. Menú izquierdo → **Authentication** → **Comenzar**.
2. Pestaña **Sign-in method** → **Correo electrónico/contraseña** → **Habilitar** (solo la primera opción) → **Guardar**.
3. Pestaña **Users** → **Agregar usuario** → escribe tu correo y una contraseña segura → **Agregar usuario**.
4. En la lista aparecerá tu usuario con una columna **UID de usuario** (un código largo). **Cópialo** (hay un botón para copiar al pasar el ratón).

## Paso 7 — Darte permisos de administrador

1. Ve a **Firestore Database** → pestaña **Datos**.
2. Pulsa **+ Iniciar colección**:
   - **ID de colección:** `admins`
   - **ID del documento:** pega tu **UID** (no uses "ID automático").
   - Agrega un campo: nombre `email`, tipo *string*, valor: tu correo.
3. Pulsa **Guardar**.

Para agregar otra persona administradora en el futuro: créale un usuario (paso 6) y agrega otro documento en `admins` con su UID.
Para quitarle el acceso: borra su documento de `admins`.

## Paso 8 — Publicar las reglas de seguridad

Elige **una** de estas dos opciones.

### Opción A — Copiar y pegar en la consola (más sencilla)

1. **Firestore Database** → pestaña **Reglas** → borra todo, pega el contenido de `firebase/firestore.rules` → **Publicar**.
2. **Storage** → pestaña **Reglas** → borra todo, pega el contenido de `firebase/storage.rules` → **Publicar**.
   Si la consola pide **conceder permisos** para que Storage consulte Firestore (las reglas de fotos comprueban la colección `admins`), acepta.

### Opción B — Con la línea de comandos

Requiere tener Node.js instalado. En una terminal, dentro de la carpeta del proyecto:

```bash
npm i -g firebase-tools
firebase login
firebase use --add          # elige tu proyecto y dale un alias, por ejemplo "default"
firebase deploy --only firestore:rules,storage
```

> Si al publicar las reglas de Storage pregunta si se permite el acceso entre servicios (Storage → Firestore), responde que **sí**.

## Paso 9 — Autorizar tu dominio

1. **Authentication** → **Settings / Configuración** → **Dominios autorizados**.
2. Pulsa **Agregar dominio** y escribe: `jguea24.github.io`
3. `localhost` ya viene incluido para pruebas en tu computadora.

## Paso 10 — Cerrar el registro público (recomendado)

En **Authentication** → **Settings / Configuración**:

- **Acciones del usuario** (*User actions*): **desmarca** "Habilitar creación" (*Enable create (sign-up)*). Así nadie más puede crearse una cuenta desde el navegador. (Tú puedes seguir agregando usuarios desde la consola.)
- **Protección contra la enumeración de correos** (*Email enumeration protection*): **actívala**.
- Guarda los cambios.

Aunque alguien lograra crear una cuenta, no podría modificar nada porque no está en `admins`; pero es mejor cerrarlo.

## Paso 11 — Cargar el contenido actual

1. Abre el panel de administración e inicia sesión con tu correo y contraseña.
2. Pulsa **"Cargar contenido inicial"**.
   Copia los textos que hoy tiene la página (servicios, metodología, blog, etc.). Solo escribe donde todavía no hay datos: **nunca sobrescribe** lo que ya editaste.

## Paso 12 — Comprobar

En **Firestore Database → Datos** deberías ver las colecciones:

- `admins` (1 documento: tú)
- `settings` (8 documentos: brand, nutritionist, contact, social, about, servicesHeading, methodologyHeading, blogHeading)
- `heroSlides` (3), `services` (5), `methodologySteps` (3), `blogPosts` (3)

Cuando subas una foto desde el panel, aparecerá en **Storage** dentro de la carpeta `media/`.

---

## Preguntas frecuentes

**¿El panel dice que no tengo permisos?**
Revisa que el documento en `admins` tenga como ID **exactamente** tu UID (paso 7) y que las reglas estén publicadas (paso 8).

**¿No puedo iniciar sesión desde la página publicada?**
Revisa que `jguea24.github.io` esté en **Dominios autorizados** (paso 9).

**¿Las fotos no se suben?**
Deben ser imágenes de menos de 5 MB. Revisa que las reglas de Storage estén publicadas y que se haya concedido el permiso para consultar Firestore.
