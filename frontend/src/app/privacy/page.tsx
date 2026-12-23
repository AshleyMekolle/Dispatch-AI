import type { Metadata } from "next";
import { LegalLayout } from "@/components/landing/legal-layout";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What data Dispatch stores, why, and how to have it removed.",
};

export default function PrivacyPage() {
  const email = SITE.author.email;
  return (
    <LegalLayout title="Privacy policy" updated="23 December 2026">
      <p>
        Dispatch is a portfolio project built by {SITE.author.name}. It is not a commercial
        service. This page explains what data it handles. Questions or requests can go to{" "}
        <a href={`mailto:${email}`}>{email}</a>.
      </p>
      <p>
        Please do not put sensitive or confidential information into Dispatch. Use the demo
        page if you only want to look around: it uses sample data and stores nothing.
      </p>

      <h2>What Dispatch stores</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your name, email address, workspace name, and your
          password. The password is stored only as a bcrypt hash, never in plain text.
        </li>
        <li>
          <strong>What you create:</strong> the details of each automation, such as recipient
          email addresses, names and other columns from a spreadsheet you upload, email
          subjects and message text, and the title and text of calendar events or Notion pages.
        </li>
        <li>
          <strong>Run records:</strong> when a run happened, whether it succeeded, and the
          result of each step. For an email that includes the recipient address, whether it was
          sent, and Gmail&apos;s message ID or the error.
        </li>
        <li>
          <strong>If you connect Gmail:</strong> the email address of your Google account and
          the OAuth access and refresh tokens Google gives Dispatch. The tokens are encrypted
          in the database.
        </li>
        <li>
          <strong>Server logs:</strong> each request is logged with a request ID, the path, the
          result code and how long it took. The hosting server may also record IP addresses in
          its access logs. The application does not write message text or Google tokens to its
          logs.
        </li>
      </ul>

      <h2>Spreadsheet uploads</h2>
      <p>
        A CSV or Excel file you upload is read in memory to check it and is not saved as a
        file. The recipients from it that you put into an automation are saved as part of that
        automation.
      </p>

      <h2>Cookies</h2>
      <p>
        Dispatch sets two cookies, only when you sign in, to keep you signed in: a short-lived
        access token and a longer-lived refresh token. Both are marked httpOnly, so scripts on
        the page cannot read them. There are no analytics, advertising or tracking cookies and
        no third-party scripts.
      </p>

      <h2>Google user data</h2>
      <p>If you connect Gmail, Dispatch asks Google for these permissions:</p>
      <ul>
        <li>
          <strong>Send email on your behalf</strong> (gmail.send), used only to send the emails
          in automations that you approved.
        </li>
        <li>
          <strong>Your email address and sign-in identity</strong> (email, openid), used only to
          show which Google account is connected.
        </li>
      </ul>
      <p>
        Dispatch does not read, list, search or delete the email in your mailbox. It does not
        sell Google user data, use it for advertising, or use it to train any model. Dispatch&apos;s
        use and transfer of information received from Google APIs adheres to the{" "}
        <a
          href="https://developers.google.com/terms/api-services-user-data-policy"
          target="_blank"
          rel="noopener noreferrer"
        >
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>
      <p>
        You can disconnect Gmail on the Integrations page, which deletes the stored tokens from
        the database. That does not tell Google to revoke the permission, so to fully revoke it
        also remove Dispatch on your{" "}
        <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
          Google account permissions page
        </a>
        .
      </p>

      <h2>Who can see your data</h2>
      <ul>
        <li>Me, as the developer, because I have access to the database.</li>
        <li>Google, when you use Gmail, because your emails are sent through Google.</li>
        <li>The hosting and database providers that run Dispatch.</li>
      </ul>
      <p>I do not sell or share your data for any other purpose.</p>

      <h2>Keeping and deleting your data</h2>
      <p>
        Your data stays until it is deleted. There is no delete-account button yet. Email{" "}
        <a href={`mailto:${email}`}>{email}</a> and I will delete your account and the data
        linked to it.
      </p>

      <h2>Security</h2>
      <p>
        Passwords are hashed, Google tokens are encrypted in the database, and session tokens
        are kept in httpOnly cookies. No system is perfectly secure, and this is a portfolio
        project, so please keep sensitive data out of it.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, the date at the top will change with it.</p>
    </LegalLayout>
  );
}
