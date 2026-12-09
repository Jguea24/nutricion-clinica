// Pruebas automáticas del sitio (sin dependencias externas).
// Uso: node scripts/check-site.mjs <js|html|seo> [carpeta]
//   js   → revisa que todos los archivos JavaScript no tengan errores de sintaxis
//   html → revisa que las páginas tengan título y descripción y que las fotos, estilos
//          y scripts a los que apuntan existan de verdad
//   seo  → revisa robots.txt, sitemap.xml, los datos para Google (JSON-LD) y que no se
//          publiquen archivos privados (.env, claves de cuentas de servicio)
// Carpeta por defecto: la raíz del proyecto. En GitHub Actions se le pasa _site.
import { readFileSync, readdirSync, statSync, existsSync, appendFileSync } from 'node:fs';
import { join, relative, dirname, resolve, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2];
const root = resolve(process.argv[3] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SKIP = new Set(['node_modules', '.git', '.firebase', '.github', 'firebase']);

let errors = 0;
let checks = 0;
const results = []; // para la tabla del resumen en GitHub
const ok = (msg) => { checks++; results.push(['✅', msg]); console.log(`  ✔ ${msg}`); };
const fail = (msg) => { checks++; errors++; results.push(['❌', msg]); console.log(`  ✘ ${msg}`); };
const rel = (p) => relative(root, p).replaceAll('\\', '/');

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        if (SKIP.has(name)) continue;
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else out.push(p);
    }
    return out;
}
const files = walk(root);
const byExt = (...exts) => files.filter((f) => exts.includes(extname(f).toLowerCase()));

function checkJs() {
    console.log('Revisando JavaScript…');
    for (const f of byExt('.js', '.mjs')) {
        // Todos los archivos se leen como módulo ES (es la lectura más estricta).
        const r = spawnSync(process.execPath, ['--input-type=module', '--check'], {
            input: readFileSync(f, 'utf8'), encoding: 'utf8'
        });
        if (r.status === 0) ok(rel(f));
        else fail(`${rel(f)}\n${(r.stderr || '').split('\n').slice(0, 6).join('\n')}`);
    }
}

