# Llanteria RAPD (Android 7.0 o superior)

## Compilar con GitHub Actions
1. Crea un repositorio **privado** (el proyecto incluye la llave de firma).
2. Sube el contenido de esta carpeta a la raíz, incluida la carpeta oculta `.github`.
3. Pestaña **Actions** > *Compilar APK* > *Run workflow* (también corre con cada push).
4. Al terminar, descarga el artefacto `LlanteriaRAPD-apk`.

Si la web de GitHub no sube `.github`: *Add file > Create new file*, escribe
`.github/workflows/build.yml` y pega el contenido.

## Uso
- PIN inicial: **1406** (cámbialo en Configuración).
- Guarda `keystore/rapd.jks`: permite actualizar la app sin desinstalar ni perder datos.
- Los datos viven en el teléfono. Desinstalar la app los borra; exporta los informes a Excel.
- Impresora: térmica ESC/POS en la misma red Wi-Fi, puerto 9100.
- TOTAL NETO del Excel = ingresos - gastos - adelantos (no incluye la base).
