/** The part of the inspection of a VS Code setting that this module reads. */
export interface InspectedSetting {
  readonly globalValue?: unknown;
}

/**
 * Returns the text that the user set, and never the value of a workspace or a folder: a
 * project must not choose which program runs.
 */
export function userText(setting: InspectedSetting | undefined): string {
  const value = setting?.globalValue;
  return typeof value === 'string' ? value.trim() : '';
}

/** The same for a list of names; entries that cannot be the name of a variable are ignored. */
export function userNames(setting: InspectedSetting | undefined): string[] {
  const value = setting?.globalValue;
  return Array.isArray(value)
    ? value.filter((name): name is string => typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
    : [];
}

/** The same for a whole number; a value of another type or out of the range gives the fallback. */
export function userInteger(
  setting: InspectedSetting | undefined,
  { minimum, maximum, fallback }: { minimum: number; maximum: number; fallback: number }
): number {
  const value = setting?.globalValue;
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback;
}