function localRefs(html) {
    const refs = [];
    for (const m of html.matchAll(/\s(src|href|srcset)="([^"]+)"/g)) {
        // Solo srcset lleva varias direcciones separadas por coma.
        for (const part of m[1] === 'srcset' ? m[2].split(',') : [m[2]]) {
            const url = part.trim().split(/\s+/)[0];
            if (!url || /^(https?:|mailto:|tel:|data:|#|javascript:|\/\/)/i.test(url)) continue;
            refs.push(url.split(/[?#]/)[0]);
        }
    }
    return refs;
}

function checkHtml() {
    console.log('Revisando páginas HTML…');
    for (const f of byExt('.html')) {
        const name = rel(f);
        const html = readFileSync(f, 'utf8');
        if (/^google[0-9a-f]+\.html$/.test(name)) { ok(`${name} (archivo de verificación de Google)`); continue; }

        const titles = html.match(/<title>/g) || [];
        titles.length === 1 ? ok(`${name}: tiene un título`) : fail(`${name}: debe tener exactamente un <title> (tiene ${titles.length})`);
        /<html[^>]+lang="/.test(html) ? ok(`${name}: idioma declarado`) : fail(`${name}: falta lang en <html>`);
        /<meta name="viewport"/.test(html) ? ok(`${name}: preparada para celulares`) : fail(`${name}: falta <meta name="viewport">`);
        if (!name.startsWith('admin/')) {
            /<meta name="description" content="[^"]{50,}"/.test(html)
                ? ok(`${name}: tiene descripción para Google`)
                : fail(`${name}: falta una descripción (meta description) de al menos 50 caracteres`);
        }

        const imgsSinAlt = (html.match(/<img\b(?![^>]*\balt=)[^>]*>/g) || []).length;
        imgsSinAlt === 0 ? ok(`${name}: todas las imágenes tienen texto alternativo`) : fail(`${name}: ${imgsSinAlt} imagen(es) sin alt`);

        const missing = [...new Set(localRefs(html))].filter((u) => {
            if (u === 'js/env.js') return false; // se genera al construir
            const target = join(dirname(f), decodeURIComponent(u));
            return !(existsSync(target) || existsSync(join(target, 'index.html')));
        });
        missing.length === 0
            ? ok(`${name}: todos los archivos enlazados existen`)
            : fail(`${name}: archivos que no existen → ${missing.join(', ')}`);
    }
}

function checkSeo() {
    console.log('Revisando SEO y seguridad…');
    const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : null);

    const robots = read('robots.txt');
    robots && /Sitemap:\s*https:\/\//.test(robots) ? ok('robots.txt existe y apunta al sitemap') : fail('robots.txt falta o no indica el Sitemap');
    robots && /Disallow:\s*\/admin\//.test(robots) ? ok('robots.txt oculta el panel /admin/ a Google') : fail('robots.txt debería bloquear /admin/');

    const sitemap = read('sitemap.xml');
    sitemap && /<urlset[\s\S]*<loc>https:\/\/[^<]+<\/loc>[\s\S]*<\/urlset>/.test(sitemap)
        ? ok('sitemap.xml tiene al menos una dirección válida')
        : fail('sitemap.xml falta o está mal formado');

    const index = read('index.html') || '';
    const blocks = [...index.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    if (blocks.length === 0) fail('index.html no tiene datos estructurados (JSON-LD) para Google');
    for (const [, json] of blocks) {
        try {
            const data = JSON.parse(json);
            const types = (data['@graph'] || [data]).map((n) => n['@type']).join(', ');
            ok(`datos para Google válidos (${types})`);
        } catch (e) {
            fail(`JSON-LD con error: ${e.message}`);
        }
    }
    /<link rel="canonical" href="https:\/\//.test(index) ? ok('index.html tiene dirección canónica') : fail('index.html: falta <link rel="canonical">');
    /<meta property="og:image" content="https:\/\//.test(index) ? ok('vista previa para WhatsApp/Facebook (og:image)') : fail('index.html: falta og:image');

    // Nada privado debe publicarse
    // En la carpeta del proyecto .env es normal (lo protege .gitignore); en _site no debe estar.
    const protegido = (read('.gitignore') || '').split(/\r?\n/).includes('.env');
    const privados = protegido ? [] : files.filter((f) => /(^|[\\/])\.env(\.|$)/.test(f) && !f.endsWith('.env.example'));
    privados.length === 0 ? ok('no se publica ningún archivo .env') : fail(`archivos privados en la carpeta: ${privados.map(rel).join(', ')}`);
    const conClave = byExt('.js', '.mjs', '.html', '.json', '.css')
        .filter((f) => /"private_key"\s*:|-----BEGIN (RSA )?PRIVATE KEY-----/.test(readFileSync(f, 'utf8')));
    conClave.length === 0 ? ok('ninguna clave privada (cuenta de servicio) en el código') : fail(`¡clave privada encontrada en: ${conClave.map(rel).join(', ')}!`);
}

const run = { js: checkJs, html: checkHtml, seo: checkSeo }[mode];
if (!run) {
    console.error('Uso: node scripts/check-site.mjs <js|html|seo> [carpeta]');
    process.exit(2);
}
run();
console.log(`\n${checks - errors} de ${checks} revisiones correctas.`);

// En GitHub Actions, escribe una tabla en la página "Summary" de la ejecución.
if (process.env.GITHUB_STEP_SUMMARY) {
    const titulo = { js: 'JavaScript', html: 'HTML y enlaces', seo: 'SEO y seguridad' }[mode];
    const celda = (t) => t.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
    const md = [
        `### ${errors ? '❌' : '✅'} ${titulo}: ${checks - errors} de ${checks} revisiones correctas`,
        '',
        '| | Revisión |',
        '|---|---|',
        ...results.map(([icon, msg]) => `| ${icon} | ${celda(msg)} |`),
        ''
    ].join('\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
if (errors) {
    console.log(`${errors} problema(s) encontrado(s).`);
    process.exit(1);
}
