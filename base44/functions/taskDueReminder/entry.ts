import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { notificationRecipients, plain } from '../../shared/taskNotifications.ts';

Deno.serve(async (req) => {
  try {
    console.log('PROBE headers:', [...req.headers.keys()].join(','), 'method', req.method);
    const secret = Deno.env.get('AUTOMATION_SECRET');
    if (!secret || req.headers.get('x-automation-secret') !== secret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return Response.json({ message: 'probe ok' });
  } catch (error) {
    console.error('taskDueReminder error:', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
});
