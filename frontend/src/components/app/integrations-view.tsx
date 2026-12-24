"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Notice, Panel, StatusLabel } from "@/components/ui";
import { disconnectConnection, getGmailAuthorizeUrl, type Connection } from "@/lib/api";

const CONNECTION_ERRORS: Record<string, string> = {
  invalid_state: "The link expired. Connect again.",
  no_membership: "We could not find your workspace. Sign in again, then connect.",
  google_rejected: "Google declined the request. Connect again.",
};

export function IntegrationsView({ initialConnections }: { initialConnections: Connection[] }) {
  const [connections, setConnections] = useState(initialConnections);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const connectionError = searchParams.get("connection_error");
  const gmail = connections.find((c) => c.provider === "GMAIL");
  const justConnected = searchParams.get("connected") === "gmail" && gmail;

  async function handleConnect() {
    setError(null);
    setBusy(true);
    try {
      window.location.href = await getGmailAuthorizeUrl();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try again.");
      setBusy(false);
    }
  }

  async function handleDisconnect(id: string) {
    setError(null);
    setBusy(true);
    try {
      await disconnectConnection(id);
      setConnections((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {justConnected && (
        <Notice tone="success" title="Gmail is connected">
          Approved plans can now send real email from this account.
        </Notice>
      )}
      {connectionError && !gmail && (
        <Notice tone="danger" title="Gmail was not connected">
          {CONNECTION_ERRORS[connectionError] ?? "Connect again."}
        </Notice>
      )}
      {error && (
        <Notice tone="danger" title="That did not work">
          {error}
        </Notice>
      )}

      <Panel
        title="Gmail"
        aside={
          gmail ? (
            <StatusLabel tone="success">Connected</StatusLabel>
          ) : (
            <StatusLabel tone="neutral">Not connected</StatusLabel>
          )
        }
      >
        {gmail ? (
          <>
            <p className="break-words text-ink">
              Emails are sent from {gmail.external_account_email ?? "your Google account"}.
            </p>
            <p className="mt-1 text-detail text-muted">
              Disconnecting stops all sending until you connect again.
            </p>
            <div className="mt-4">
              <Button variant="outline" onClick={() => handleDisconnect(gmail.id)} loading={busy}>
                Disconnect Gmail
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-ink">
              Connect your Google account so approved plans can send from your own address.
            </p>
            <p className="mt-1 text-detail text-muted">
              Dispatch can send email for you. It cannot read your inbox.
            </p>
            <div className="mt-4">
              <Button onClick={handleConnect} loading={busy}>
                Connect Gmail
              </Button>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
