/**
 * Fills {{column}} placeholders the same way the server does
 * (backend/app/integrations/gmail/templating.py): only letters, numbers and
 * underscores count as a placeholder, a column the person does not have stops
 * that email, and an empty value is filled in as nothing.
 */
const PLACEHOLDER = /\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu;
const LOOKS_LIKE_PLACEHOLDER = /\{\{[^{}]*\}\}/g;

export type Segment = { kind: "text" | "filled" | "blank" | "missing"; text: string };

export function fillTemplate(template: string, values: Record<string, string>): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of template.matchAll(PLACEHOLDER)) {
    if (match.index > last) {
      segments.push({ kind: "text", text: template.slice(last, match.index) });
    }
    const name = match[1];
    if (!Object.hasOwn(values, name)) segments.push({ kind: "missing", text: name });
    else if (values[name].trim() === "") segments.push({ kind: "blank", text: name });
    else segments.push({ kind: "filled", text: values[name] });
    last = match.index + match[0].length;
  }
  if (last < template.length) segments.push({ kind: "text", text: template.slice(last) });
  return segments;
}

/** Whether a column name can be used as a placeholder at all. */
export function isUsableColumn(name: string): boolean {
  return /^[\p{L}\p{N}_]+$/u.test(name);
}

/** Text such as {{First Name}} that the server leaves in the message as typed. */
export function unusablePlaceholders(template: string): string[] {
  const found = template.match(LOOKS_LIKE_PLACEHOLDER) ?? [];
  return [...new Set(found.filter((p) => !isUsableColumn(p.slice(2, -2).trim())))];
}
