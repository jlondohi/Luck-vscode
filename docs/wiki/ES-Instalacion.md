# Instalación

[Inicio](Home.md) · [English](EN-Installation.md)

La extensión no tiene un controlador de base de datos propio: inicia LUCK, y LUCK usa las fuentes de datos ODBC de tu equipo. Necesitas las tres piezas.

## Requisitos

| Pieza | Qué necesitas |
|---|---|
| Sistema operativo | Windows o Linux de 64 bits. No hay versión de LUCK para macOS |
| Visual Studio Code | 1.120 o posterior |
| LUCK | 1.3.0 o posterior. La versión 1.2.0 no funciona: no tiene las opciones que usa la extensión |
| ODBC | Un controlador para tu base de datos y una fuente de datos (DSN) que lo use. En Linux, también unixODBC |

La extensión no instala nada más: no tiene otras dependencias.

## 1. Instala LUCK

1. Descarga LUCK de su [página de versiones](https://github.com/jlondohi/Luck/releases).
2. Extráelo en una carpeta tuya. Mantén junta toda la carpeta `Luck`, y fuera de los proyectos que abras en VS Code: un programa dentro del proyecto abierto se rechaza, porque el proyecto podría reemplazarlo.

La extensión usa la línea de comandos de LUCK: `Luck-cli.exe` en Windows y `Luck` en Linux.

## 2. Crea la fuente de datos

Sigue [Orígenes de datos ODBC](https://github.com/jlondohi/Luck/wiki/ES-Origenes-de-datos-ODBC) en la wiki de LUCK. Una fuente que funciona en la ventana de LUCK funciona también aquí.

## 3. Instala la extensión

- **Desde el Marketplace:** abre la vista **Extensiones** (`Ctrl+Shift+X`), busca **Luck - SQL Runner** y elige **Instalar**.
- **Desde un archivo:** en la misma vista, abre el menú `...`, elige **Instalar desde VSIX...** y selecciona el archivo `.vsix`.

Continúa con los [primeros pasos](ES-Primeros-pasos.md).

## En un equipo remoto

Con WSL, SSH o un contenedor, la extensión se ejecuta allí. LUCK, el controlador y la fuente de datos deben estar instalados también allí, y los archivos que guarda `F5` quedan en ese equipo.

## Actualizar y desinstalar

VS Code actualiza la extensión. LUCK se actualiza aparte, desde su propia página.

Para quitar la extensión, elige **Desinstalar** en la vista **Extensiones**. No cambia nada en LUCK ni en tus fuentes de datos.

---

[Inicio](Home.md) · [Primeros pasos →](ES-Primeros-pasos.md)
