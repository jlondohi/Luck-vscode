# Primeros pasos

[Inicio](Home.md) · [English](EN-First-steps.md)

Después de [instalar](ES-Instalacion.md) la extensión, VS Code ofrece una guía con estos mismos pasos. Para abrirla más tarde, pulsa `Ctrl+Shift+P`, escribe **Walkthrough**, abre el comando de los tutoriales de bienvenida y elige **Primeros pasos con Luck - SQL Runner**.

![La guía de primer uso, con sus cinco pasos](images/es/guide.png)

1. **Confía en la carpeta.** Abre una carpeta con tus archivos `.sql` y, cuando VS Code pregunte, confía en ella. En una carpeta que no es de confianza, la extensión no inicia nada.
2. **Elige el programa.** Pulsa `Ctrl+Shift+P` y ejecuta **LUCK: Seleccionar programa**. La extensión busca LUCK en las carpetas habituales y ofrece lo que encuentra. Elígelo, o busca tú el archivo. Solo se hace una vez.
3. **Elige la fuente de datos.** Abre un archivo `.sql` y haz clic en **Seleccionar fuente de datos** en la barra de estado, abajo. VS Code la recuerda para esta carpeta, y la barra de estado muestra siempre cuál se usa.
4. **Escribe los parámetros,** si el archivo los tiene. El panel **LUCK** se abre solo, con un campo para cada uno. Consulta [Parámetros](ES-Parametros.md).
5. **Ejecuta.** Pulsa `F10` para ejecutar todo el archivo, o `F9` para ejecutar solo la sentencia donde está el cursor. Las filas aparecen a la derecha.

![Un archivo SQL con sus parámetros abajo y sus filas a la derecha](images/es/results.png)

## Dónde está cada cosa

| Lugar | Qué tiene |
|---|---|
| Arriba a la derecha del editor | El botón de ejecutar, con su menú: ejecutar el archivo, ejecutar una sentencia o guardar una consulta |
| Lado derecho | **LUCK: Resultados**, las filas de la última ejecución |
| Panel inferior | **LUCK**, los parámetros del archivo activo |
| Barra de estado | La fuente de datos y cuántos parámetros necesitan un valor |

Puedes arrastrar las dos vistas a otro lado de la ventana, y VS Code lo recuerda.

---

[← Instalación](ES-Instalacion.md) · [Inicio](Home.md) · [Ejecutar SQL →](ES-Ejecutar-SQL.md)
