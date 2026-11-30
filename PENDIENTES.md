# Pendientes

## Pago del análisis anterior en hoja de terreno y Análisis
- Mockup: `mockups/mockup_pago_analisis.html` (pendiente de aprobación).
- Regla propuesta: pagado = «Fecha pago análisis» ingresada en análisis anteriores del mismo registro; si hay pendiente, se bloquea la toma de muestra.
- Decidido: columna nueva «Fecha pago análisis» al final de CANONICAL_HEADERS y del Sheet.
- Implementar en hoja de terreno, programación y Análisis (Seguimiento de muestreo).

## Cuadro de muestreo y condiciones ambientales por tipo de análisis
- Incluido en el mockup (pantalla 3). Mínimo de días por tipo ya existe en `MIN_COND` (V:60, H:30, B:30/15, F:30, N:30, E:15).
- Falta definir por tipo: tejido a muestrear, N° de plantas por muestra, temperatura/fotoperiodo y técnica.

## Solicitud de cambio de condiciones no se refleja como «solicitada»
Hallazgos (revisión de código, sin probar con datos reales):
1. `recargar()` (index_v2.html ~5831) reconstruye `anRows` sin `condSolicitada`; el siguiente Guardar escribe '' en `Cond Ambiental Solicitada` (~11333) y borra la marca.
2. `_dedupAnByType` (~6552) no incluye `condSolicitada` en los campos que fusiona.
3. Etapa IV (tabla de análisis) no muestra en ninguna columna que el cambio fue solicitado (solo CCAA est. y CCAA real).
4. Alerta R2 «CCAA vencida sin registrar» (~14378) ignora `Cond Ambiental Solicitada`.
5. Seguimiento solo marca «Solicitada» si la etiqueta guardada coincide con la condición requerida (una sola por fila; la siguiente solicitud la sobrescribe). La bitácora `CambiosCondicionAmbiental` guarda todas pero ninguna vista la lee.
Pendiente: confirmar qué pantalla es «Detalle por cubículo» y corregir.
