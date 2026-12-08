// Reads the emails the API sent, from the local Mailpit inbox (http://localhost:8025).
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

type Message = { Subject: string; Text: string; To: { Address: string }[] };

/** The newest email to an address, waiting up to `waitMs` for it to arrive. */
export async function latestEmailTo(address: string, waitMs = 3000): Promise<Message> {
  for (let attempt = 0; attempt < waitMs / 100; attempt++) {
    const res = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}&limit=1`,
    );
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length)
      return (
        await fetch(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`)
      ).json() as Promise<Message>;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No email to ${address} arrived`);
}
