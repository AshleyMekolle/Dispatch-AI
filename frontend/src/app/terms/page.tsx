import type { Metadata } from "next";
import { LegalLayout } from "@/components/landing/legal-layout";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Dispatch, a portfolio project.",
};

export default function TermsPage() {
  const email = SITE.author.email;
  return (
    <LegalLayout title="Terms of use" updated="23 December 2026">
      <p>
        Dispatch is a portfolio project built by {SITE.author.name}. By creating an account or
        using it you agree to these terms. If you do not agree, please use the demo page only.
      </p>

      <h2>What Dispatch is</h2>
      <p>
        Dispatch is a demonstration of my work, not a commercial product. It is provided as it
        is, with no warranty and no promise that it will be available, accurate or free of
        errors. I may change it, reset it or take it offline at any time.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Give accurate details and keep your password safe.</li>
        <li>You are responsible for what happens in your account.</li>
        <li>
          Do not put sensitive, confidential or real customer data into Dispatch. It is not
          built or supported for production use.
        </li>
      </ul>

      <h2>Emails you send</h2>
      <p>
        If you connect Gmail and approve a run, real emails are sent from your Google account.
        You are responsible for who you send to, what the messages say, and for following the
        law and Google&apos;s terms. You must have the right to contact the people on your list.
      </p>
      <p>
        Do not use Dispatch to send spam, harassment, deceptive or illegal messages. Dispatch
        only sends after you approve a plan. The demo page sends nothing.
      </p>

      <h2>Simulated actions</h2>
      <p>
        Google Calendar and Notion tasks are simulated. Running them shows a result but does not
        change anything in those apps.
      </p>

      <h2>Limit of liability</h2>
      <p>
        To the extent the law allows, I am not liable for any loss or damage from using Dispatch,
        including emails sent, emails not sent, failed runs or lost data.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using Dispatch at any time. I can suspend or delete accounts at any time.
        To have your data deleted, email <a href={`mailto:${email}`}>{email}</a>.
      </p>

      <h2>Changes and contact</h2>
      <p>
        These terms may change, and the date at the top will change with them. Questions can go
        to <a href={`mailto:${email}`}>{email}</a>.
      </p>
    </LegalLayout>
  );
}
