# SATP-BA: Sistema de Alerta Temprana Pluviométrica y Eólica (Provincia de Buenos Aires)

Sistema de Información Geográfica (GIS) y Gestión del Riesgo de Desastres (GRD) para el monitoreo en tiempo real de precipitaciones y ráfagas de viento (últimas 24h/48h y pronósticos a 24h, 48h y 72h) en los **135 Municipios de la Provincia de Buenos Aires**, listo para funcionar directamente en **GitHub Pages** sin servidores ni claves API.

---

## Características Principales

- **135 Municipios de PBA en Tiempo Real:** Consulta directa al API público de **Open-Meteo** (lluvia horaria y ráfagas de viento a 10m) sin necesidad de backend ni API keys.
- **Mapa GIS Vectorial Autónomo (Sin OpenStreetMap):** Renderizado SVG local con silueta de la Provincia de Buenos Aires, Cuenca del Río Salado, zoom, paneo y buscador instantáneo de los 135 partidos.
- **Fusión Híbrida (`REPORTE LOCAL` + `OPEN-METEO`):** Carga masiva por planilla Excel (`.xlsx`, `.xls`, `.csv`) o edición individual de pluviómetros/anemómetros municipales, con **caducidad automática a las 24 horas**.
- **Matriz Integrada Lluvia + Viento:** Semaforización automática (**Verde / Amarillo / Naranja / Rojo**) identificando el factor disparador (`PLUVIOMÉTRICO`, `EÓLICO (VIENTO)` o `COMBINADO`).
- **Informe Ejecutivo Provincial:** Exportación en HTML/PDF imprimible A4, planilla `.CSV` de los 135 partidos y resumen ejecutivo para WhatsApp/Telegram.

---

## Despliegue Directo en GitHub Pages (Automático)

El repositorio ya incluye el flujo automatizado `.github/workflows/deploy.yml` y rutas relativas (`base: './'`) en Vite:

1. Subí o sincronizá este proyecto a tu repositorio en GitHub.
2. En tu repositorio de GitHub, andá a **Settings → Pages**.
3. En **Build and deployment → Source**, seleccioná **GitHub Actions**.
4. Cada cambio en la rama `main` (o `master`) compilará y publicará automáticamente el sistema en:
   `https://<tu-usuario>.github.io/<tu-repositorio>/`

---

## Ejecución Local (Desarrollo)

```bash
npm install
npm run dev
```

Para generar la versión de producción estática (`dist/`):

```bash
npm run build
npm run preview
```
