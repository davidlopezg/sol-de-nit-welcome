#!/usr/bin/env node
/**
 * QA local de Sol de Nit — Chromium por debajo (CDP), sin dependencias.
 *
 *   node scripts/qa.mjs src/index.html --out shots/
 *
 * Qué comprueba (mismo listón que .claude/skills/motionsites-web-builder/references/review.md):
 *   · errores de consola y peticiones fallidas
 *   · desbordamiento horizontal y elementos que se salen
 *   · tipografías realmente cargadas (no fallback del sistema)
 *   · tamaño y familia del h1
 *   · targets táctiles < 44 px
 *   · bloques .reveal que siguen ocultos tras hacer scroll
 *   · hosts externos (la web no debe llamar a terceros)
 *   · contraste WCAG de los tokens de color
 *   · linter anti-IA: gradientes, glass, sombras, píldoras, bucles, emojis, relleno
 *   · textos legales idénticos a los de main (git show main:src/index.html)
 *
 * Sale con código 1 si hay algo bloqueante.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, extname, dirname } from 'node:path';

/* ---------- argumentos ---------- */
const argv = process.argv.slice(2);
const target = argv.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) || 'src/index.html';
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name);
  return i > -1 && argv[i + 1] ? argv[i + 1] : fallback;
};
const outDir = resolve(flag('out', 'shots'));
const settleMs = Number(flag('wait', 2200));
const only = flag('only', null);
const lang = flag('lang', null);
const file = resolve(target);

mkdirSync(outDir, { recursive: true });

/* ---------- servidor local estático (Vercel publica el repo entero) ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};
function startServer(rootDir) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let p = decodeURIComponent(url.pathname);
      if (p.endsWith('/')) p += 'index.html';
      const target = join(rootDir, p);
      if (!target.startsWith(rootDir)) { res.writeHead(403); return res.end(); }
      const data = await readFile(target);
      res.writeHead(200, { 'content-type': MIME[extname(target)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  });
  return new Promise((res) => server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port })));
}

/* ---------- utilidades ---------- */
const exec = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
};
const which = (bin) => (bin.includes('/') && existsSync(bin) ? bin : exec('which', [bin])?.trim() || null);

function findChrome() {
  const candidates = [process.env.CHROME_PATH, 'chromium-browser', 'chromium', 'headless_shell', 'google-chrome', 'google-chrome-stable'].filter(Boolean);
  for (const c of candidates) {
    const p = which(c);
    if (p) return p;
  }
  return null;
}

function srgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
}
function luminance(hex) {
  const [r, g, b] = srgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- cliente CDP mínimo ---------- */
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
  }
  async open() {
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', () => rej(new Error('No se pudo abrir el WebSocket de depuración')), { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else {
        this.listeners.forEach((fn) => fn(msg));
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify(payload));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          rej(new Error('Tiempo agotado en ' + method));
        }
      }, 30000);
    });
  }
  on(fn) {
    this.listeners.push(fn);
  }
  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

/* ---------- lanzamiento de Chromium ---------- */
/* En Termux el proceso "network service" de Chromium no puede enlazar
   libtermux-exec.so en su namespace, así que hay que forzar single-process. */
const FLAG_SETS = [
  ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--single-process', '--no-zygote'],
  ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--single-process', '--no-zygote'],
  ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
];

