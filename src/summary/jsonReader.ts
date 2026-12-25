/** The JSON of LUCK does not have the agreed shape. */
export class ShapeError extends Error {}

export function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ShapeError('object expected');
  }
  return value as Record<string, unknown>;
}

export function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new ShapeError('array expected');
  }
  return value;
}

export function asText(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ShapeError('text expected');
  }
  return value;
}

export function asBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new ShapeError('boolean expected');
  }
  return value;
}

export function asNumber(value: unknown, minimum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
    throw new ShapeError('number expected');
  }
  return value;
}

export function asInteger(value: unknown, minimum: number): number {
  const number = asNumber(value, minimum);
  if (!Number.isSafeInteger(number)) {
    throw new ShapeError('integer expected');
  }
  return number;
}

export function orNull<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null ? null : read(value);
}
