const emailPattern = /[\p{L}\p{N}._%+\-'!]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const nameField = '(?:(?:full|participant|recipient|attendee|student|member)\\s+)?name';
const nameLabel = new RegExp(`\\b${nameField}\\s*[:=–-]\\s*`, 'i');
const emailField = 'e-?mail(?: address)?';
const emailLabel = new RegExp(`\\b${emailField}\\s*[:=–-]\\s*`, 'i');
const tableName = new RegExp(`^${nameField}$`, 'i');
const tableEmail = new RegExp(`^${emailField}$`, 'i');
const splitColumns = line => line.split(/(?:[\t,;|]|\s{2,})(?=(?:[^"]*"[^"]*")*[^"]*$)/)
  .map(cell => cell.trim().replace(/^"(.*)"$/, '$1'));

function cleanName(value = '') {
  const name = value.trim()
    .replace(/^[•*#>\s]*(?:\d+[.)]\s+)?/, '')
    .replace(/^(?:from|sender|to)\s*:\s*/i, '')
    .replace(/^(?:please\s+)?(?:issue a certificate\s+to|send a certificate\s+to|certificate\s+for|this is|my name is)\s+/i, '')
    .replace(/\s+(?:at|via)\s*$/i, '')
    .replace(/\s+(?:has\s+)?(?:attended|registered|completed)\s*\.?$/i, '')
    .replace(/^[\s<({\["'–:>]+|[\s<>(){}\[\]"'–:]+$/g, '').trim();

  if (!name || name.length > 100 || tableName.test(name) || tableEmail.test(name) ||
      /^(?:address|phone|register|date|time|subject|sent|cc|bcc|hello|hi|dear|thanks|regards|present|absent|contact|timestamp)(?:\b|$)/i.test(name) ||
      !/[\p{L}]/u.test(name) || /[^\p{L}\p{M}\s.,'’\-]/u.test(name) ||
      name.split(/\s+/).length > 8) return '';
  return name;
}

function nameFromSegment(segment, takeLast) {
  const label = nameLabel.exec(segment);
  if (label) {
    const value = segment.slice(label.index + label[0].length).split(emailLabel)[0];
    const explicit = cleanName(splitColumns(value)[0]);
    if (explicit) return explicit;
  }

  const withoutEmailLabel = segment.split(emailLabel)[0].replace(/^[\s>)\]}•–-]+|[\s<({[•–-]+$/g, '');
  const names = splitColumns(withoutEmailLabel).map(cleanName).filter(Boolean);
  return (takeLast ? names.at(-1) : names[0]) || '';
}

export function extractAttendeesFromText(text) {
  const rows = [];
  let nameColumn = -1;
  let separator = null;
  let pendingName = '';
  let lastUnpaired = null;
  let labeledOrder = null;

  const lines = text.normalize('NFKC').split(/\r\n|\n|\r/).flatMap(line => {
    const records = line.split(/;\s*/);
    return records.length > 1 && records.every(record => [...record.matchAll(emailPattern)].length === 1)
      ? records : [line];
  });
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      pendingName = '';
      lastUnpaired = null;
      labeledOrder = null;
      continue;
    }

    const emails = [...line.matchAll(emailPattern)];
    if (!emails.length) {
      const cells = splitColumns(line);
      if (cells.some(value => tableEmail.test(value)) && cells.some(value => tableName.test(value))) {
        nameColumn = cells.findIndex(value => tableName.test(value));
        separator = line.includes('\t') ? '\t' : line.includes('|') ? '|' : null;
        pendingName = '';
        lastUnpaired = null;
        continue;
      }
      const labeledName = nameLabel.test(line);
      const nextName = labeledName ? nameFromSegment(line, false) : cleanName(line);
      if (labeledName && nextName && !labeledOrder) labeledOrder = lastUnpaired ? 'email-first' : 'name-first';
      if (nextName && lastUnpaired && (!labeledName || labeledOrder === 'email-first')) {
        lastUnpaired.name = nextName;
        lastUnpaired = null;
        pendingName = '';
      } else {
        pendingName = nextName;
        lastUnpaired = null;
      }
      continue;
    }

    if (!labeledOrder && emailLabel.test(line) && !nameLabel.test(line)) {
      labeledOrder = pendingName ? 'name-first' : 'email-first';
    }
    const cells = separator ? rawLine.split(separator) : splitColumns(rawLine);
    for (const [index, match] of emails.entries()) {
      const end = match.index + match[0].length;
      const previous = emails[index - 1];
      const next = emails[index + 1];
      const before = line.slice(previous ? previous.index + previous[0].length : 0, match.index);
      const after = line.slice(end).replace(/^\s*[)>{\]]+/, '');
      const bracketed = /[<(]\s*$/.test(before);
      const fieldBefore = nameLabel.test(before);
      const inlineName = nameFromSegment(before, true);
      const followingName = !next ? nameFromSegment(after, false) : '';
      const columnName = emails.length === 1 && nameColumn >= 0 ? cleanName(cells[nameColumn]) : '';
      const row = {
        name: columnName || ((bracketed || fieldBefore) && inlineName) ||
          (index === 0 && pendingName) || inlineName || followingName || '',
        email: match[0].toLowerCase()
      };
      rows.push(row);
      lastUnpaired = !row.name && !next ? row : null;
    }
    pendingName = '';
  }

  if (lastUnpaired && pendingName) lastUnpaired.name = pendingName;
  return rows;
}
