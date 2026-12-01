import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { notificationRecipients, plain } from '../../shared/taskNotifications.ts';

Deno.serve(async (req) => {
  try {
    // Started by the "Daily Task Due Date Reminders" workflow, which runs as an app admin.
    // The URL is public, so the caller is verified from the signed-in session and the admin role.
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const today = new Date();
    const in2Days = new Date(today);
    in2Days.setDate(today.getDate() + 2);
    const todayStr = today.toISOString().split('T')[0];
    const in2DaysStr = in2Days.toISOString().split('T')[0];

    // Only the tasks due in the next two days are read, instead of every task in the app.
    const dueSoonTasks = await base44.asServiceRole.entities.Task.filter({
      completed: false,
      reminder_sent: { $ne: true },
      due_date: { $gte: todayStr, $lte: in2DaysStr },
    }, 'due_date', 500);

    if (dueSoonTasks.length === 0) {
      return Response.json({ message: 'No upcoming due tasks found.' });
    }

    // Group tasks by project
    const byProject = {};
    for (const task of dueSoonTasks) {
      if (!byProject[task.project_id]) byProject[task.project_id] = [];
      byProject[task.project_id].push(task);
    }

    // Only the projects that actually have a task due are read.
    const projectIds = Object.keys(byProject);
    const projects = projectIds.length
      ? await base44.asServiceRole.entities.Project.filter({ id: { $in: projectIds } })
      : [];
    const projectMap = Object.fromEntries(projects.map(p => [p.id, p]));

    let emailsSent = 0;

    for (const [projectId, tasks] of Object.entries(byProject)) {
      const project = projectMap[projectId];
      if (!project) continue;

      // Only registered app users added by the project's own account are notified.
      const recipients = await notificationRecipients(base44.asServiceRole.entities, project);
      if (recipients.length === 0) continue;

      const projectName = plain(project.name, 120) || 'a project';
      const taskList = tasks.map(t => {
        const daysLeft = Math.ceil((new Date(t.due_date) - today) / (1000 * 60 * 60 * 24));
        return `• ${plain(t.title, 200)} — due ${plain(t.due_date, 10)} (${daysLeft === 0 ? 'today' : `in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`})`;
      }).join('\n');

      for (const member of recipients) {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: member.email,
          subject: `⏰ Upcoming task deadlines — ${projectName}`,
          body: `Hi ${member.name},\n\nThe following tasks on "${projectName}" are due soon:\n\n${taskList}\n\nPlease log in to BuilderTrac to review and update task statuses.\n\nThank you,\nBuilderTrac`,
        });
        emailsSent++;
      }

      // Mark tasks as reminder sent
      for (const task of tasks) {
        await base44.asServiceRole.entities.Task.update(task.id, { reminder_sent: true });
      }
    }

    return Response.json({ message: `Sent ${emailsSent} reminder email(s).`, emailsSent });
  } catch (error) {
    console.error('sendTaskDueReminders error:', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
});