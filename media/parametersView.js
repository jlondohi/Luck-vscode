// The form of the parameters. It only draws what the extension sends and sends back what is written:
// it has no access to files, network or other parts of VS Code, and every text is set as text.
(() => {
  const vscode = acquireVsCodeApi();
  const message = document.getElementById('message');
  const list = document.getElementById('list');
  const sendDelayMs = 300;
  /** One entry for each parameter, by its key. */
  const rows = new Map();

  function send(row) {
    clearTimeout(row.timer);
    row.timer = undefined;
    vscode.postMessage({ type: 'edit', key: row.key, value: row.input.value });
  }

  function createRow({ key, isList }, index) {
    const container = document.createElement('div');
    const label = document.createElement('label');
    const input = document.createElement(isList ? 'textarea' : 'input');
    const status = document.createElement('span');
    const row = { key, isList, container, input, status, timer: undefined };
    input.id = `value-${index}-${Date.now()}`;
    status.id = `status-${input.id}`;
    status.className = 'status';
    label.htmlFor = input.id;
    label.textContent = key;
    input.spellcheck = false;
    input.setAttribute('aria-describedby', status.id);
    if (isList) {
      input.rows = 2;
    }
    input.addEventListener('input', () => {
      clearTimeout(row.timer);
      row.timer = setTimeout(() => {
        send(row);
      }, sendDelayMs);
    });
    input.addEventListener('change', () => {
      send(row);
    });
    container.className = 'parameter';
    container.append(label, input, status);
    return row;
  }

  function update(row, { value, placeholder, status, isWrong }) {
    // What the person is writing is never replaced.
    if (document.activeElement !== row.input && row.timer === undefined) {
      row.input.value = value;
    }
    row.input.placeholder = placeholder;
    row.input.setAttribute('aria-invalid', String(isWrong));
    row.status.textContent = status;
    row.container.classList.toggle('wrong', isWrong);
  }

  function draw({ text, items }) {
    message.textContent = text;
    const isSame = items.length === rows.size && [...rows.keys()].every((key, index) => key === items[index].key);
    if (!isSame) {
      const focused = document.activeElement;
      const drawn = items.map((item, index) => {
        const row = rows.get(item.key);
        return row !== undefined && row.isList === item.isList ? row : createRow(item, index);
      });
      rows.clear();
      for (const row of drawn) {
        rows.set(row.key, row);
      }
      list.replaceChildren(...drawn.map(({ container }) => container));
      if (focused instanceof HTMLElement && list.contains(focused)) {
        focused.focus();
      }
    }
    for (const item of items) {
      update(rows.get(item.key), item);
    }
  }

  window.addEventListener('message', ({ data }) => {
    if (data.type === 'draw') {
      draw(data);
    } else if (data.type === 'focus') {
      rows.get(data.key)?.input.focus();
    }
  });
  vscode.postMessage({ type: 'ready' });
})();
