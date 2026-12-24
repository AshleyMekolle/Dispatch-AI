export type ProviderName = "GMAIL" | "GOOGLE_CALENDAR" | "NOTION" | "SLACK" | "GOOGLE_DRIVE";
export type WorkflowStatus = "DRAFT" | "APPROVED";
export type ExecutionStepStatus = "PENDING" | "RUNNING" | "SUCCESS" | "FAILED" | "SKIPPED" | "CANCELLED";
export type ExecutionStatus = "PENDING" | "RUNNING" | "SUCCESS" | "FAILED" | "CANCELLED";

export type WorkflowStep = {
  id: string;
  step_order: number;
  action_type: string;
  provider: ProviderName;
  params: Record<string, unknown>;
};

export type Workflow = {
  id: string;
  title: string;
  status: WorkflowStatus;
  version_id: string;
  created_at: string;
  steps: WorkflowStep[];
};

export type WorkflowSummary = {
  id: string;
  title: string;
  status: WorkflowStatus;
  action_type: string;
  provider: ProviderName;
  created_at: string;
};

export type ExecutionSummary = {
  id: string;
  workflow_id: string;
  workflow_title: string;
  action_type: string;
  provider: ProviderName;
  status: ExecutionStatus;
  started_at: string | null;
  completed_at: string | null;
};

export type ExecutionStep = {
  id: string;
  action_type: string;
  provider: ProviderName;
  status: ExecutionStepStatus;
  result: Record<string, unknown> | null;
  error_message: string | null;
};

export type Execution = {
  id: string;
  status: ExecutionStatus;
  started_at: string | null;
  completed_at: string | null;
  steps: ExecutionStep[];
};

export type Connection = {
  id: string;
  provider: ProviderName;
  external_account_email: string | null;
  connected_at: string;
};

export type NormalizedRecipient = {
  email: string;
  variables: Record<string, string>;
};

export type RecipientRowIssue = {
  row_number: number;
  reason: string;
  email: string | null;
};

export type RecipientParseResult = {
  recipients: NormalizedRecipient[];
  issues: RecipientRowIssue[];
  total_rows: number;
  valid_count: number;
  issue_count: number;
};

/** A request the server answered with an error. `message` is safe to show. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function errorFrom(response: Response, fallback: string): Promise<ApiError> {
  const error = await response.json().catch(() => null);
  const message = typeof error?.detail === "string" ? error.detail : fallback;
  return new ApiError(message, response.status);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) throw await errorFrom(response, "Something went wrong.");
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function createWorkflow(
  actionType: string,
  params: Record<string, unknown>,
): Promise<Workflow> {
  return request<Workflow>("/workflows", {
    method: "POST",
    body: JSON.stringify({ action_type: actionType, params }),
  });
}

export function listWorkflows(): Promise<WorkflowSummary[]> {
  return request<WorkflowSummary[]>("/workflows");
}

export function listExecutions(): Promise<ExecutionSummary[]> {
  return request<ExecutionSummary[]>("/workflows/executions");
}

export function getWorkflow(id: string): Promise<Workflow> {
  return request<Workflow>(`/workflows/${id}`);
}

export function approveWorkflow(id: string): Promise<Workflow> {
  return request<Workflow>(`/workflows/${id}/approve`, { method: "POST" });
}

export function executeWorkflow(id: string): Promise<Execution> {
  return request<Execution>(`/workflows/${id}/executions`, { method: "POST" });
}

export function listConnections(): Promise<Connection[]> {
  return request<Connection[]>("/connections");
}

export async function getGmailAuthorizeUrl(): Promise<string> {
  const { url } = await request<{ url: string }>("/connections/gmail/authorize");
  return url;
}

export function disconnectConnection(id: string): Promise<void> {
  return request<void>(`/connections/${id}`, { method: "DELETE" });
}

async function upload<T>(path: string, file: File, options?: object): Promise<T> {
  const formData = new FormData();
  formData.append("file", file);
  if (options) formData.append("options", JSON.stringify(options));
  // Not routed through request(): FormData bodies need the browser to set
  // Content-Type itself (with the multipart boundary) — setting it manually
  // would omit the boundary and the backend couldn't parse the body.
  let response: Response;
  try {
    response = await fetch(`/api/backend${path}`, { method: "POST", body: formData });
  } catch {
    throw new Error("Dispatch could not be reached. Check your connection, then try again.");
  }
  if (!response.ok) throw await errorFrom(response, "Couldn't read that file.");
  return response.json();
}

export function parseRecipients(file: File): Promise<RecipientParseResult> {
  return upload("/recipients/parse", file);
}

// Invoice reminders. Every request carries the file again, because the server
// does not keep it and repeats each check itself.

export type DateOrder = "DAY_FIRST" | "MONTH_FIRST";
export type InvoiceGroup = "OVERDUE" | "NOT_DUE" | "SKIPPED" | "BLOCKED";

export type InvoiceOptions = {
  /** Dispatch's field name to the owner's column name. */
  mapping: Record<string, string>;
  timezone: string;
  date_order: DateOrder | null;
};

export type InvoiceColumns = {
  columns: string[];
  suggested_mapping: Record<string, string>;
  sample_rows: Record<string, string>[];
  total_rows: number;
};

export type CheckedInvoice = {
  row_number: number;
  group: InvoiceGroup;
  customer_name: string;
  invoice_number: string;
  reason: string | null;
  email: string | null;
  amount: string | null;
  due_date: string | null;
};

export type InvoiceCheck = {
  today: string;
  date_order_needed: boolean;
  counts: Record<InvoiceGroup, number>;
  overdue_totals: string[];
  rows: CheckedInvoice[];
};

export type ReminderTemplate = { subject: string; body: string };

export type ReminderDraft = {
  email: string;
  customer_name: string;
  invoice_count: number;
  totals: string[];
  subject: string;
  body: string;
  problem: string | null;
};

export type ReminderDrafts = ReminderTemplate & {
  today: string;
  review_id: string;
  max_recipients: number;
  drafts: ReminderDraft[];
};

export function readInvoiceColumns(file: File): Promise<InvoiceColumns> {
  return upload("/invoices/columns", file);
}

export function checkInvoices(file: File, options: InvoiceOptions): Promise<InvoiceCheck> {
  return upload("/invoices/check", file, options);
}

/** Without a template, the server uses its default one and returns it. */
export function draftReminders(
  file: File,
  options: InvoiceOptions,
  template?: ReminderTemplate,
): Promise<ReminderDrafts> {
  return upload("/invoices/drafts", file, { ...options, ...template });
}

export function createReminderPlan(
  file: File,
  options: InvoiceOptions,
  choice: ReminderTemplate & { review_id: string; selected_emails: string[] },
): Promise<Workflow> {
  return upload("/invoices/plans", file, { ...options, ...choice });
}
