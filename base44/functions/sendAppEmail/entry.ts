import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// The app's two outbound mails, sent server-side only. Neither takes a recipient from the
// request: the share invite mails the address stored on a link the caller owns and only when
// that person is already on file for the caller's account, and the deletion request always
// goes to the app's own support address.
//
//   share_invite      -> { token }  (signed-in owner of that link)
//   account_deletion  -> {}  (signed-in account only; the address comes from the session)

const SUPPORT_EMAIL = 'support@buildertrac.app';
const PUBLIC_URL = 'https://mybuildertrac.base44.app';
const EMAIL_RE = /^[^\s@,;<>"]{1,64}@[^\s@,;<>"]{1,190}\.[a-z]{2,24}$/i;
const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
// Text that goes inside a mail body: one plain line, no markup and no line breaks, so a
// caller-supplied name can't add sections or links of its own to the mail.
const plain = (v: unknown, max: number) =>
  String(v ?? '').replace(/[<>\r\n\t\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
// One account can send a limited number of invites a day, to a limited number of addresses,
// and not repeat the same link at once.
const MAX_INVITES_PER_DAY = 25;
const MAX_INVITES_PER_RECIPIENT = 3;
const MAX_INVITES_GLOBAL_PER_HOUR = 40;
const INVITE_COOLDOWN_MS = 60_000;
// The public deletion page can't require sign-in, so it is throttled instead: one request per
// address per day, and a cap on the total sent to support per hour.
const DELETION_PER_EMAIL_MS = 24 * 60 * 60 * 1000;
const DELETION_GLOBAL_PER_HOUR = 20;
// Support is told about deletion requests in one summary an hour, never one mail per request,
// so the public form can't be used to fill the inbox.
const DELETION_DIGEST_INTERVAL_MS = 60 * 60 * 1000;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = clean(body.action, 40);

    if (action === 'account_deletion') {
      // Only the signed-in account itself can request deletion, so a stranger can't write
      // requests or trigger mail. The address always comes from the session, never the body.
      const user = await base44.auth.me().catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });
      const email = clean(user.email, 200).toLowerCase();
      if (!EMAIL_RE.test(email)) return Response.json({ error: 'bad_email' }, { status: 400 });

      const db = base44.asServiceRole.entities;
      const now = Date.now();
      const recent = await db.DeletionRequest.list('-created_date', 100);
      const age = (r: any) => now - (Date.parse(r.requested_at || r.created_date || '') || 0);
      // Same address already asked today: report success without mailing support again.
      if (recent.some((r: any) => r.email === email && age(r) < DELETION_PER_EMAIL_MS)) {
        return Response.json({ ok: true });
      }
      if (recent.filter((r: any) => age(r) < 60 * 60 * 1000).length >= DELETION_GLOBAL_PER_HOUR) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }
      await db.DeletionRequest.create({ email, requested_at: new Date(now).toISOString(), notified: false });

      // Every request is saved, but support gets at most one summary an hour, listing everything
      // still waiting. A stranger filling the form can add requests, not a stream of mail.
      const pending = await db.DeletionRequest.filter({ notified: { $ne: true } }, '-created_date', 50);
      const lastSent = (await db.DeletionRequest.filter({ notified: true }, '-requested_at', 1))?.[0];
      const lastSentAt = Date.parse(lastSent?.requested_at || lastSent?.created_date || '') || 0;
      if (pending.length && now - lastSentAt > DELETION_DIGEST_INTERVAL_MS) {
        const lines = pending
          .map((r: any) => `• ${clean(r.email, 200)} (asked ${clean(r.requested_at || r.created_date, 16).replace('T', ' ')})`)
          .join('\n');
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: SUPPORT_EMAIL,
          subject: pending.length === 1 ? 'Account Deletion Request' : `Account Deletion Requests (${pending.length})`,
          body: `Account deletion requested for:\n\n${lines}\n\nPlease delete each account and all associated data within 30 days.`,
        });
        await db.DeletionRequest.updateMany({ notified: { $ne: true } }, { $set: { notified: true } });
      }
      return Response.json({ ok: true });
    }

    if (action === 'share_invite') {
      const user = await base44.auth.me().catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });

      const token = clean(body.token, 200);
      if (!/^[a-f0-9]{40,128}$/.test(token)) return Response.json({ error: 'invalid_link' }, { status: 400 });

      const db = base44.asServiceRole.entities;
      const found = await db.ShareLink.filter({ token });
      const link = found?.[0];
      if (!link || link.active === false) return Response.json({ error: 'invalid_link' }, { status: 404 });
      // Only the account that created the link may mail it. owner_id is a client-writable field
      // and is deliberately not accepted here.
      if (link.created_by_id !== user.id) {
        return Response.json({ error: 'not_allowed' }, { status: 403 });
      }

      // The link's own name fields are written by whoever created the link, so they are never
      // used as mail wording. The mail only goes out when the project or portfolio the link
      // points at is really owned by the caller, and its name comes from that stored record.
      const owns = (rec: any) => !!rec && (rec.created_by_id === user.id || rec.owner_id === user.id);
      let label = '';
      if (link.scope === 'project' && link.project_id) {
        const proj = await db.Project.get(link.project_id).catch(() => null);
        if (!owns(proj)) return Response.json({ error: 'not_allowed' }, { status: 403 });
        label = plain(proj.name, 200);
      } else {
        const portfolio = link.portfolio_id
          ? await db.Portfolio.get(link.portfolio_id).catch(() => null)
          : (await db.Portfolio.filter({ name: clean(link.portfolio_name, 200) })).find((p: any) => p.created_by_id === user.id) || null;
        if (!owns(portfolio)) return Response.json({ error: 'not_allowed' }, { status: 403 });
        label = plain(portfolio.name, 200);
      }
      label = label || 'a project';

      // This app's mail must not work as a relay: cap the invites one account sends in a day,
      // cap how many go to the same address, and don't send the same link again within a minute.
      const to = clean(link.guest_email, 200).toLowerCase();
      if (!EMAIL_RE.test(to)) return Response.json({ error: 'bad_email' }, { status: 400 });

      // The address on a link is typed by whoever created the link, so it is never mailed cold.
      // It must belong to someone the caller already has on file: a registered user, one of the
      // caller's own saved contacts, or a person already on one of the caller's projects or
      // portfolios. Anyone else still gets the link to copy or text.
      const sameAddress = (v: unknown) => String(v ?? '').trim().toLowerCase() === to;
      const isKnownRecipient = async () => {
        const users = await db.User.filter({ email: to }).catch(() => []);
        if (Array.isArray(users) && users.length) return true;
        const contacts = await db.Contact.filter({ created_by_id: user.id });
        if (contacts.some((c: any) => sameAddress(c.email))) return true;
        const [projectMembers, portfolioMembers] = await Promise.all([
          db.ProjectMember.filter({ created_by_id: user.id }),
          db.PortfolioMember.filter({ created_by_id: user.id }),
        ]);
        return [...projectMembers, ...portfolioMembers].some((m: any) => sameAddress(m.user_email));
      };
      if (!(await isKnownRecipient())) {
        return Response.json({ ok: true, emailed: false, reason: 'recipient_not_saved' });
      }

      // A cap across the whole app, so a stack of fresh accounts can't each get their own allowance.
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const recentAppWide = await db.ShareLink.filter({ invite_sent_at: { $gte: hourAgo } });
      if (recentAppWide.length >= MAX_INVITES_GLOBAL_PER_HOUR) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }

      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      const since = new Date(dayAgo).toISOString();
      const mine = await db.ShareLink.filter({ created_by_id: user.id });
      if (mine.filter((l: any) => String(l.created_date || '') >= since).length > MAX_INVITES_PER_DAY) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }
      const sentToSameAddress = mine.filter((l: any) =>
        String(l.guest_email || '').trim().toLowerCase() === to &&
        (Date.parse(l.invite_sent_at || '') || 0) > dayAgo
      ).length;
      if (sentToSameAddress >= MAX_INVITES_PER_RECIPIENT) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }
      if (Date.now() - (Date.parse(link.invite_sent_at || '') || 0) < INVITE_COOLDOWN_MS) {
        return Response.json({ error: 'rate_limited' }, { status: 429 });
      }

      // No caller-supplied wording in the body: only the owner's name and the stored project or
      // portfolio name, both written by this app, go into the mail.
      const ownerName = plain(user.full_name || user.email, 120) || 'Your contractor';

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to,
          subject: `${ownerName} shared a project with you on BuilderTrac`,
          body: `Hi,\n\n${ownerName} has shared "${label}" with you on BuilderTrac.\n\nOpen it here — no account or sign-up needed:\n${PUBLIC_URL}/g/${token}\n\nIf it opens the BuilderTrac app instead, press and hold the link and choose Open in Safari.\n\nKeep this link private. Anyone who has it can open the project.\n\n— BuilderTrac`,
        });
      } catch (mailError: any) {
        // The link is already created; the caller falls back to copying or texting it.
        console.error('share invite email failed:', mailError?.message || mailError);
        return Response.json({ ok: true, emailed: false });
      }

      try { await db.ShareLink.update(link.id, { invite_sent_at: new Date().toISOString() }); } catch (_e) { /* cooldown only */ }

      return Response.json({ ok: true, emailed: true });
    }

    return Response.json({ error: 'unknown_action' }, { status: 400 });
  } catch (error: any) {
    console.error('sendAppEmail error:', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
}