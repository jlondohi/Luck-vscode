# Configuración y atajos

[Inicio](Home.md) · [English](EN-Settings-and-shortcuts.md)

## Comandos

Pulsa `Ctrl+Shift+P` y escribe **LUCK**.

| Comando | Tecla |
|---|---|
| **LUCK: Ejecutar archivo SQL** | `F10` |
| **LUCK: Ejecutar la sentencia del cursor** | `F9` |
| **LUCK: Guardar la consulta en un archivo** | `F5` |
| **LUCK: Guardar la consulta en un archivo como...** | `Shift+F5` |
| **LUCK: Abrir el archivo en LUCK** | |
| **LUCK: Abrir la consulta en LUCK** | |
| **LUCK: Insertar plantilla...** | |
| **LUCK: Ejecutar asistente...** | |
| **LUCK: Mostrar resultados de la última ejecución** | |
| **LUCK: Seleccionar fuente de datos** | |
| **LUCK: Seleccionar archivo de parámetros** | |
| **LUCK: Guardar parámetros como...** | |
| **LUCK: Descartar valores escritos** | |
| **LUCK: Seleccionar programa** | |
| **LUCK: Mostrar registro** | |

Las teclas son las de la ventana de LUCK. Solo funcionan con el cursor en un archivo `.sql` de una carpeta de confianza, y no mientras depuras: en otro lugar conservan su uso habitual en VS Code. Para cambiarlas, pulsa `Ctrl+K Ctrl+S` y busca **LUCK**.

## Ajustes

Pulsa `Ctrl+,` y busca `luck`.

| Ajuste | Por defecto | Qué es |
|---|---|---|
| `luck.executablePath` | vacío | La línea de comandos de LUCK. La escribe **LUCK: Seleccionar programa** |
| `luck.maxRows` | 10.000 | Máximo de filas que muestra la tabla para cada sentencia, de 1 a 100.000. No cambia el límite de la ventana de LUCK |
| `luck.environmentVariables` | vacío | Nombres de otras variables de entorno que LUCK puede recibir, para los controladores que las necesiten. Escribe solo los nombres, nunca los valores |

Son ajustes de tu equipo: un proyecto no puede cambiarlos, para que abrir uno nunca decida qué programa se ejecuta.

Las reglas de los avisos y las demás opciones de LUCK se cambian en LUCK.

---

[← Resultados y archivos](ES-Resultados.md) · [Inicio](Home.md) · [Solución de problemas →](ES-Solucion-de-problemas.md)
