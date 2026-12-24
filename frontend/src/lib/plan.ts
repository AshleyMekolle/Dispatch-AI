import type { RecipientRowIssue, WorkflowStep } from "@/lib/api";
import { fillTemplate, unusablePlaceholders } from "@/lib/template";

export type Recipient = { email: string; name: string | null; values: Record<string, string> };

export type RecipientCheck = Recipient & {
  /** Columns this person does not have. The server will not send this email. */
  missing: string[];
  /** Columns that are empty. The email is sent with a gap. */
  blank: string[];
  /** This person's finished text, when the plan stores one per person. */
  message?: { subject: string; body: string };
};

export type Problem = { tone: "danger" | "warning"; title: string; detail: string };

export type EmailPlan = {
  /** False for a single email, which is sent exactly as typed. */
  personalized: boolean;
  /** Null when each person has their own. */
  subject: string | null;
  body: string;
  recipients: RecipientCheck[];
  /** How many emails the server will try to send. */
  sendable: number;
  problems: Problem[];
  /** The day the invoices were checked, for invoice reminders. */
  checked?: { on: string; timezone: string };
};

const NAME_COLUMNS = ["name", "full_name", "full name", "first_name", "first name"];

function toRecipient(raw: Record<string, unknown>): Recipient {
  const values = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, String(value ?? "")]),
  );
  const nameKey = Object.keys(values).find((key) => NAME_COLUMNS.includes(key.toLowerCase()));
  return { email: values.email ?? "", name: (nameKey && values[nameKey]) || null, values };
}

export function people(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

export function emails(count: number): string {
  return count === 1 ? "1 email" : `${count} emails`;
}

function listPeople(recipients: Recipient[]): string {
  const names = recipients.slice(0, 3).map((r) => r.name ?? r.email);
  const rest = recipients.length - names.length;
  return rest > 0 ? `${names.join(", ")} and ${rest} more` : names.join(", ");
}

/** The email task in a step, ready to review. Null for tasks that are not email. */
export function readEmailPlan(step: WorkflowStep): EmailPlan | null {
  const { params } = step;
  const subject = String(params.subject ?? "");
  const body = String(params.body ?? "");

  if (step.action_type === "send_email") {
    const recipient = toRecipient({ email: params.to });
    return {
      personalized: false,
      subject,
      body,
      recipients: [{ ...recipient, missing: [], blank: [] }],
      sendable: 1,
      problems: [],
    };
  }
  if (step.action_type === "send_invoice_reminders") {
    const messages = params.messages as {
      email: string;
      customer_name: string;
      subject: string;
      body: string;
    }[];
    const sameSubject = messages.every((m) => m.subject === messages[0].subject);
    return {
      personalized: false,
      subject: sameSubject ? messages[0].subject : null,
      body: "",
      recipients: messages.map((m) => ({
        email: m.email,
        name: m.customer_name,
        values: {},
        missing: [],
        blank: [],
        message: { subject: m.subject, body: m.body },
      })),
      sendable: messages.length,
      problems: [],
      checked: { on: String(params.checked_on), timezone: String(params.timezone) },
    };
  }
  if (step.action_type !== "send_bulk_email") return null;

  const list = Array.isArray(params.recipients) ? params.recipients : [];
  const recipients = list.map((raw): RecipientCheck => {
    const recipient = toRecipient(raw as Record<string, unknown>);
    const segments = [
      ...fillTemplate(subject, recipient.values),
      ...fillTemplate(body, recipient.values),
    ];
    const names = (kind: string) => [
      ...new Set(segments.filter((s) => s.kind === kind).map((s) => s.text)),
    ];
    return { ...recipient, missing: names("missing"), blank: names("blank") };
  });

  const problems: Problem[] = [];
  const columnsWith = (key: "missing" | "blank") => [...new Set(recipients.flatMap((r) => r[key]))];

  for (const column of columnsWith("missing")) {
    const affected = recipients.filter((r) => r.missing.includes(column));
    problems.push({
      tone: "danger",
      title: `${emails(affected.length)} will not be sent`,
      detail: `Your message uses {{${column}}}, but there is no "${column}" column for ${listPeople(affected)}.`,
    });
  }
  for (const column of columnsWith("blank")) {
    const affected = recipients.filter((r) => r.blank.includes(column));
    problems.push({
      tone: "warning",
      title: `${emails(affected.length)} will have a gap`,
      detail: `"${column}" is empty for ${listPeople(affected)}. The email is still sent, with nothing in that place.`,
    });
  }
  for (const placeholder of unusablePlaceholders(`${subject}\n${body}`)) {
    problems.push({
      tone: "warning",
      title: `${placeholder} will not be filled in`,
      detail:
        "Everyone will see it exactly as typed. Use a column name with only letters, numbers and underscores, such as first_name.",
    });
  }

  return {
    personalized: true,
    subject,
    body,
    recipients,
    sendable: recipients.filter((r) => r.missing.length === 0).length,
    problems,
  };
}

/** Turns an upload problem from the server into a plain sentence. */
export function describeSkippedRow(issue: RecipientRowIssue): string {
  const row = `Row ${issue.row_number}`;
  if (issue.reason === "empty row") return `${row}: the row is empty.`;
  if (issue.reason === "missing email") return `${row}: there is no email address.`;
  if (issue.reason === "duplicate email") return `${row}: ${issue.email} is already on the list.`;
  if (issue.reason.startsWith("invalid email")) {
    return `${row}: "${issue.email}" is not a valid email address.`;
  }
  return `${row}: ${issue.reason}.`;
}
