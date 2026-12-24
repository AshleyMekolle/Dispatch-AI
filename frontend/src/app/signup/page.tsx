"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice } from "@/components/ui";
import { AuthShell } from "@/components/auth/auth-shell";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        workspace_name: workspaceName,
        email,
        password,
      }),
    }).catch(() => null);
    if (!response) {
      setError("Dispatch could not be reached. Check your connection, then try again.");
      setLoading(false);
      return;
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "Check your details, then try again.",
      );
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell
      title="Create account"
      subtitle="You get a workspace of your own. Nothing is sent until you approve it."
      other={{ question: "Already have an account?", label: "Sign in", href: "/login" }}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field
          label="Full name"
          autoComplete="name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Field
          label="Workspace name"
          autoComplete="organization"
          required
          value={workspaceName}
          onChange={(e) => setWorkspaceName(e.target.value)}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters."
        />
        {error && (
          <Notice tone="danger" title="Your account was not created">
            {error}
          </Notice>
        )}
        <Button type="submit" fullWidth loading={loading}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
