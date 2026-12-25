import * as vscode from 'vscode';

/** A dialog that answers in place of the user and records what it was asked. */
export interface AnsweredDialog {
  readonly calls: unknown[][];
  readonly dialog: (...args: unknown[]) => Promise<unknown>;
}

/** Always gives the same answer, or the one that a function chooses from the arguments. */
export function answerWith(answer: unknown): AnsweredDialog {
  const calls: unknown[][] = [];
  return {
    calls,
    dialog: (...args) => {
      calls.push(args);
      return Promise.resolve(typeof answer === 'function' ? (answer as (...args: unknown[]) => unknown)(...args) : answer);
    }
  };
}

/** Replaces functions of `vscode.window` during an action, and always restores them. */
export async function withWindow(replacements: object, action: () => Promise<void>): Promise<void> {
  const originals = Object.fromEntries(
    Object.keys(replacements).map((name) => [name, Reflect.get(vscode.window, name) as unknown])
  );
  Object.assign(vscode.window, replacements);
  try {
    await action();
  } finally {
    Object.assign(vscode.window, originals);
  }
}
