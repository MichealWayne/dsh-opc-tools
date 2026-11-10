export interface ImportCandidate {
  label: string;
  text: string;
}

/** Extract explicit Markdown JSON fences; never guess JSON boundaries in prose. */
export function jsonImportCandidates(text: string): ImportCandidate[] {
  const candidates: ImportCandidate[] = [];
  let open: { marker: string; language: string; lines: string[] } | undefined;
  for (const line of text.split(/\r?\n/)) {
    if (!open) {
      const match = /^[ \t]{0,3}(`{3,}|~{3,})[ \t]*([^\s]*)[ \t]*$/.exec(line);
      if (match) open = { marker: match[1]!, language: match[2]!.toLowerCase(), lines: [] };
      continue;
    }
    const closing = /^[ \t]{0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
    if (closing && closing[0] === open.marker[0] && closing.length >= open.marker.length) {
      if (!open.language || open.language === 'json') {
        const value = open.lines.join('\n').trim();
        try {
          JSON.parse(value);
          candidates.push({ label: `JSON 代码块 ${candidates.length + 1}`, text: value });
        } catch {
          // Invalid JSON remains available through the complete message for manual repair.
        }
      }
      open = undefined;
    } else {
      open.lines.push(line);
    }
  }
  return [...candidates, { label: '完整助手消息', text }];
}