async function fetchJson(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch { /* reintento */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

async function launch(chrome) {
  let lastError = 'desconocido';
  for (const flags of FLAG_SETS) {
    const userDataDir = mkdtempSync(join(tmpdir(), 'sdn-qa-'));
    const port = 9400 + Math.floor(Math.random() * 400);
    const proc = spawn(chrome, [...flags, '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', `--remote-debugging-port=${port}`, `--user-data-dir=${userDataDir}`, 'about:blank'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('exit', (code) => { lastError = `Chromium salió con código ${code}: ${stderr.split('\n').slice(-3).join(' ')}`; });
    const version = await fetchJson(`http://127.0.0.1:${port}/json/version`);
    if (version && version.webSocketDebuggerUrl) {
      return { proc, wsUrl: version.webSocketDebuggerUrl, userDataDir };
    }
    try { proc.kill('SIGKILL'); } catch { /* ignore */ }
    rmSync(userDataDir, { recursive: true, force: true });
  }
  throw new Error('No se pudo arrancar Chromium headless. ' + lastError);
}

/* ---------- QA en la página ---------- */
const QA_JS = `(() => {
  const vw = document.documentElement.clientWidth;
  const wide = [...document.querySelectorAll('body *')].filter(function(e){
    const r = e.getBoundingClientRect();
    return r.right > vw + 1 && getComputedStyle(e).position !== 'fixed';
  }).slice(0,6).map(function(e){
    const r = e.getBoundingClientRect();
    return e.tagName.toLowerCase() + '.' + String(e.className || '').split(' ')[0] + ' right=' + Math.round(r.right) + ' w=' + Math.round(r.width);
  });
  const interactive = [...document.querySelectorAll('a[href],button,input,select,textarea,[role="button"]')];
  const small = interactive.filter(function(e){
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (e.closest('.nav,.legal-links,.colophon-bottom,.cookie,.skip')) return false;
    return r.height < 24;
  }).slice(0,10).map(function(e){
    const r = e.getBoundingClientRect();
    return e.tagName.toLowerCase() + '.' + String(e.className || '').split(' ')[0] + ' ' + Math.round(r.width) + 'x' + Math.round(r.height);
  });
  const comfy = interactive.filter(function(e){
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (e.closest('.nav,.legal-links,.colophon-bottom,.cookie,.skip')) return false;
    return r.height >= 24 && r.height < 44;
  }).slice(0,10).map(function(e){
    const r = e.getBoundingClientRect();
    return e.tagName.toLowerCase() + '.' + String(e.className || '').split(' ')[0] + ' ' + Math.round(r.width) + 'x' + Math.round(r.height);
  });
  const fonts = [...document.fonts].filter(function(f){return f.status === 'loaded'}).map(function(f){return f.family.replace(/"/g,'')});
  const h1 = document.querySelector('h1');
  const hidden = [...document.querySelectorAll('.reveal')].filter(function(e){return parseFloat(getComputedStyle(e).opacity) < 0.99}).length;
  const broken = [...document.images].filter(function(i){return i.complete && i.naturalWidth === 0}).map(function(i){return i.src});
  const fixedNav = [...document.querySelectorAll('.masthead,.nav,.brand')].filter(function(e){return getComputedStyle(e).position === 'fixed'}).length;
  const presses = [...document.querySelectorAll('[aria-pressed]')].map(function(b){return b.getAttribute('data-cut') + '=' + b.getAttribute('aria-pressed')});
  return {
    title: document.title,
    scrollWidth: document.documentElement.scrollWidth,
    viewport: vw,
    horizontalOverflow: document.documentElement.scrollWidth > vw + 1,
    overflowingElements: wide,
    fontsLoaded: [...new Set(fonts)],
    h1: h1 ? {text: h1.innerText.replace(/\\s+/g,' ').trim(), fontSize: getComputedStyle(h1).fontSize, font: getComputedStyle(h1).fontFamily, color: getComputedStyle(h1).color} : null,
    smallTapTargets: small,
    targetSizeComfy: comfy,
    hiddenRevealBlocks: hidden,
    brokenImages: broken,
    fixedNav: fixedNav,
    cutButtons: presses,
    pageHeight: document.documentElement.scrollHeight
  };
})()`;

/* ---------- análisis estático del fichero ---------- */
const AI_RULES = [
  [/linear-gradient/i, 'degradado lineal'],
  [/radial-gradient/i, 'degradado radial'],
  [/backdrop-filter/i, 'glassmorphism'],
  [/blur\(/i, 'desenfoque CSS'],
  [/box-shadow/i, 'sombra dura'],
  [/border-radius:\s*9{2,}/i, 'píldora'],
  [/\binfinite\b/i, 'animación en bucle'],
  [/transform:\s*scale/i, 'escala en hover'],
  [/\bLorem\b/i, 'texto de relleno'],
  [/Your tagline/i, 'texto de relleno'],
  [/Feature\s*\d/i, 'texto de relleno'],
  [/\bplaceholder\b/i, 'texto de relleno'],
  [/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u, 'emoji'],
];

function dialogTexts(src) {
  const out = {};
  const re = /<dialog id="([^"]+)"[^>]*>([\s\S]*?)<\/dialog>/g;
  let m;
  while ((m = re.exec(src))) out[m[1]] = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return out;
}

function staticChecks() {
  const src = readFileSync(file, 'utf8');
  const smells = [];
  for (const [re, why] of AI_RULES) {
    const m = src.match(re);
    if (m) {
      smells.push({ regla: String(re), motivo: why, linea: src.slice(0, m.index).split('\n').length, fragmento: m[0] });
    }
  }
  const tokens = {};
  const root = src.match(/:root\{([\s\S]*?)\n\}/);
  if (root) {
    for (const m of root[1].matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]{3,8})/gi)) tokens[m[1]] = m[2].slice(0, 7);
  }
  const pairs = [
    ['body', 'paper', 4.5],
    ['muted', 'paper', 4.5],
    ['muted', 'paper-2', 4.5],
    ['muted', 'paper-3', 4.5],
    ['body', 'surface-low', 4.5],
    ['muted', 'surface-low', 4.5],
    ['blue', 'paper', 4.5],
    ['blue', 'surface-low', 4.5],
    ['tomato-deep', 'paper', 4.5],
    ['tomato', 'paper', 3],
    ['paper', 'ink', 4.5],
    ['ink', 'paper-3', 4.5],
  ];
  const contrastChecks = pairs.map(([fg, bg, min]) => {
    const a = tokens[fg], b = tokens[bg];
    if (!a || !b) return { par: `${fg} sobre ${bg}`, resultado: 'sin definir' };
    const ratio = Number(contrast(a, b).toFixed(2));
    return { par: `${fg} (${a}) sobre ${bg} (${b})`, ratio, minimo: min, resultado: ratio >= min ? 'ok' : 'FALLA' };
  });
  const extra = [
    ['#a9a49a', '#171713', 4.5, 'rótulos mono sobre tinta'],
    ['#e6e1d6', '#171713', 4.5, 'texto del colofón'],
    ['#c8c2b6', '#171713', 4.5, 'texto secundario del colofón'],
  ];
  for (const [a, b, min, label] of extra) {
    const ratio = Number(contrast(a, b).toFixed(2));
    contrastChecks.push({ par: label, ratio, minimo: min, resultado: ratio >= min ? 'ok' : 'FALLA' });
  }
  const jsClass = /document\.documentElement\.classList\.add\('js'\)/.test(src);
  const revealGated = /\.js \.reveal\{opacity:0/.test(src);
  const head = src.slice(0, src.indexOf('</head>'));
  const jsInHead = /classList\.add\('js'\)/.test(head);
  const legalNow = dialogTexts(src);
  const base = exec('git', ['show', 'main:src/index.html']);
  const legalBase = base ? dialogTexts(base) : null;
  const legal = Object.keys(legalNow).map((k) => ({
    dialogo: k,
    estado: !legalBase ? 'sin referencia' : legalBase[k] === legalNow[k] ? 'idéntico' : 'MODIFICADO',
  }));
  /* la copia de la raíz debe ser byte-idéntica: es la que se sirve en "/" */
  const rootCopy = resolve(dirname(file), '..', 'index.html');
  let raiz = 'no existe';
  if (existsSync(rootCopy)) {
    raiz = readFileSync(rootCopy, 'utf8') === src ? 'idéntica' : 'DESINCRONIZADA';
  }
  return {
    smells,
    contrastChecks,
    revealGatedOnJs: jsClass && revealGated && jsInHead,
    legal,
    raiz,
    bytes: Buffer.byteLength(src),
  };
}

/* ---------- ejecución ---------- */
const report = { archivo: file, generadoEn: new Date().toISOString() };
let exitCode = 0;
let httpServer = null;

try {
  const repoRoot = resolve(dirname(file), '..');
  const served = await startServer(repoRoot);
  httpServer = served.server;
  const url = `http://127.0.0.1:${served.port}/${file.startsWith(repoRoot) ? file.slice(repoRoot.length + 1) : file}`;
  report.url = url;
  const chrome = findChrome();
  if (!chrome) {
    console.error('No encuentro Chromium. Instálalo con:  pkg install chromium');
    process.exit(2);
  }
  report.chromium = chrome;
  const { proc, wsUrl, userDataDir } = await launch(chrome);
  const cdp = new CDP(wsUrl);
  await cdp.open();

  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

  const consoleErrors = [];
  const failedRequests = [];
  const externalHosts = new Set();
  const requestUrls = new Map();
  cdp.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    const p = msg.params || {};
    if (msg.method === 'Runtime.consoleAPICalled' && p.type === 'error') {
      consoleErrors.push((p.args || []).map((a) => a.value || a.description || '').join(' ').slice(0, 200));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(String(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '').slice(0, 200));
    }
    if (msg.method === 'Network.requestWillBeSent') requestUrls.set(p.requestId, p.request?.url || '');
    if (msg.method === 'Network.loadingFailed') {
      failedRequests.push(`${p.type} ${p.errorText} ${requestUrls.get(p.requestId) || ''}`.trim());
    }
    if (msg.method === 'Network.responseReceived' && p.response && p.response.status >= 400) {
      failedRequests.push(`${p.response.status} ${p.response.url.slice(0, 120)}`);
    }
    if (msg.method === 'Network.requestWillBeSent' && /^https?:/.test(p.request?.url || '')) {
      const host = new URL(p.request.url).host;
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) externalHosts.add(host);
    }
  });

  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Network.enable', {}, sessionId);

  const loadOnce = () =>
    new Promise((res) => {
      const timer = setTimeout(res, 15000);
      const fn = (msg) => {
        if (msg.sessionId === sessionId && msg.method === 'Page.loadEventFired') {
          clearTimeout(timer);
          cdp.listeners.splice(cdp.listeners.indexOf(fn), 1);
          res();
        }
      };
      cdp.on(fn);
    });

  const shot = async (name, full = false) => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full }, sessionId);
    const path = join(outDir, name + '.png');
    writeFileSync(path, Buffer.from(data, 'base64'));
    return path;
  };

  const views = [
    { name: 'desktop', width: 1440, height: 900, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ].filter((v) => !only || v.name === only);

  report.vistas = {};
  for (const view of views) {
    await cdp.send(
      'Emulation.setDeviceMetricsOverride',
      { width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile },
      sessionId
    );
    const loaded = loadOnce();
    await cdp.send('Page.navigate', { url }, sessionId);
    await loaded;
    if (view.name === 'desktop') {
      await new Promise((r) => setTimeout(r, 350));
      await shot('desktop-early');
    }
    await new Promise((r) => setTimeout(r, settleMs));
    if (lang) {
      await cdp.send('Runtime.evaluate', { expression: `document.querySelector('[data-lang="${lang}"]').click()` }, sessionId);
      await new Promise((r) => setTimeout(r, 400));
    }
    const path = await shot(lang ? `${view.name}-${lang}` : view.name);
    const qa = await cdp.send('Runtime.evaluate', { expression: QA_JS, returnByValue: true }, sessionId);
    // scroll paso a paso para disparar los reveals y comprobar que nada queda oculto
    await cdp.send('Runtime.evaluate', { expression: 'window.__qaScroll=async()=>{const h=document.body.scrollHeight;for(let y=0;y<=h;y+=Math.round(window.innerHeight*0.6)){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}window.scrollTo(0,h);await new Promise(r=>setTimeout(r,400))}', awaitPromise: true }, sessionId);
    await cdp.send('Runtime.evaluate', { expression: 'window.__qaScroll()', awaitPromise: true }, sessionId);
    await new Promise((r) => setTimeout(r, 700));
    const qaAfter = await cdp.send('Runtime.evaluate', { expression: QA_JS, returnByValue: true }, sessionId);
    await cdp.send('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' }, sessionId);
    if (argv.includes('--full')) await shot(view.name + '-full', true);
    report.vistas[view.name] = {
      ...qa.result.value,
      bloquesOcultosTrasScroll: qaAfter.result.value.hiddenRevealBlocks,
      captura: path,
    };
  }

  /* ---------- pruebas funcionales ---------- */
  const interacciones = {};
  const evalValue = async (expression) => {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    return r.result.value;
  };
  await evalValue("document.querySelector('[data-cut=\"classic\"]').click()");
  await new Promise((r) => setTimeout(r, 600));
  interacciones.tallat = JSON.parse(
    await evalValue(
      "JSON.stringify({estats:[...document.querySelectorAll('[data-cut][aria-pressed]')].map(b=>b.dataset.cut+'='+b.getAttribute('aria-pressed')),nota:document.getElementById('cutNote').textContent,roma:getComputedStyle(document.getElementById('cutRoma')).opacity,classic:getComputedStyle(document.getElementById('cutClassic')).opacity})"
    )
  );
  await evalValue("document.querySelector('[data-cut=\"roma\"]').click()");
  await new Promise((r) => setTimeout(r, 400));
  /* pestanyes de la carta i de les reserves */
  await evalValue("document.getElementById('tab-especials').click()");
  await new Promise((r) => setTimeout(r, 250));
  interacciones.pestanyaCarta = JSON.parse(await evalValue(
    "JSON.stringify({especials:!document.getElementById('panel-especials').hidden,classiques:document.getElementById('panel-classiques').hidden,selected:document.getElementById('tab-especials').getAttribute('aria-selected')})"
  ));
  await evalValue("document.getElementById('tab-classiques').click()");
  await evalValue("document.getElementById('tab-llevar').click()");
  await new Promise((r) => setTimeout(r, 250));
  interacciones.pestanyaReserves = JSON.parse(await evalValue(
    "JSON.stringify({llevar:!document.getElementById('panel-llevar').hidden,mesa:document.getElementById('panel-mesa').hidden})"
  ));
  await evalValue("document.getElementById('tab-mesa').click()");
  /* canvi d'idioma */
  await evalValue("document.querySelector('[data-lang=\"en\"]').click()");
  await new Promise((r) => setTimeout(r, 250));
  interacciones.idioma = JSON.parse(
    await evalValue(
      "JSON.stringify({lang:document.documentElement.lang,titular:document.querySelector('h1').innerText.replace(/\\s+/g,' ').trim(),preu:document.querySelector('.menu-price').textContent,mailto:(document.querySelector('[data-mail=\"mesa\"]').href||'').slice(0,60)})"
    )
  );
  await evalValue("document.querySelector('[data-lang=\"ca\"]').click()");
  await new Promise((r) => setTimeout(r, 200));
  interacciones.idiomaTornat = await evalValue("document.documentElement.lang");
  await evalValue("document.querySelector('[data-legal=\"legal\"]').click()");
  interacciones.dialogoLegal = await evalValue("String(document.getElementById('legal').open)");
  await evalValue("document.getElementById('legal').close()");
  await evalValue("document.getElementById('cookieOk').click()");
  interacciones.cookies = JSON.parse(
    await evalValue("JSON.stringify({ocult:document.getElementById('cookie').hidden,guardat:localStorage.getItem('sdn-cookie-info')})")
  );
  report.interacciones = interacciones;

  report.consola = consoleErrors;
  report.peticionesFallidas = failedRequests;
  report.hostsExternos = [...externalHosts];
  report.estatico = staticChecks();

  const problemas = [];
  if (consoleErrors.length) problemas.push('errores de consola');
  if (failedRequests.length) problemas.push('peticiones fallidas');
  if (externalHosts.size) problemas.push('hosts externos: ' + [...externalHosts].join(', '));
  for (const v of Object.values(report.vistas)) {
    if (v.horizontalOverflow) problemas.push('desbordamiento horizontal en ' + v.viewport + 'px');
    if (v.brokenImages.length) problemas.push('imágenes rotas');
    if (v.smallTapTargets.length) problemas.push('targets táctiles pequeños: ' + v.smallTapTargets.join(', '));
    if (v.bloquesOcultosTrasScroll) problemas.push(v.bloquesOcultosTrasScroll + ' bloque(s) .reveal siguen ocultos');
    if (v.fixedNav) problemas.push('navegación fija (no debería)');
    const fonts = v.fontsLoaded.join('|');
    if (!fonts.includes('Bodoni Moda') || !fonts.includes('IBM Plex Mono')) problemas.push('tipografías no cargadas en ' + v.viewport + 'px: ' + fonts);
  }
  if (report.estatico.smells.length) problemas.push('linter anti-IA: ' + report.estatico.smells.map((s) => s.motivo).join(', '));
  const contrastFail = report.estatico.contrastChecks.filter((c) => c.resultado === 'FALLA');
  if (contrastFail.length) problemas.push('contraste: ' + contrastFail.map((c) => c.par).join(', '));
  const legalChanged = report.estatico.legal.filter((l) => l.estado === 'MODIFICADO');
  if (legalChanged.length) problemas.push('textos legales modificados: ' + legalChanged.map((l) => l.dialogo).join(', '));
  if (report.estatico.raiz === 'DESINCRONIZADA') problemas.push('el index.html de la raíz no coincide con src/index.html (se sirve en "/")');
  if (report.estatico.raiz === 'no existe') problemas.push('falta el index.html de la raíz (Vercel sirve el repo entero)');
  if (!report.estatico.revealGatedOnJs) problemas.push('los .reveal no están condicionados a html.js (la página quedaría en blanco sin JS)');
  if (report.interacciones) {
    const t = report.interacciones.tallat;
    if (!t || t.estats.join(',') !== 'roma=false,classic=true') problemas.push('el conmutador de tallat no cambia el estado aria-pressed');
    if (!t || Number(t.roma) > 0.05) problemas.push('el grupo de línies del tallat romà sigue visible tras cambiar');
    if (!t || Number(t.classic) < 0.95) problemas.push('el grupo de línies del tallat clàssic no se muestra tras cambiar');
    if (report.interacciones.dialogoLegal !== 'true') problemas.push('el diàleg legal no se abre');
    if (!report.interacciones.cookies.ocult || report.interacciones.cookies.guardat !== '1') problemas.push('el avís de cookies no s\'amaga ni es desa l\'emmagatzematge');
    if (report.interacciones.pestanyaCarta && !(report.interacciones.pestanyaCarta.especials && report.interacciones.pestanyaCarta.classiques)) problemas.push('les pestanyes de la carta no canvien de panell');
    if (report.interacciones.pestanyaReserves && !(report.interacciones.pestanyaReserves.llevar && report.interacciones.pestanyaReserves.mesa)) problemas.push('les pestanyes de reserves no canvien de panell');
    const idi = report.interacciones.idioma;
    if (idi && (idi.lang !== 'en' || !/good pizza/i.test(idi.titular) || !/€/.test(idi.preu) || !/^mailto:/.test(idi.mailto))) problemas.push('el canvi d\'idioma no aplica els textos');
    if (report.interacciones.idiomaTornat !== 'ca') problemas.push('no es pot tornar al català');
  }

  report.problemas = problemas;
  exitCode = problemas.length ? 1 : 0;

  cdp.close();
  proc.kill('SIGKILL');
  rmSync(userDataDir, { recursive: true, force: true });
  if (httpServer) httpServer.close();
} catch (err) {
  report.error = String(err && err.stack ? err.stack : err);
  exitCode = 2;
}

console.log(JSON.stringify(report, null, 2));
console.log('\nCapturas en ' + outDir);
if (report.problemas && report.problemas.length) {
  console.log('\nPROBLEMAS:\n- ' + report.problemas.join('\n- '));
} else if (!report.error) {
  console.log('\nSin problemas.');
}
process.exit(exitCode);
