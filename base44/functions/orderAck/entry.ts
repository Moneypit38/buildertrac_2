import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// "Got it" receipts for orders sent from the FASTRAC button.
//
// An order text or email ends with a link to /ack/<token>. The token is a long random secret
// stored on that one log entry, so it is the only way in: a person holding the link can see the
// order they were sent and tap "Got it", and nothing else. No account, nothing else readable.

const TOKEN_RE = /^[a-f0-9]{48}$/;
const json = (body: unknown, status = 200) => Response.json(body, { status });

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const db = base44.asServiceRole.entities;

    const body = await req.json().catch(() => ({}));
    const token = String(body.token ?? '').trim();
    const action = String(body.action ?? 'view');
    if (!TOKEN_RE.test(token)) return json({ error: 'not_found' }, 404);
    if (action !== 'view' && action !== 'confirm') return json({ error: 'bad_request' }, 400);

    const matches = await db.LogEntry.filter({ ack_token: token });
    const entry = matches.find((e: any) => e.ack_token === token && e.is_order);
    if (!entry) return json({ error: 'not_found' }, 404);

    if (action === 'confirm' && !entry.acked_at) {
      entry.acked_at = new Date().toISOString();
      await db.LogEntry.update(entry.id, { acked_at: entry.acked_at });
    }

    const project = entry.project_id
      ? await db.Project.get(entry.project_id).catch(() => null)
      : null;

    return json({
      project_name: String(project?.name ?? '').slice(0, 120),
      from_name: String(entry.author_name ?? '').slice(0, 120),
      message: String(entry.summary ?? '').slice(0, 2000),
      acked_at: entry.acked_at ?? null,
    });
  } catch (error) {
    console.error('orderAck error:', error);
    return json({ error: 'server_error' }, 500);
  }
});
