const maxDetailLength = 300;

/** Makes a text of LUCK, a driver or a file name fit for a notification, where "[a](b)" would be a link. */
export function toDetail(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim().replaceAll('](', '] (');
  return line.length > maxDetailLength ? `${line.slice(0, maxDetailLength)}...` : line;
}
