# Resultados y archivos

[Inicio](Home.md) · [English](EN-Results.md)

Después de ejecutar, las filas aparecen a la derecha, en **LUCK: Resultados**. No queda ningún archivo en tu disco.

![La tabla de resultados, a la derecha del editor](images/es/results.png)

- **Un enlace por cada sentencia** que devolvió filas. Elígelo para verlas.
- **200 filas cada vez.** Usa **Filas siguientes** y **Filas anteriores**.
- **Los valores largos** se recortan. Deja el ratón sobre uno para leer más.
- **Copiar la tabla** copia todas las filas leídas, con los nombres de las columnas, para pegarlas en una hoja de cálculo.

Una ejecución nueva reemplaza los resultados de la anterior. Si cierras la vista, ejecuta **LUCK: Mostrar resultados de la última ejecución**.

## Resultados parciales

La tabla lee como máximo 10.000 filas de cada sentencia, y dice **resultado parcial** cuando hay más. Cámbialo con el [ajuste](ES-Configuracion-y-atajos.md#ajustes) `luck.maxRows`. El límite protege tu memoria: no hace más ligera la consulta para la base de datos y, sin `ORDER BY`, no dice qué filas llegan primero.

## Números que quedan como texto

Cuando una columna tiene números con demasiados dígitos, o valores que no son números, LUCK la entrega como texto para no perder nada. Una nota debajo de la tabla dice la columna y el motivo.

## Guardar todas las filas

| Tecla | Comando | Qué hace |
|---|---|---|
| `F5` | **LUCK: Guardar la consulta en un archivo** | Guarda la consulta del cursor como CSV en tu carpeta de Descargas, y lo abre |
| `Shift+F5` | **LUCK: Guardar la consulta en un archivo como...** | Pregunta el lugar y el formato: CSV, Parquet o NDJSON |

Las dos ejecutan la consulta, guardan **todas** sus filas, sea cual sea el límite de la tabla, y no las muestran. Un mensaje dice dónde está el archivo, con botones para abrirlo en VS Code o mostrar su carpeta.

- El nombre es la fecha y la hora, como en LUCK: `20260102-030405.csv`. `Shift+F5` lo propone, y puedes cambiarlo.
- `F5` nunca reemplaza un archivo: si el nombre existe, añade un número, como `20260102-030405-2.csv`.
- Con LUCK 1.4.0 o posterior, `F5` abre el archivo con el programa de tu sistema para CSV, normalmente una hoja de cálculo. Un texto que ese programa podría ejecutar como fórmula, como `=1+1`, lleva un `'` delante. `Shift+F5` escribe los valores tal como son y no abre nada.
- El CSV se separa con `;` si el sistema escribe los decimales con coma, y con `,` en otro caso.
- LUCK lee todo el resultado en memoria antes de escribir el archivo, así que uno muy grande necesita memoria suficiente.

---

[← Parámetros](ES-Parametros.md) · [Inicio](Home.md) · [Configuración y atajos →](ES-Configuracion-y-atajos.md)
