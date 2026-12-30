# Ejecutar SQL

[Inicio](Home.md) · [English](EN-Running-SQL.md)

| Tecla | Comando | Qué hace |
|---|---|---|
| `F10` | **LUCK: Ejecutar archivo SQL** | Ejecuta todas las sentencias del archivo, en orden |
| `F9` | **LUCK: Ejecutar la sentencia del cursor** | Ejecuta solo la sentencia donde está el cursor |
| `F5` | **LUCK: Guardar la consulta en un archivo** | Ejecuta esa sentencia y guarda todas sus filas. Consulta [Resultados y archivos](ES-Resultados.md#guardar-todas-las-filas) |

Las sentencias de un archivo se separan con `;`. LUCK lee el archivo del disco, así que si tiene cambios, la extensión pide guardarlos antes. Se ejecuta un archivo a la vez en cada ventana.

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

## Cancelar

Elige **Cancelar** en la notificación de la ejecución. LUCK pide a la base de datos que se detenga, y después la extensión dice qué sentencias se ejecutaron.

Algunas bases de datos solo responden cuando la sentencia termina, así que puede tardar. A los diez segundos puedes elegir **Forzar el final**: termina al momento, pero el resultado es desconocido y la consulta puede seguir en el servidor. Revisa la base de datos.

---

[← Primeros pasos](ES-Primeros-pasos.md) · [Inicio](Home.md) · [Parámetros →](ES-Parametros.md)
