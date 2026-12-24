import type { NormalizedRecipient, RecipientRowIssue, Workflow } from "@/lib/api";
import type { ActionType } from "@/components/app/workspace/action-registry";

/** Made-up people at example.com addresses, used by the landing page and demo. */
export const SAMPLE_RECIPIENTS: NormalizedRecipient[] = [
  { email: "maria@example.com", variables: { name: "Maria", company: "Sunrise Bakery" } },
  { email: "joseph@example.com", variables: { name: "Joseph", company: "Hillside Print Shop" } },
  { email: "aline@example.com", variables: { name: "Aline", company: "" } },
];

export const SAMPLE_SKIPPED_ROWS: RecipientRowIssue[] = [
  { row_number: 4, reason: "invalid email", email: "daniel@example" },
];

/** The one person whose sample email fails, so the demo can show a failure. */
export const SAMPLE_FAILURE_EMAIL = "joseph@example.com";

export const SAMPLE_VALUES: Record<ActionType, Record<string, string>> = {
  send_bulk_email: {
    subject: "New opening hours, {{name}}",
    body: "Hi {{name}},\n\nFrom Monday we open at 8:00 instead of 9:00, so {{company}} can collect orders earlier.\n\nThank you for your business.",
  },
  send_email: {
    to: "maria@example.com",
    subject: "Your order is ready",
    body: "Hello Maria,\n\nYour order is ready to collect. Reply to this email if you have any questions.",
  },
  send_invoice_reminders: {},
  create_calendar_event: {},
  create_notion_page: {},
};

export function samplePlan(
  actionType: ActionType,
  title: string,
  params: Record<string, unknown>,
): Workflow {
  return {
    id: "sample-plan",
    title,
    status: "DRAFT",
    version_id: "sample-version",
    created_at: "2026-01-01T00:00:00Z",
    steps: [
      { id: "sample-step", step_order: 1, action_type: actionType, provider: "GMAIL", params },
    ],
  };
}

export const SAMPLE_BULK_PARAMS = {
  recipients: SAMPLE_RECIPIENTS.map((r) => ({ email: r.email, ...r.variables })),
  ...SAMPLE_VALUES.send_bulk_email,
};
