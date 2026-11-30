// One AI allowance per account per day, shared by every AI feature so a single
// account can't run up the bill. Used by aiAssist (signed-in users) and by
// guestAccess (a project manager on a share link, charged to the link's owner).
export const DAILY_AI_LIMIT = 60;

export async function consumeAiQuota(entities: any, userId: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const usage = entities.AiUsage;
  const [today] = await usage.filter({ user_id: userId, day });
  if ((today?.count || 0) >= DAILY_AI_LIMIT) return false;
  if (today) await usage.update(today.id, { count: (today.count || 0) + 1 });
  else await usage.create({ user_id: userId, day, count: 1 });
  return true;
}