# Parámetros

[Inicio](Home.md) · [English](EN-Parameters.md)

Un parámetro es un nombre entre llaves en el SQL, como `{year}`. LUCK lo reemplaza por su valor antes de ejecutar, así que el mismo archivo se ejecuta con otros valores sin editarlo.

```sql
select *
from sales
where city = {city:str}
  and order_date >= {since:date=today-30};
```

## Escribir los valores

El panel **LUCK** se abre la primera vez que un archivo tiene parámetros, con un campo para cada uno. Sigue el texto mientras escribes, sin guardar el archivo.

![Los campos de los parámetros, con los valores que faltan marcados](images/es/parameters.png)

| Debajo del campo | Significado |
|---|---|
| **falta el valor** | El archivo no se puede ejecutar hasta que lo escribas |
| **no válido** | El valor no corresponde a su tipo, y el motivo |
| **por defecto** | El campo está vacío y se usa el valor en gris |
| **sin guardar** | Lo escribiste tú y no está en un archivo |

La barra de estado dice cuántos parámetros necesitan un valor, también con el panel cerrado. Haz clic en ella para abrirlo. Si ejecutas un archivo sin un valor que necesita, no se ejecuta nada y la extensión te lleva a su campo.

## Tipos

Con un tipo después de dos puntos, LUCK comprueba el valor y escribe las comillas: no las pongas en el SQL.

| Tipo | Escribes | En la consulta |
|---|---|---|
| `str` | `O'Brien` | `'O''Brien'` |
| `num` | `42` | `42` |
| `list` | `Norte, Sur` | `'Norte', 'Sur'` |
| `numlist` | `1, 2, 3` | `1, 2, 3` |
| `date` | `2026-12-31`, `today` o `today-7` | `'2026-12-31'` |

Un valor después de `=` es el valor por defecto, como en `{since:date=today-30}`. Sin tipo, el valor se escribe tal cual, sin comillas: es mejor usar un tipo, sobre todo con textos que copias de otro lugar.

LUCK lee como parámetro cualquier texto entre llaves en una línea, también dentro de comillas. Consulta [Parámetros](https://github.com/jlondohi/Luck/wiki/ES-Parametros) en la wiki de LUCK para todos los detalles.

## Conservar los valores

Los valores que escribes quedan en memoria hasta que cierras la ventana. Los botones de arriba a la derecha del panel son:

| Botón | Qué hace |
|---|---|
| **Seleccionar archivo de parámetros** | Usa los valores de un archivo `.sqlp` para este archivo `.sql`, y lo recuerda |
| **Guardar parámetros como...** | Guarda los valores en un archivo `.sqlp`. Si eliges uno que existe, se reemplaza entero |
| **Descartar valores escritos** | Vuelve a los valores del archivo |

Un archivo `.sqlp` es texto plano y puede tener datos privados: no lo compartas por error con tu proyecto.

---

[← Ejecutar SQL](ES-Ejecutar-SQL.md) · [Inicio](Home.md) · [Resultados y archivos →](ES-Resultados.md)
