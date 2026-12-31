# Solución de problemas

[Inicio](Home.md) · [English](EN-Troubleshooting.md)

| Qué ocurre | Qué hacer |
|---|---|
| **LUCK solo se ejecuta en un área de trabajo de confianza** | Confía en la carpeta: pulsa `Ctrl+Shift+P`, escribe **Workspace Trust** y abre el comando de administración de confianza |
| **Esta versión de LUCK no tiene las opciones que la extensión necesita** | Instala LUCK 1.3.0 o posterior y elígelo con **LUCK: Seleccionar programa** |
| **LUCK ... no funciona con esta versión de la extensión** | Una de las dos es mucho más nueva. Actualiza la extensión, y también LUCK si el mensaje pide las dos |
| **No se pudo iniciar el programa de LUCK** | En Windows, SmartScreen o Smart App Control pueden bloquear LUCK: abre `Luck.exe` una vez a mano para ver el motivo. En Linux, comprueba que `Luck` tiene permiso de ejecución |
| **El programa de LUCK no puede estar dentro del área de trabajo abierta** | Mueve la carpeta `Luck` fuera del proyecto |
| **LUCK no pudo conectarse a la fuente de datos** | Pruébala en la ventana de LUCK. Si allí también falla, el problema es el controlador, la fuente o el servidor, que puede estar arrancando. Si allí funciona, mira la fila siguiente |
| Conecta en LUCK, pero aquí no | Un controlador puede necesitar una variable de entorno que la extensión no pasa. Añade su nombre al ajuste `luck.environmentVariables` |
| La fuente de datos no está en la lista | Debe ser de 64 bits. También puedes elegir **Escribir un nombre...** y escribirla |
| `F5`, `F9` o `F10` hacen otra cosa | El cursor debe estar en el texto de un archivo `.sql`, en una carpeta de confianza y sin depurar. Si VS Code ofrece un depurador de SQL, no hace falta |
| La barra de estado no muestra nada | Otra extensión puede dar su propio lenguaje a los archivos `.sql`. Ejecuta cualquier comando de LUCK y aparece |
| Una ejecución parece no hacer nada después de **Cancelar** | La base de datos aún no ha respondido. Espera, o elige **Forzar el final** |
| Linux, controlador de Cloudera para Impala: no conecta, o el error llega cortado | En `/opt/cloudera/impalaodbc/lib/64/cloudera.impalaodbc.ini`, usa `DriverManagerEncoding=UTF-16` y `ODBCInstLib=libodbcinst.so.2` |

## Pedir ayuda

Abre una [incidencia](https://github.com/jlondohi/Luck-vscode/issues) con:

- las versiones de VS Code, de la extensión y de LUCK, y tu sistema operativo;
- qué hiciste, qué esperabas y qué ocurrió;
- el texto de **LUCK: Mostrar registro**. No tiene consultas, valores, nombres de fuentes de datos ni rutas.

No incluyas datos reales, credenciales ni los nombres de tus servidores. Si el problema ocurre también en la ventana de LUCK, avísalo en [LUCK](https://github.com/jlondohi/Luck/issues).

---

[← Configuración y atajos](ES-Configuracion-y-atajos.md) · [Inicio](Home.md) · [Privacidad y seguridad →](ES-Privacidad-y-seguridad.md)
