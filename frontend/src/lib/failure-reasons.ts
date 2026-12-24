/** Plain words for the error messages the Gmail integration can return. */
export function plainReason(error: string | null | undefined): string {
  if (!error) return "Gmail did not say why.";
  if (/no gmail account is connected/i.test(error)) {
    return "Gmail is not connected. Connect it on the Integrations page, then set up the task again.";
  }
  if (/no refresh token|token endpoint|refresh_token|rejected credentials/i.test(error)) {
    return "Gmail no longer accepts this connection. Reconnect it on the Integrations page.";
  }
  if (/rate limit/i.test(error)) {
    return "Gmail's sending limit was reached, so Dispatch stopped here.";
  }
  const missing = error.match(/missing template variable\(s\): (.+)/i);
  if (missing) return `The message needs "${missing[1]}", but the list has no such column.`;

  const status = Number(error.match(/failed with status (\d+)/i)?.[1]);
  if (status === 400) return "Gmail did not accept this email. Check the address.";
  if (status >= 500) return "Gmail had a problem on its side.";
  if (status) return `Gmail could not send this email (error ${status}).`;
  return error;
}
