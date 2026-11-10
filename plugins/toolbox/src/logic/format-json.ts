/** Format JSON locally. This starter follows JavaScript JSON number semantics. */
export function formatJson(input: string, indent = 2): string {
  if (!Number.isInteger(indent) || indent < 0 || indent > 8) {
    throw new Error('Indent must be an integer between 0 and 8.');
  }
  if (input.length > 1_000_000) {
    throw new Error('Input must be at most 1,000,000 characters.');
  }
  return JSON.stringify(JSON.parse(input), null, indent);
}
