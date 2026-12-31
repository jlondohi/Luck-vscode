# Ejecutar SQL

[Inicio](Home.md) · [English](EN-Running-SQL.md)

| Tecla | Comando | Qué hace |
|---|---|---|
| `F10` | **LUCK: Ejecutar archivo SQL** | Ejecuta todas las sentencias del archivo, en orden |
| `F9` | **LUCK: Ejecutar la sentencia del cursor** | Ejecuta solo la sentencia donde está el cursor |
| `F5` | **LUCK: Guardar la consulta en un archivo** | Ejecuta esa sentencia y guarda todas sus filas. Consulta [Resultados y archivos](ES-Resultados.md#guardar-todas-las-filas) |

Las sentencias de un archivo se separan con `;`. Se ejecuta el texto que ves en pantalla, aunque no esté guardado, y tu archivo no cambia. Se ejecuta un archivo a la vez en cada ventana.

> **Lo que una sentencia cambia en la base de datos no se deshace.** No hay una reversión automática, ni siquiera si una sentencia posterior falla o si cancelas.

## Avisos antes de ejecutar

La extensión pregunta antes de ejecutar una sentencia que parece un error:

- `UPDATE` o `DELETE` sin `WHERE`;
- `DROP` o `TRUNCATE`;
- `JOIN` sin `ON` ni `USING`.

![Una pregunta antes de un DELETE sin WHERE](images/es/review.png)

La respuesta por defecto es **No ejecutar**: con `Intro` o `Esc` no se ejecuta nada. Las reglas son las de tu configuración de LUCK, y una organización también puede pedir una confirmación antes de cambiar datos en algunas fuentes.

Es una ayuda, no una barrera. Las reglas leen el texto de la sentencia y no sustituyen los permisos de la base de datos.

## Cuando falla una sentencia

La ejecución se detiene ahí: las sentencias anteriores se ejecutaron y las posteriores no. El editor subraya la sentencia que falló, y el mensaje de la base de datos está en la notificación y en la vista **Problemas** (`Ctrl+Shift+M`).

![Una sentencia que falló, subrayada en el editor](images/es/error.png)

La marca desaparece cuando editas el archivo o lo ejecutas de nuevo.

## El menú LUCK

Pulsa el botón derecho del ratón en el editor y elige **LUCK**. Sus opciones necesitan LUCK 1.4.0 o posterior.

| Opción | Qué hace |
|---|---|
| **Abrir el archivo en LUCK** | Abre el archivo en una pestaña nueva de la ventana de LUCK. LUCK lee el archivo del disco: si tiene cambios, la extensión te pregunta antes de guardarlo |
| **Abrir la consulta en LUCK** | Abre la sentencia del cursor en una pestaña nueva sin nombre, aunque no esté guardada |
| **Insertar plantilla...** | Escribe en el cursor una de tus plantillas de LUCK, en lugar de la selección |
| **Ejecutar asistente...** | Ejecuta uno de tus asistentes de LUCK sobre la tabla donde está el cursor |

Las plantillas y los asistentes son los que tienes en LUCK, y se cambian allí.

### En la ventana de LUCK

- No se ejecuta nada al abrir un archivo o una consulta. La ventana se inicia si estaba cerrada, y usa su propia fuente de datos.
- Los valores que escribiste en el formulario de parámetros no se pasan. Con un archivo, LUCK carga el `.sqlp` del mismo nombre, si existe.
- La ventana es tuya: sigue abierta cuando cierras VS Code.

### Asistentes

Pon el cursor sobre el nombre de una tabla, como `ventas.pedidos`, y elige un asistente. El nombre va de un espacio o `;` al siguiente, así que deja un espacio entre una tabla y un paréntesis.

- Se ejecuta en la fuente de datos de la barra de estado, con los mismos [avisos](#avisos-antes-de-ejecutar) que `F9`, y sus filas aparecen en la tabla de resultados. Tu archivo no cambia.
- Si necesita otro valor, la extensión te lo pide, salvo que ya esté en los parámetros del archivo.
- Los que necesitan la ventana de LUCK no están en la lista: **Explain**, **Copy columns**, **Describe** y **Count by ingestion**.

## Cancelar

Elige **Cancelar** en la notificación de la ejecución. LUCK pide a la base de datos que se detenga, y después la extensión dice qué sentencias se ejecutaron.

Algunas bases de datos solo responden cuando la sentencia termina, así que puede tardar. A los diez segundos puedes elegir **Forzar el final**: termina al momento, pero el resultado es desconocido y la consulta puede seguir en el servidor. Revisa la base de datos.

---

[← Primeros pasos](ES-Primeros-pasos.md) · [Inicio](Home.md) · [Parámetros →](ES-Parametros.md)
