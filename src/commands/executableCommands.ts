import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { checkLocation, probeExecutable, type ExecutableProblem, type ProgramFeatures } from '../cli/executable';
import { findPrograms } from '../cli/findPrograms';
import { readExecutablePath, saveExecutablePath } from '../configuration/extensionSettings';
import { toLabel } from '../results/runResults';
import type { CommandServices } from './services';

/** Tells whether programs can run here, and explains it when they cannot. */
export function ensureTrusted(): boolean {
  if (!vscode.workspace.isTrusted) {
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK runs only in a trusted workspace.'));
    return false;
  }
  return true;
}

/** Why a program cannot be used, and its version when it told it. */
interface RefusedProgram {
  readonly problem: ExecutableProblem;
  readonly version?: string | undefined;
}

function describeProblem({ problem, version }: RefusedProgram): string {
  switch (problem) {
    case 'not-set':
      return vscode.l10n.t('Select the command line program of LUCK first.');
    case 'not-absolute':
      return vscode.l10n.t('The path of the LUCK program must be absolute.');
    case 'not-luck':
      return vscode.l10n.t('Select the command line program of LUCK: Luck-cli.exe on Windows, Luck on Linux.');
    case 'not-found':
      return vscode.l10n.t('The LUCK program was not found in the configured path.');
    case 'in-workspace':
      return vscode.l10n.t('The LUCK program cannot be inside the open workspace, where the project could replace it.');
    case 'not-started':
      return vscode.l10n.t('The LUCK program could not be started. Check its permissions and the policies of the system.');
    case 'not-supported':
      return version === undefined
        ? vscode.l10n.t('This version of LUCK does not have the options that the extension needs.')
        : vscode.l10n.t('LUCK {0} does not have the options that the extension needs.', version);
    case 'other-contract':
      return version === undefined
        ? vscode.l10n.t('This version of LUCK does not work with this version of the extension. Update both.')
        : vscode.l10n.t('LUCK {0} does not work with this version of the extension. Update the extension.', version);
  }
}

/** A program that was checked. */
export interface LuckProgram extends ProgramFeatures {
  readonly executable: string;
  /** The version of LUCK; the older ones do not tell it. */
  readonly version: string | undefined;
}

/** Programs that answered the probe in this session, by path, with the state of their file. */
const probed = new Map<string, { readonly fileState: string; readonly program: LuckProgram }>();

export function workspaceFolders(): string[] {
  return (vscode.workspace.workspaceFolders ?? []).filter(({ uri }) => uri.scheme === 'file').map(({ uri }) => uri.fsPath);
}

/** Checks the program. Its location is checked every time; it is probed again when its file changes. */
async function checkProgram(executable: string, services: CommandServices): Promise<LuckProgram | RefusedProgram> {
  const locationProblem = await checkLocation(executable, workspaceFolders());
  if (locationProblem !== undefined) {
    return { problem: locationProblem };
  }
  const fileState = await stat(executable).then(({ mtimeMs, size }) => `${mtimeMs}:${size}`, () => undefined);
  const known = probed.get(executable);
  if (known !== undefined && known.fileState === fileState) {
    return known.program;
  }
  const { problem, features, version } = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: checking the program') },
    () => probeExecutable(executable, services.runner)
  );
  // The path is not logged: it can hold the name of the user.
  const told = version === undefined ? 'version not told' : `LUCK ${version.luck}, contract ${version.contract.join('.')}`;
  services.log.info(`Program check: ${problem ?? 'valid'}, ${told}`);
  if (problem !== undefined) {
    return { problem, version: version?.luck };
  }
  const program = { executable, version: version?.luck, ...features };
  if (fileState !== undefined) {
    probed.set(executable, { fileState, program });
  }
  return program;
}

/** Returns the program of the user when it is valid, without any message: for what nobody asked for. */
export async function findExecutable(services: CommandServices): Promise<LuckProgram | undefined> {
  if (!vscode.workspace.isTrusted) {
    return undefined;
  }
  const program = await checkProgram(readExecutablePath(), services);
  return 'problem' in program ? undefined : program;
}

/** Returns the program of the user once it is valid; otherwise offers to select one. */
export async function requireExecutable(services: CommandServices): Promise<LuckProgram | undefined> {
  if (!ensureTrusted()) {
    return undefined;
  }
  const program = await checkProgram(readExecutablePath(), services);
  if (!('problem' in program)) {
    return program;
  }
  const select = vscode.l10n.t('Select Program');
  const answer = await vscode.window.showErrorMessage(describeProblem(program), select);
  return answer === select ? selectExecutable(services) : undefined;
}

async function browseProgram(): Promise<string | undefined> {
  const [selected] =
    (await vscode.window.showOpenDialog({
      title: vscode.l10n.t('Select the command line program of LUCK'),
      canSelectMany: false,
      ...(process.platform === 'win32' ? { filters: { 'Luck-cli': ['exe'] } } : {})
    })) ?? [];
  return selected?.fsPath;
}

/** Offers the programs that were found, or a dialog. Nothing is chosen without the user. */
async function chooseProgram(services: CommandServices): Promise<string | undefined> {
  const found = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: looking for the program') },
    () => findPrograms(services.searchFolders(), workspaceFolders())
  );
  if (found.length === 0) {
    return browseProgram();
  }
  const current = readExecutablePath();
  const items: (vscode.QuickPickItem & { file?: string })[] = found.map((file) => ({
    file,
    label: toLabel(path.basename(path.dirname(file))),
    description: file === current ? vscode.l10n.t('current') : '',
    detail: toLabel(file)
  }));
  items.push({ label: vscode.l10n.t('Choose a file...'), alwaysShow: true });
  const picked = await vscode.window.showQuickPick(items, {
    title: vscode.l10n.t('Select the command line program of LUCK'),
    placeHolder: vscode.l10n.t('Choose only a program that you installed.'),
    matchOnDetail: true
  });
  return picked === undefined ? undefined : (picked.file ?? browseProgram());
}

/** Asks for the program, checks it and saves it in the settings of the user. */
export async function selectExecutable(services: CommandServices): Promise<LuckProgram | undefined> {
  if (!ensureTrusted()) {
    return undefined;
  }
  const selected = await chooseProgram(services);
  if (selected === undefined) {
    return undefined;
  }
  const program = await checkProgram(selected, services);
  if ('problem' in program) {
    void vscode.window.showErrorMessage(describeProblem(program));
    return undefined;
  }
  await saveExecutablePath(selected);
  if (program.version !== undefined) {
    void vscode.window.showInformationMessage(vscode.l10n.t('LUCK {0} is ready to use.', program.version));
  }
  return program;
}
