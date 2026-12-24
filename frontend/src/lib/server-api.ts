import { cookies } from "next/headers";
import type { Connection, ExecutionSummary, WorkflowSummary } from "@/lib/api";
import { ACCESS_TOKEN_COOKIE, backendUrl } from "@/lib/session";

/** Null means the request failed, so pages can tell an error from an empty list. */
async function serverRequest<T>(path: string): Promise<T | null> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) return null;

  const response = await fetch(backendUrl(`/api/v1${path}`), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return response.json();
}

export async function getWorkflowsServer(): Promise<WorkflowSummary[] | null> {
  return serverRequest<WorkflowSummary[]>("/workflows?limit=500");
}

export async function getExecutionsServer(): Promise<ExecutionSummary[] | null> {
  return serverRequest<ExecutionSummary[]>("/workflows/executions?limit=500");
}

export async function getConnectionsServer(): Promise<Connection[] | null> {
  return serverRequest<Connection[]>("/connections");
}
