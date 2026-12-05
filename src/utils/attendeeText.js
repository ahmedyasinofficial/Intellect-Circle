const emailPattern = /[\p{L}\p{N}._%+\-'!]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const nameLabel = /^(?:(?:full|participant|recipient|attendee|student|member|first)\s+)?name\s*[:=–-]\s*/i;
const heading = /^(?:(?:full|participant|recipient|attendee|student|member|first)\s+)?name$|^(?:e-?mail(?: address)?|timestamp|phone|response|submitted at)$/i;
const columns = value => value.split(/(?:[\t,;|]|\s{2,})(?=(?:[^"]*"[^"]*")*[^"]*$)/)
  .map(col => col.trim().replace(/^"(.*)"$/, '$1'));

function cleanName(value = '') {
  const name = value.trim().replace(/^\s*(?:[•*#]\s*|\d+[.)]\s+|[-–]\s+)/, '')
    .replace(/^(?:from|sender|to)\s*:\s*/i, '').replace(nameLabel, '')
    .replace(/\s+(?:e-?mail(?: address)?|contact)\s*[:=–-]\s*$/i, '')
    .replace(/^[("<'\s:–-]+|[)<>"'\s:–-]+$/g, '').trim();
  if (!name || name.length > 100 || heading.test(name) ||
      /^(?:e-?mail|address|phone|register|date|time|subject|sent|cc|bcc)\b/i.test(name) ||
      !/[\p{L}]/u.test(name) || /[^\p{L}\p{M}\s.,'’\-]/u.test(name) ||
      name.split(/\s+/).length > 8) return '';
  return name;
}

export function extractAttendeesFromText(text) {
  const rows = [];
  const lines = text.split(/\r?\n/);
  let nameColumn = -1;
  let pendingName = '';
  let unpairedEmail = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      pendingName = '';
      unpairedEmail = null;
      continue;
    }

    const matches = [...line.matchAll(emailPattern)];
    if (!matches.length) {
      const cells = columns(line);
      if (cells.length > 1 && cells.some(cell => /^e-?mail(?: address)?$/i.test(cell))) {
        nameColumn = cells.findIndex(cell => /name$/i.test(cell.replaceAll('"', '')));
        pendingName = '';
        unpairedEmail = null;
        continue;
      }
      const nextName = cleanName(line);
      if (unpairedEmail && nextName) {
        unpairedEmail.name = nextName;
        unpairedEmail = null;
      } else {
        pendingName = nextName;
        unpairedEmail = null;
      }
      continue;
    }

    const cells = columns(rawLine);
    for (const [index, match] of matches.entries()) {
      const email = match[0].toLowerCase();
      const start = index ? matches[index - 1].index + matches[index - 1][0].length : 0;
      const beforeEmail = line.slice(start, match.index).replace(/[>)]/g, '');
      const afterEmail = line.slice(match.index + match[0].length);
      const before = columns(beforeEmail).map(cleanName).filter(Boolean).at(-1);
      const after = matches.length === 1 ? columns(afterEmail).map(cleanName).find(Boolean) : '';
      const tableName = matches.length === 1 && nameColumn !== -1 ? cleanName(cells[nameColumn]) : '';
      const name = tableName || before || after || (!index ? pendingName : '') || '';
      const row = { name, email };
      rows.push(row);
      unpairedEmail = !name && matches.length === 1 ? row : null;
    }
    pendingName = '';
  }
  return rows;
}
