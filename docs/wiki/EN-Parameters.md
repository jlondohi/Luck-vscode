# Parameters

[Home](Home.md) · [Español](ES-Parametros.md)

A parameter is a name between braces in the SQL, such as `{year}`. LUCK replaces it with its value before the run, so the same file runs with other values without editing it.

```sql
select *
from sales
where city = {city:str}
  and order_date >= {since:date=today-30};
```

## Writing the values

The **LUCK** panel opens the first time that a file has parameters, with a field for each one. It follows the text while you write, without saving the file.

![The fields of the parameters, with the missing values marked](images/en/parameters.png)

| Below the field | Meaning |
|---|---|
| **value missing** | The file cannot run until you write it |
| **not valid** | The value does not fit its type, and the reason |
| **by default** | The field is empty, and the value in gray is used |
| **not saved** | You wrote it, and it is not in a file |

The status bar tells how many parameters need a value, also when the panel is closed. Click it to open the panel. If you run a file without a value that it needs, nothing runs and the extension takes you to its field.

## Types

A type after a colon makes LUCK check the value and write its quotes: do not write them in the SQL.

| Type | You write | In the query |
|---|---|---|
| `str` | `O'Brien` | `'O''Brien'` |
| `num` | `42` | `42` |
| `list` | `North, South` | `'North', 'South'` |
| `numlist` | `1, 2, 3` | `1, 2, 3` |
| `date` | `2026-12-31`, `today` or `today-7` | `'2026-12-31'` |

A value after `=` is the one by default, as in `{since:date=today-30}`. Without a type, the value is written as it is, without quotes: prefer a type, above all for texts that you copy from another place.

LUCK reads as a parameter any text between braces in one line, also inside quotes. See [Parameters](https://github.com/jlondohi/Luck/wiki/EN-Parameters) in the wiki of LUCK for every detail.

## Keeping the values

The values that you write stay in memory until you close the window. The buttons at the top right of the panel are:

| Button | What it does |
|---|---|
| **Select Parameter File** | Uses the values of a `.sqlp` file for this `.sql` file, and remembers it |
| **Save Parameters As...** | Saves the values in a `.sqlp` file. If you choose one that exists, it is replaced whole |
| **Discard Written Values** | Goes back to the values of the file |

A `.sqlp` file is plain text and can have private data: do not share it by mistake with your project.

---

[← Running SQL](EN-Running-SQL.md) · [Home](Home.md) · [Results and files →](EN-Results.md)
