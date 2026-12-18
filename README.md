# Sol de Nit — web de bienvenida

Web estática publicada en Vercel: https://sol-de-nit-welcome.vercel.app

## Desarrollo
- Fuente completa de la web: `src/index.html` (recuperada del deployment de producción).
- Skill de diseño: `.claude/skills/motionsites-web-builder/`.
- Proyecto Vercel existente: `sol-de-nit-welcome`.
- Rama prevista para producción: `main`.

La web se conserva con su diseño, tipografía y paleta actuales. No se debe cambiar sin indicación expresa.

## MotionSites
Skill original: https://github.com/Motionsites-AI/claude-skill
Se ha incorporado la skill, sus instrucciones, 16 ejemplos de diseño, referencias de técnicas y el script de revisión. Los siete archivos gráficos de contact sheets del repositorio original no se han copiado todavía; el resto del material textual sí.

Las instrucciones, referencias y scripts de MotionSites se distribuyen bajo MIT. Los ejemplos y recursos multimedia conservan los derechos indicados por MotionSites; consultar `.claude/skills/motionsites-web-builder/LICENSE`.

## Vercel
El proyecto de Vercel existente debe conectarse manualmente a este repositorio desde **Settings → Git**. No crear un segundo proyecto. Una vez conectado, verificar que `main` sea la Production Branch y conservar la configuración de build que sirve `src/index.html`.
