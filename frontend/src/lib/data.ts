import type { AppName } from "@/components/app-icon";

/**
 * "available": the app really connects and runs (Gmail).
 * "simulated": the action exists and can be approved and run, but the run step
 *              is simulated and makes no call to the provider.
 * "planned": nothing is built yet.
 */
export type IntegrationStatus = "available" | "simulated" | "planned";

export const INTEGRATIONS: {
  app: AppName;
  status: IntegrationStatus;
  description: string;
}[] = [
  { app: "Gmail", status: "available", description: "Send one email, or a personal email to everyone in a spreadsheet." },
  { app: "Google Calendar", status: "simulated", description: "Create events. The run step is simulated today." },
  { app: "Notion", status: "simulated", description: "Create pages. The run step is simulated today." },
  { app: "Slack", status: "planned", description: "Post messages and notify channels." },
  { app: "Google Sheets", status: "planned", description: "Read and update rows in spreadsheets." },
  { app: "Google Drive", status: "planned", description: "Create folders and organise files." },
  { app: "HubSpot", status: "planned", description: "Create contacts and update deals." },
  { app: "Airtable", status: "planned", description: "Add and update records." },
  { app: "Stripe", status: "planned", description: "Look up invoices and payments." },
  { app: "WhatsApp", status: "planned", description: "Send approved template messages." },
];
