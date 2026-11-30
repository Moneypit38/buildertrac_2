import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { consumeAiQuota } from '../../shared/aiUsage.ts';
import { ORDER_SCHEMA, TASK_LIST_SCHEMA, escape, orderPrompt, taskListPrompt } from '../../shared/aiPrompts.ts';

// Narrow, app-specific AI helpers for the BuilderTrac UI.
// The model is called server-side so the client never talks to the integration directly.
//
//   tasks   -> task list for a project          (task generator)
//   photo   -> title + description for a photo  (site photo upload)
//   company -> public company details           (portfolio logo lookup)
//   order   -> tidy a dictated materials order  (Order button on a job)

const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });

    // Every AI call costs the owner money, so only approved accounts may use it.
    // The app owner (admin) always passes; anyone else needs an entry in AI access.
    if (user.role !== 'admin') {
      const email = String(user.email || '').trim().toLowerCase();
      const allowed = email
        ? await base44.asServiceRole.entities.AiAccess.filter({ email, approved: true })
        : [];
      if (!allowed?.length) return Response.json({ error: 'ai_not_enabled' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = clean(body.action, 40);
    if (!['tasks', 'order', 'photo', 'company'].includes(action)) {
      return Response.json({ error: 'unknown_action' }, { status: 400 });
    }

    // Each account gets a daily allowance of AI requests, so one account can't run up the bill.
    if (!(await consumeAiQuota(base44.asServiceRole.entities, user.id))) {
      return Response.json({ error: 'daily_limit' }, { status: 429 });
    }

    if (action === 'tasks') {
      const projectName = clean(body.project_name, 200);
      const context = clean(body.context, 1000);
      const existing = (Array.isArray(body.existing_tasks) ? body.existing_tasks : [])
        .map((t: unknown) => clean(t, 120)).filter(Boolean).slice(0, 40);
      if (!projectName && !context) return Response.json({ error: 'empty' }, { status: 400 });

      const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: taskListPrompt({ projectName, context, existing }),
        response_json_schema: TASK_LIST_SCHEMA,
      });

      const tasks = Array.isArray(result?.tasks) ? result.tasks : [];
      return Response.json({
        tasks: tasks.slice(0, 12).map((t: any) => ({
          title: clean(t?.title, 200),
          description: clean(t?.description, 1000),
          priority: ['high', 'medium', 'low'].includes(t?.priority) ? t.priority : 'medium',
          subtasks: (Array.isArray(t?.subtasks) ? t.subtasks : []).map((s: unknown) => clean(s, 200)).filter(Boolean).slice(0, 10),
        })).filter((t: any) => t.title),
      });
    }

    if (action === 'order') {
      const text = clean(body.text, 3000);
      const projectName = clean(body.project_name, 200);
      if (!text) return Response.json({ error: 'empty' }, { status: 400 });

      const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: orderPrompt({ projectName, text }),
        response_json_schema: ORDER_SCHEMA,
      });

      return Response.json({ items: clean(result?.items, 3000) });
    }

    if (action === 'photo') {
      const fileUrl = clean(body.file_url, 2000);
      if (!/^https:\/\/[^\s]+$/.test(fileUrl)) return Response.json({ error: 'bad_file' }, { status: 400 });

      const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: 'You are a construction site inspector. Analyze this construction site photo. Provide a concise title (5-8 words) and a detailed description (2-3 sentences) of what you see — construction activity, materials, equipment, progress stage, and any notable conditions. Be specific and professional.',
        file_urls: [fileUrl],
        response_json_schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
          },
          required: ['title', 'description'],
        },
      });

      return Response.json({
        title: clean(result?.title, 200),
        description: clean(result?.description, 1000),
      });
    }

    if (action === 'company') {
      const name = clean(body.name, 120);
      if (!name) return Response.json({ error: 'empty' }, { status: 400 });

      const result: any = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `A user typed a company name: "${escape(name)}". Use web search to identify this real company and gather its public details. Return JSON with: the official website domain (bare, like "hammonddev.com"), the general/office phone number, a public contact email, and the business/office street address. Use an empty string for anything you cannot confidently find.`,
        add_context_from_internet: true,
        model: 'gemini_3_flash',
        response_json_schema: {
          type: 'object',
          properties: {
            company_name: { type: 'string' },
            website: { type: 'string' },
            contact_phone: { type: 'string' },
            contact_email: { type: 'string' },
            business_address: { type: 'string' },
          },
          required: ['company_name', 'website', 'contact_phone', 'contact_email', 'business_address'],
        },
      });

      return Response.json({
        company_name: clean(result?.company_name, 200),
        website: clean(result?.website, 200),
        contact_phone: clean(result?.contact_phone, 60),
        contact_email: clean(result?.contact_email, 200),
        business_address: clean(result?.business_address, 300),
      });
    }

    return Response.json({ error: 'unknown_action' }, { status: 400 });
  } catch (error: any) {
    console.error('aiAssist error:', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
}