const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  internalDate: string;
  payload?: GmailPayload;
  labelIds?: string[];
}

interface GmailPayload {
  headers: Array<{ name: string; value: string }>;
  body?: { data?: string };
  parts?: GmailPayload[];
  mimeType?: string;
}

interface GmailListResponse {
  messages?: Array<{ id: string; threadId: string }>;
  nextPageToken?: string;
}

async function gmailFetch<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${GMAIL_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gmail API error ${res.status}: ${err}`);
  }
  return res.json() as Promise<T>;
}

export async function listMessages(
  token: string,
  query: string,
  maxResults = 20
): Promise<Array<{ id: string; threadId: string }>> {
  const params = new URLSearchParams({
    q: query,
    maxResults: String(maxResults),
  });
  const data = await gmailFetch<GmailListResponse>(
    `/messages?${params.toString()}`,
    token
  );
  return data.messages ?? [];
}

export async function getMessage(
  token: string,
  messageId: string
): Promise<GmailMessage> {
  return gmailFetch<GmailMessage>(
    `/messages/${messageId}?format=full`,
    token
  );
}

export function getHeader(msg: GmailMessage, name: string): string {
  return (
    msg.payload?.headers?.find(
      (h) => h.name.toLowerCase() === name.toLowerCase()
    )?.value ?? ""
  );
}

export function getEmailBody(msg: GmailMessage): string {
  function extractText(payload: GmailPayload): string {
    if (payload.body?.data) {
      try {
        return atob(payload.body.data.replace(/-/g, "+").replace(/_/g, "/"));
      } catch {
        return "";
      }
    }
    if (payload.parts) {
      for (const part of payload.parts) {
        if (
          part.mimeType === "text/plain" ||
          part.mimeType === "text/html" ||
          part.mimeType?.startsWith("multipart/")
        ) {
          const text = extractText(part);
          if (text) return text;
        }
      }
    }
    return "";
  }
  if (!msg.payload) return msg.snippet ?? "";
  return extractText(msg.payload) || msg.snippet;
}

export async function fetchAllBusinessEmails(
  token: string,
  maxResults = 15
): Promise<GmailMessage[]> {
  const queries = [
    // Material invoices
    "subject:(Rechnung OR Invoice OR Rechnungsnummer OR Auftragsbestätigung OR Lieferschein) -from:no-reply@wix.com -from:no-reply@wixstores.com -from:no-reply@sumup.com",
    // Wix orders
    "from:(no-reply@wix.com OR no-reply@wixstores.com OR orders@wix.com) subject:(order OR bestellung OR payment)",
    // SumUp receipts
    "from:(no-reply@sumup.com OR receipts@sumup.com OR support@sumup.com)",
  ];

  const allMessageRefs = await Promise.all(
    queries.map((q) => listMessages(token, q, maxResults))
  );

  const seen = new Set<string>();
  const uniqueRefs: Array<{ id: string; threadId: string }> = [];
  for (const refs of allMessageRefs) {
    for (const ref of refs) {
      if (!seen.has(ref.id)) {
        seen.add(ref.id);
        uniqueRefs.push(ref);
      }
    }
  }

  // Fetch full messages in parallel (limit to 30 total)
  const limited = uniqueRefs.slice(0, 30);
  const messages = await Promise.all(
    limited.map((ref) => getMessage(token, ref.id))
  );
  return messages;
}
