# Sol de Nit — web de bienvenida

Web estática publicada en Vercel: https://sol-de-nit-welcome.vercel.app

## Qué es hoy

La web se rehizo como **una carta técnica impresa** sobre la pizza romana: papel,
tinta, filetes de 1 px, notas al margen en monoespaciada y una **lámina dibujada a
dos tintas** de la pizza con el **tallat romà** interactivo (ocho talls en quadrants,
conmutable con el corte clásico). Nada de píldoras flotantes, ni cristal, ni degradados,
ni animaciones en bucle: el movimiento se reduce a un trazado de líneas, una aparición
por opacidad y la conmutación del corte.

La identidad se mantiene: mismo nombre, mismo idioma (catalán), mismos colores de marca
y **textos legales idénticos** (el QA lo comprueba contra `main`).

- Fuente completa de la web: `src/index.html` (un solo fichero, sin build ni dependencias).
- Skill de diseño: `.claude/skills/motionsites-web-builder/`.
- QA local: `scripts/qa.mjs` (Chromium por CDP, sin dependencias).
- Tipografías auto-alojadas: `src/fonts/` (Bodoni Moda + IBM Plex Mono, OFL).

## Sistema

| | |
|---|---|
| Papel | `#fbf8f1` (fondo), `#f3ecdd` (masa), `#fdf9f0` (queso) |
| Tinta | `#171713` (titulares, filetes), `#2f2e29` (texto), `#55534b` (rótulos mono) |
| Rojo | `#d84a32` (tinta roja, solo en elementos grandes), `#b53c27` (texto rojo pequeño, 5.44:1) |
| Verde | `#5f6640` (alfàbrega y líneas de construcción) |
| Filetes | `rgba(23,23,19,.14)` |
| Tipografía | Bodoni Moda variable (`opsz` 96 en display, 11 en texto) + IBM Plex Mono 400/500 |
| Rejilla | 12 columnas, 1180 px, gutter 24 px, notas al margen y folios `01/04` |

**Prohibido** (lo vigila `scripts/qa.mjs`, linter anti-IA): `linear-gradient`,
`radial-gradient`, `backdrop-filter`, `blur()`, `box-shadow`, píldoras
(`border-radius: 99px`), animaciones `infinite`, `transform: scale` en hover, emojis
y textos de relleno. Si hay una razón para romper una regla, se documenta aquí.

## Verificación

```bash
pkg install chromium -y          # navegador para el QA (en Termux, sin repo x11 no arranca)
node scripts/qa.mjs src/index.html --out shots/ --full
```

El QA comprueba y falla con código de salida ≠ 0 si algo no cuadra: errores de consola,
peticiones fallidas, desbordamiento horizontal, tipografías no cargadas, targets táctiles
< 24 px, bloques ocultos tras hacer scroll, hosts externos, contraste WCAG de los tokens,
textos legales distintos de `main`, y las tres interacciones (tallat, diàleg legal,
aviso de cookies). Las capturas se guardan en `shots/` (no se versionan).

## Datos pendientes del propietario

No se inventa nada: la web solo publica lo que está verificado (dirección, email,
razón social, NIF y el estilo de la pizza). Falta que el cliente facilite, si quiere
publicarlo: **teléfono, horario, carta con precios, fotos del local y de la pizza**,
redes sociales y una imagen social (`og:image`, hoy no hay `src/og.png`).

## Desarrollo

- `src/index.html` — página completa: `<head>` con SEO/OG/JSON-LD, hero, cuatro hojas
  (`massa`, `tallat`, `nit`, `sede`), colofón, diàlegs legales y franja de cookies.
- `src/fonts/` — woff2 subconjunto `latin` de Bodoni Moda e IBM Plex Mono, con sus
  licencias OFL (`OFL-*.txt`). Se auto-alojan para no llamar a terceros: la web no
  activa cookies ni analítica y no debe enviar peticiones a terceros.
- `scripts/qa.mjs` — QA + capturas (sustituye a `scripts/shoot.py` del skill, que exige
  Playwright y aquí no hay Chrome de escritorio).
- `.gitignore` — ignora `shots/`.

## MotionSites

Skill original: https://github.com/Motionsites-AI/claude-skill
Se ha incorporado la skill, sus instrucciones, 16 ejemplos de diseño, referencias de
técnicas y el script de revisión. Los siete archivos gráficos de contact sheets del
repositorio original no se han copiado todavía; el resto del material textual sí.

Las instrucciones, referencias y scripts de MotionSites se distribuyen bajo MIT. Los
ejemplos y recursos multimedia conservan los derechos indicados por MotionSites;
consultar `.claude/skills/motionsites-web-builder/LICENSE`.

## Vercel

El proyecto de Vercel existente debe conectarse manualmente a este repositorio desde
**Settings → Git**. No crear un segundo proyecto. Una vez conectado, verificar que
`main` sea la Production Branch y conservar la configuración de build que sirve
`src/index.html` (la producción sirve ese fichero: el sha256 de la URL coincide con el
del repositorio). No hace falta un `index.html` en la raíz: duplicaría la fuente y
podría desincronizarse.
