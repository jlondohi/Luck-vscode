# Privacidad y seguridad

[Inicio](Home.md) · [English](EN-Privacy-and-security.md)

## Lo que la extensión no hace

- No tiene telemetría ni envía nada por la red. Solo LUCK se conecta, a la fuente de datos que eliges.
- No pide ni guarda contraseñas. Su lugar es la fuente de datos o su controlador.
- No ejecuta SQL al abrir un archivo o una carpeta: solo cuando tú lo pides.
- Su registro no tiene consultas, valores, nombres de fuentes de datos ni rutas.

## Lo que conserva

| Qué | Dónde | Hasta cuándo |
|---|---|---|
| Las filas de la última ejecución | Memoria | La siguiente ejecución, o al cerrar la ventana |
| Los valores de los parámetros que escribes | Memoria | Al cerrar la ventana, o cuando los guardas o descartas |
| El nombre de la fuente de datos de cada carpeta, y la ruta del archivo de parámetros de cada archivo `.sql` | El almacenamiento privado de VS Code | Cuando eliges otros |
| La ruta de LUCK y los demás ajustes | Tu configuración de VS Code | Cuando los cambias |

LUCK entrega las filas en un archivo. La extensión usa una carpeta temporal privada para cada ejecución, sin cifrar, y la borra cuando termina, también si falla. De la misma forma, LUCK recibe ahí los valores de los parámetros, y el texto que no has guardado, para encontrar sus parámetros o ejecutarlo. Si VS Code se cierra en mitad de una ejecución, la carpeta queda hasta que una ejecución posterior la borra, pasado un día.

Lo que guardas con `F5` o `Shift+F5` es un archivo normal tuyo.

## Cuándo se inicia LUCK

- Cuando ejecutas, guardas, listas las fuentes de datos o abres un archivo en LUCK.
- Por sí solo, únicamente mientras hay un archivo `.sql` abierto: para encontrar sus parámetros y revisar sus sentencias. No se conecta ni ejecuta nada.

## Protecciones

- Nada se inicia en una carpeta en la que no confías.
- Un proyecto no puede elegir el programa, y se rechaza un programa que esté dentro del proyecto.
- LUCK recibe solo las variables de entorno que necesita, también al abrir su ventana, no las que pueden tener tokens o claves.
- Si un archivo cambia después de mostrar los avisos, LUCK se niega a ejecutarlo.

Para informar de una vulnerabilidad, sigue la [política de seguridad](https://github.com/jlondohi/Luck-vscode/blob/main/SECURITY.md). No abras una incidencia pública.

---

[← Solución de problemas](ES-Solucion-de-problemas.md) · [Inicio](Home.md)
