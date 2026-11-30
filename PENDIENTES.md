# Pendientes

Ítem por incorporar más adelante en la base de datos / Google Sheet del sistema ECA. Origen: base de conocimiento `echavezw/sag-mini` (`PENDIENTES.md`), datos entregados por el usuario el 2026-11-30. **Sin verificar contra fuente oficial/POE.** No implementado: solo registro.

**Qué se pide:** incorporar en alguna parte de la base (por definir: hoja nueva o columnas por tipo de análisis) el cuadro de tipo de muestra mínima y de condiciones ambientales con tiempo mínimo por análisis, para usarlo después en el flujo de cuarentena.

## 1. Tipo de muestra y condiciones ambientales por análisis (CPE)

**Dónde agregar:** resumen al inicio / sección de análisis (área `laboratorios-calidad` y/o `cuarentena-postentrada`; relacionado con `DG_011_SA_MUESTREO-ASINTOMATICO-CPE-V3`).

### 1.1 Tipo de muestra mínima por análisis

| Análisis | Muestra mínima |
|---|---|
| Virus | 10 hojas totalmente expandidas por planta, colectadas de todo el contorno de la planta |
| Virus Vitis | Brote terminal de 30 cm como mínimo, con follaje |
| Viroide | 10 hojas totalmente expandidas por planta, colectadas de todo el contorno de la planta |
| Bacterias | Ramilla que incluya 2 yemas de la madera de la primera temporada, como mínimo |
| *Xylella fastidiosa* | Brote terminal de 20 cm como mínimo, con al menos 4 a 8 hojas desarrolladas |
| *Spiroplasma citri* | Brote terminal de 20 cm como mínimo, con al menos 4 a 8 hojas desarrolladas |
| *Candidatus* Liberibacter | Brote terminal de 20 cm como mínimo, con al menos 4 a 8 hojas desarrolladas |
| Fitoplasma | Brote terminal de 20 cm como mínimo, con follaje |
| Fitoplasma Vitis | Sarmiento lignificado o semilignificado con hojas; se obtiene de la madera basal del brote del año |

### 1.2 Condiciones ambientales y tiempo mínimo en esas condiciones

| Análisis | Temperatura | Humedad relativa | Tiempo mínimo | Observación |
|---|---|---|---|---|
| Normal / Fitoplasma | 30–31 °C | 40–41 % | 4 semanas | — |
| Virus | máx. 25 °C | 40–45 % | 8 semanas | — |
| Hongos | 28 °C | 60 % | 4 semanas | — |
| Bacterias | 30 °C | 70 % | 4 semanas | Si hay análisis de hongos y la planta ya estuvo en condiciones de hongos (28 °C / 60 %), para bacterias el mínimo se reduce a 2 semanas |

### 1.3 Dudas por confirmar con el usuario
### 1.4 Fuente normativa (revisado 2026-11-30)
- **Tipo de muestra (1.1):** coincide con `DG_011` (D-IIT-IMP-PA-011 v03, Muestreo asintomático en CPE predial), en `conocimiento/laboratorios-calidad/normas/DG_011_SA_MUESTREO-ASINTOMATICO-CPE-V3_VERIFICAR.txt`. Verificado por búsqueda de texto; falta contrastar cada fila con el anexo exacto y confirmar vigencia (archivo marcado `VERIFICAR`).
- **Condiciones ambientales y semanas (1.2):** NO están en `DG_011` (búsqueda de "semana", "°", "humedad", "temperatura" sin resultados). Falta cargar el documento de origen (POE, instructivo de cámara/invernadero u otro) en `conocimiento/laboratorios-calidad/normas/` y registrarlo en su `indice.md`.
- **Repos:** la normativa vive en `sag-mini`. `sag-cuarentena` es solo la aplicación (6 HTML) y no contiene normas. Opcional: revisar si sus HTML traen estos valores como lógica (no sería fuente normativa).
