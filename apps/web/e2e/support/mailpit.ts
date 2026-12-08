// Reads emails the API sent, from the local Mailpit inbox.
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** The newest email to an address, waiting a few seconds for it to arrive. */
export async function latestEmailTo(address: string): Promise<{ Subject: string; Text: string }> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const res = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}&limit=1`,
    );
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length)
      return (await fetch(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`)).json();
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No email to ${address} arrived`);
}
