# Sol de Nit — web de bienvenida

Web estática publicada en Vercel: https://sol-de-nit-welcome.vercel.app

> [!WARNING]
> **Este README describe la versión anterior** (la *carta técnica impresa*). La versión
> actual es otro diseño, mucho más simple. Ver [Estado actual](#estado-actual) para lo
> vigente; lo que sigue se conserva como especificación de la versión anterior.

## Estado actual

- **Fuente única**: `índex.html` (en la raíz, **con tilde en la `í`**). Un solo fichero,
  sin build. Vercel lo sirve gracias al rewrite de `vercel.json` (ver [Vercel](#vercel)).
- **Dos versiones**:
  - `índex.html` — **móvil** (una columna, titular a 44 px).
  - `índex-web.html` — **web** (nav superior, rejilla de 12 columnas, titular a 64 px).
  `vercel.json` sirve la móvil a quien llega con `User-Agent` de móvil y la web al resto.
  Rutas fijas para revisar cada una: `/m` (móvil) y `/w` (web).
- **Diseño**: rediseño móvil a una columna, Tailwind por CDN (`cdn.tailwindcss.com`),
  tipografías por `fonts.googleapis.com`.
- **Idiomas**: selector CAT / ES / FR / EN en la cabecera, con diccionario i18n completo
  (18 claves para los cuatro idiomas). Aviso: al cambiar de idioma **no se actualiza
  `document.lang`**, que se queda en `es`.
- **Tipografía**: titulares en **Playfair Display** (didone moderno, trazo firme y
  x-alta grande, legible a 34-44 px), cuerpo en **Bodoni Moda** con su corte de texto
  (`opsz 11`) y etiquetas/precios en **IBM Plex Mono**. Antes los titulares usaban
  Bodoni Moda en `opsz 96`, cuyo filete fino no llega a dibujarse a 34 px.
- **Secciones**: hero, "Nuestra carta" (con precios), terraza, "Reserva o pide para
  llevar", pie.
- **Pendiente o roto en la versión actual**:
  - **Las 4 imágenes no cargan**: apuntan a `lh3.googleusercontent.com` (URLs privadas de
    Google Photos) que redirigen a la **página de login de Google** (~900 KB de HTML por
    imagen). Hay que bajar los originales al repositorio.
  - **Sin textos legales** (aviso legal, privacidad, cookies) ni aviso de cookies: la
    versión anterior sí los tenía y eran intocables.
  - **Sin JSON-LD ni `og:image`** (no hay `src/og.png`).
  - `src/fonts/` (Bodoni Moda + IBM Plex Mono, OFL) está en el repositorio pero **no se
    usa**: la página pide las tipografías a Google Fonts.
  - `scripts/qa.mjs` se eliminó: **no hay QA local**.

## Qué es hoy (versión anterior)

La web se rehizo como **una carta técnica impresa** sobre la pizza romana: papel,
tinta, filetes de 1 px, notas al margen en monoespaciada y una **lámina dibujada a
dos tintas** de la pizza con el **tallat romà** interactivo (ocho talls en quadrants,
conmutable con el corte clásico). Nada de píldoras flotantes, ni cristal, ni degradados,
ni animaciones en bucle: el movimiento se reduce a un trazado de líneas, una aparición
por opacidad y la conmutación del corte.

La identidad se mantiene: mismo nombre, mismos colores de marca y **textos legales
idénticos** (el QA lo comprueba contra `main`).

Hojas (cada una es una "página" del impreso, con su folio): la massa, **la carta** (con
precios), la nit, la terrassa, **reservas** y dónde estamos.

- Fuente completa de la web: `src/index.html` — *ya no existe; ahora es `índex.html`*.
- Skill de diseño: `.claude/skills/motionsites-web-builder/`.
- QA local: `scripts/qa.mjs` — *ya no existe*.
- Tipografías auto-alojadas: `src/fonts/` (Bodoni Moda + IBM Plex Mono, OFL).

## Idiomas

Selector CAT / ES / FR / EN en la cabecera (subrayado en rojo el activo). Todo el
contenido editorial está traducido: navegación, hero, las siete hojas, la carta
completa con sus precios, horarios, terraza, reservas y colofón. `document.lang` se
actualiza con el idioma.

**Los textos legales (aviso legal, privacidad, cookies) y el aviso de cookies se
mantienen solo en catalán**, que es el idioma de la empresa y el que exige la
legislación aplicable. Si el cliente quiere las tres versiones legales en los cuatro
idiomas, hay que traducirlas **y validarlas con un asesor**: traducirlas
automáticamente un documento legal es un riesgo, no un ahorro.

## Sistema

| | |
|---|---|
| Papel | `#fbf8f1` (fondo), `#f5f1e8` (superficie de la carta), `#f3ecdd` (masa), `#fdf9f0` (queso) |
| Tinta | `#171713` (titulares, filetes), `#2f2e29` (texto), `#55534b` (rótulos mono) |
| Rojo | `#d84a32` (tinta roja, solo en elementos grandes), `#b53c27` (texto rojo pequeño, 5.44:1) |
| Verde | `#5f6640` (alfàbrega y líneas de construcción) |
| Azul | `#00345f` (tinta secundaria: precios, teléfonos, contacto) |
| Filetes | `rgba(23,23,19,.14)`, variante `#d5cfc2` |
| Tipografía | Bodoni Moda variable (`opsz` 96 en display, 11 en texto) + IBM Plex Mono 400/500 |
| Rejilla | 12 columnas, 1180 px, gutter 24 px, notas al margen y folios `01/07` |

**Prohibido** (lo vigilaba `scripts/qa.mjs`, linter anti-IA, ya eliminado): `linear-gradient`,
`radial-gradient`, `backdrop-filter`, `blur()`, `box-shadow`, píldoras
(`border-radius: 99px`), animaciones `infinite`, `transform: scale` en hover, emojis
y textos de relleno. Si hay una razón para romper una regla, se documenta aquí.

## Verificación (versión anterior)

> El script `scripts/qa.mjs` ya no está en el repositorio: estos comandos no funcionan.

```bash
pkg install chromium -y          # navegador para el QA (en Termux, sin repo x11 no arranca)
node scripts/qa.mjs src/index.html --out shots/ --full
node scripts/qa.mjs src/index.html --out shots/ --lang en   # captura en inglés
```

El QA comprueba y falla con código de salida ≠ 0 si algo no cuadra: errores de consola,
peticiones fallidas, desbordamiento horizontal, tipografías no cargadas, targets táctiles
< 24 px, bloques ocultos tras hacer scroll, hosts externos, contraste WCAG de los tokens,
textos legales distintos de `main`, y las interacciones (tallat, pestañas de carta y
reservas, cambio de idioma, diàleg legal, aviso de cookies). Las capturas se guardan en
`shots/` (no se versionan).

## Datos pendientes del propietario

La carta, los horarios, los teléfonos y el Instagram ya están publicados (los aporta
el cliente). Queda pendiente:

1. **Dirección: hay dos y no coinciden.** El aviso legal (texto vigente, intocable)
   dice **C/ Selva de Mar, 13, 17489 El Port de la Selva**; el diseño nuevo dice
   **Carrer de Sant Esteve, 11, La Selva de Mar**. En la web se publica la del aviso
   legal. **Hay que reconciliarlo antes de publicar.**
2. **Fotos.** Las del diseño eran URLs privadas de Google Photos: devuelven
   "Sign in - Google Accounts" a cualquier visitante (1 MB de HTML por imagen), así que
   no se han integrado. Cuando el cliente mande los originales, se dejan en
   `src/img/` y se enlazan con `<img loading="lazy" alt="…">`.
3. **Imagen social** (`og:image`): hoy no hay `src/og.png`.
4. **Reservas.** Ahora se piden por teléfono o correo (`mailto` con asunto y cuerpo
   prellenados); **no hay formulario** porque no hay backend y el aviso de privacidad
   dice que el web no recoge datos. Un formulario real exigiría backend **y** actualizar
   el texto de privacidad.

## Desarrollo (versión anterior)

- `src/index.html` — página completa: `<head>` con SEO/OG/JSON-LD, hero, siete hojas
  (`massa`, `carta`, `nit`, `terraza`, `reservas`, `sede`), colofón, diàlegs legales,
  franja de cookies, barra de acción móvil y el diccionario CA/ES/FR/EN.
- `src/fonts/` — woff2 subconjunto `latin` de Bodoni Moda e IBM Plex Mono, con sus
  licencias OFL (`OFL-*.txt`). Se auto-alojan para no llamar a terceros: la web no
  activa cookies ni analítica y no debe enviar peticiones a terceros.
- `scripts/qa.mjs` — QA + capturas (ya no está en el repositorio).
- `.gitignore` — ignora `shots/`, `*.log` y `.vercel`.

## MotionSites

Skill original: https://github.com/Motionsites-AI/claude-skill
Se ha incorporado la skill, sus instrucciones, 16 ejemplos de diseño, referencias de
técnicas y el script de revisión. Los siete archivos gráficos de contact sheets del
repositorio original no se han copiado todavía; el resto del material textual sí.

Las instrucciones, referencias y scripts de MotionSites se distribuyen bajo MIT. Los
ejemplos y recursos multimedia conservan los derechos indicados por MotionSites;
consultar `.claude/skills/motionsites-web-builder/LICENSE`.

## Vercel

Proyecto `davidlopezgs-projects/sol-de-nit-welcome` (id `prj_KCdPp2fYV7w1UvwqxcYUiQ7XCONy`).

- **Preset**: `Other`, Root Directory `.`, Output Directory `.` (no hay `public/`), sin
  build command ni `package.json`: Vercel sirve el repositorio tal cual.
- **Git**: conectado a `davidlopezg/sol-de-nit-welcome`, Production Branch `main`.
  Cada push a `main` despliega a producción automáticamente.
- **Punto de entrada**: Vercel solo sirve `index.html` como índice de directorio. Como la
  fuente se llama `índex.html` (con tilde), la raíz devolvía **404** hasta que se añadió
  `vercel.json`:

  ```json
  {
    "rewrites": [
      { "source": "/",
        "has": [{ "type": "header", "key": "User-Agent", "value": ".*Mobile.*" }],
        "destination": "/índex.html" },
      { "source": "/", "destination": "/índex-web.html" },
      { "source": "/m", "destination": "/índex.html" },
      { "source": "/w", "destination": "/índex-web.html" }
    ]
  }
  ```

  Notas:
  - `type: "browser"` **no existe** en `vercel.json` (solo en middleware de Next.js): se
    emula con una condición de cabecera.
  - El valor de `has` es una **regex de coincidencia completa**: `"Mobile"` no casa,
    `".*Mobile.*"` sí.
  - Así la fuente sigue siendo una por versión (nada de `index.html` duplicado en la
    raíz) y la web responde en `https://sol-de-nit-welcome.vercel.app/`.
  - `/m` y `/w` fuerzan cada versión, útil para revisar la web en el móvil.
- **Comprobar un despliegue**:
  ```bash
  vercel ls sol-de-nit-welcome
  vercel inspect <deployment-url>
  curl -sS https://sol-de-nit-welcome.vercel.app/ | sha256sum   # debe coincidir con el repo
  ```
