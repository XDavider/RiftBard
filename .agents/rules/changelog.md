---
description: Regla obligatoria para mantener actualizado el changelog visible al usuario en RiftBard cada vez que se añade una funcionalidad, corrección o mejora.
---

# Mantenimiento del Changelog (`frontend/src/data/changelog.js`)

Cada vez que desarrolles o modifiques algo en este proyecto (una nueva funcionalidad `feat`, corrección de error `fix`, o mejora visual/rendimiento `improvement`), **DEBES actualizar `frontend/src/data/changelog.js`** antes de dar la tarea por terminada.

## Reglas de formato

1. **Lenguaje para el usuario final (en español):**
   - Escribe descripciones claras y comprensibles para cualquier jugador/usuario de RiftBard.
   - Evita tecnicismos internos (no menciones nombres de archivos, refactors de estado, ni prefijos tipo `chore:` o `feat:`).
   - Ejemplo correcto: `"Importación masiva de cartas desde archivos CSV exportados de Cardmarket."`
   - Ejemplo incorrecto: `"feat: add CardmarketImportModal and CSV parser"`

2. **Tipos de cambio admitidos (`type`):**
   - `'feat'`: Nueva funcionalidad visible para el usuario.
   - `'fix'`: Corrección de un fallo o comportamiento erróneo.
   - `'improvement'`: Mejora visual, de usabilidad o de rendimiento.

3. **Gestión de versión:**
   - Si los cambios pertenecen a la versión en curso (la primera entrada de `CHANGELOG`, que debe coincidir con `"version"` en `frontend/package.json`), añade el ítem dentro de su array `changes` (sin duplicar entradas similares).
   - Si el usuario pide subir de versión (*release*), actualiza `"version"` en `frontend/package.json` y crea una nueva entrada al inicio de `CHANGELOG` en `frontend/src/data/changelog.js` con la fecha (`YYYY-MM-DD`), un `title` breve y la lista de `changes`.
   - `frontend/vite.config.js` lee `__APP_VERSION__` directamente desde `frontend/package.json` para garantizar que local y Vercel muestren siempre la misma versión.
