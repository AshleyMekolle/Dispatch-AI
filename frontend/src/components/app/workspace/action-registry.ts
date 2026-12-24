export type ActionType =
  | "send_email"
  | "send_bulk_email"
  | "send_invoice_reminders"
  | "create_calendar_event"
  | "create_notion_page";

export type FieldConfig =
  | {
      name: string;
      label: string;
      kind: "text" | "email" | "datetime-local";
      placeholder?: string;
    }
  | { name: string; label: string; kind: "textarea"; placeholder?: string }
  // Uploads and parses a CSV/XLSX recipient list — handled specially by
  // ActionForm, not a plain text input.
  | { name: string; label: string; kind: "recipients"; placeholder?: string };

export type ActionConfig = {
  type: ActionType;
  label: string;
  description: string;
  app: string;
  /**
   * true when the run really talks to the provider. Simulated tasks stay here so
   * old runs remain readable in History, but they are not offered anywhere.
   */
  live: boolean;
  /** true when the public demo has a sample plan for this task. */
  inDemo: boolean;
  /** Empty for tasks with their own screens. */
  fields: FieldConfig[];
};

export const ACTIONS: ActionConfig[] = [
  {
    type: "send_email",
    label: "Send an email",
    description: "Write one email and send it from your own Gmail account.",
    app: "Gmail",
    live: true,
    inDemo: true,
    fields: [
      { name: "to", label: "To", kind: "email", placeholder: "someone@example.com" },
      { name: "subject", label: "Subject", kind: "text" },
      { name: "body", label: "Message", kind: "textarea" },
    ],
  },
  {
    type: "send_bulk_email",
    label: "Send a bulk email",
    description: "Upload a spreadsheet and send each person their own email, with their details filled in.",
    app: "Gmail",
    live: true,
    inDemo: true,
    fields: [
      { name: "recipients", label: "Recipient list", kind: "recipients" },
      { name: "subject", label: "Subject", kind: "text", placeholder: "Thank you, {{name}}" },
      {
        name: "body",
        label: "Message",
        kind: "textarea",
        placeholder: "Hi {{name}}, thank you for your order.",
      },
    ],
  },
  {
    type: "send_invoice_reminders",
    label: "Send invoice reminders",
    description: "Upload your invoices and email the customers whose payment is overdue.",
    app: "Gmail",
    live: true,
    inDemo: false,
    fields: [],
  },
  {
    type: "create_calendar_event",
    label: "Create a calendar event",
    description: "Add an event to Google Calendar. The run is simulated.",
    app: "Google Calendar",
    live: false,
    inDemo: false,
    fields: [
      { name: "title", label: "Title", kind: "text" },
      { name: "start_time", label: "Date & time", kind: "datetime-local" },
    ],
  },
  {
    type: "create_notion_page",
    label: "Create a Notion page",
    description: "Add a new page to Notion. The run is simulated.",
    app: "Notion",
    live: false,
    inDemo: false,
    fields: [
      { name: "title", label: "Title", kind: "text" },
      { name: "content", label: "Content", kind: "textarea" },
    ],
  },
];

/** The tasks people can start. Simulated tasks are left out. */
export const PICKABLE_ACTIONS = ACTIONS.filter((a) => a.live);

/** The tasks the public demo offers. */
export const DEMO_ACTIONS = PICKABLE_ACTIONS.filter((a) => a.inDemo);

export function isInDemo(type: string | null | undefined): type is ActionType {
  return DEMO_ACTIONS.some((a) => a.type === type);
}

export function isPickable(type: string | null | undefined): type is ActionType {
  return PICKABLE_ACTIONS.some((a) => a.type === type);
}

export function actionFor(type: ActionType): ActionConfig {
  const action = ACTIONS.find((a) => a.type === type);
  if (!action) throw new Error(`Unknown action type: ${type}`);
  return action;
}
