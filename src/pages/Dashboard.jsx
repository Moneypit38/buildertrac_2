import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useClientAccess } from "../hooks/useClientAccess";
import StatCards from "../components/StatCards";
import ProjectCard from "../components/ProjectCard";
import { HardHat, Layers, FolderPlus, Sparkles, UserPlus, Building2, CheckCircle2, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useUnreadDMs } from "@/hooks/useChatBadge";
import FollowUpList from "@/components/FollowUpList";
import { MessageCircle } from "lucide-react";
import { usePullToRefresh } from "../hooks/usePullToRefresh";
import { isUnseenRecent, useSeenIds } from "../lib/viewedContext";
import { motion } from "framer-motion";
import TaskCalendar from "../components/TaskCalendar";
import { Camera } from "lucide-react";
import { useSharedJobs } from "@/hooks/useSharedJobs";
import { SharedProjectCards } from "@/components/SharedCards";
import FileImage from "@/components/FileImage";



export default function Dashboard() {
  const { allowedProjectIds, isLoading: accessLoading } = useClientAccess();
  const { seenPhotoIds, seenDocIds } = useSeenIds();
  const qc = useQueryClient();
  const unreadDMs = useUnreadDMs();

  const { refreshing, touchHandlers } = usePullToRefresh(() => qc.invalidateQueries());
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: () => base44.entities.Project.list() });
  const { data: portfolios = [] } = useQuery({ queryKey: ["portfolios"], queryFn: () => base44.entities.Portfolio.list() });
  const { data: tasks = [] } = useQuery({ queryKey: ["tasks"], queryFn: () => base44.entities.Task.list(), staleTime: 0 });
  const { data: docs = [] } = useQuery({ queryKey: ["documents"], queryFn: () => base44.entities.Document.list() });
  const { data: photos = [] } = useQuery({ queryKey: ["photos"], queryFn: () => base44.entities.SitePhoto.list() });
  const { data: notes = [] } = useQuery({ queryKey: ["notes"], queryFn: () => base44.entities.Note.list() });
  const { data: appointments = [] } = useQuery({ queryKey: ["appointments"], queryFn: () => base44.entities.Appointment.list() });

  // Jobs other people shared with this user (added from an invite link): merged in like native data.
  const shared = useSharedJobs();
  const sharedProjects = shared.flatMap(s => (s.data.projects || []).map(p => ({ ...p, __token: s.job.token })));
  const sharedTasks = sharedProjects.flatMap(p => (p.tasks || []).map(t => ({ ...t, project_id: p.id })));
  const sharedDocs = sharedProjects.flatMap(p => (p.docs || []).map(d => ({ ...d, project_id: p.id })));
  const sharedPhotos = sharedProjects.flatMap(p => (p.photos || []).map(ph => ({ ...ph, project_id: p.id })));
  const sharedAppts = sharedProjects.flatMap(p => (p.appointments || []).map(a => ({ ...a, project_id: p.id })));
  const projectLinks = Object.fromEntries(sharedProjects.map(p => [p.id, `/shared/${p.__token}?project=${p.id}`]));

  const visibleProjects = [...(allowedProjectIds ? projects.filter(p => allowedProjectIds.includes(p.id)) : projects), ...sharedProjects];
  const visibleTasks = [...(allowedProjectIds ? tasks.filter(t => allowedProjectIds.includes(t.project_id)) : tasks), ...sharedTasks];
  const visibleDocs = [...(allowedProjectIds ? docs.filter(d => allowedProjectIds.includes(d.project_id)) : docs), ...sharedDocs];
  const visiblePhotos = [...(allowedProjectIds ? photos.filter(ph => allowedProjectIds.includes(ph.project_id)) : photos), ...sharedPhotos];
  const allAppointments = [...appointments, ...sharedAppts];

  const todayStr = new Date().toLocaleDateString("en-CA"); // local date, YYYY-MM-DD

  // Count all overdue tasks — only for existing projects
  const visibleProjectIds = new Set(visibleProjects.map(p => p.id));
  const urgentTasks = visibleTasks.filter(t =>
    !t.completed && t.status !== "Done" && t.due_date && t.due_date <= todayStr && visibleProjectIds.has(t.project_id)
  ).length;

  // Docs uploaded in last 72h and not yet viewed
  const newDocs = visibleDocs.filter(d => isUnseenRecent(d.created_date, seenDocIds, d.id)).length;

  // Photos uploaded in last 72h and not yet individually viewed
  const newPhotos = visiblePhotos.filter(ph => {
    const cutoff72h = new Date(Date.now() - 72 * 60 * 60 * 1000);
    return new Date(ph.created_date) > cutoff72h && !seenPhotoIds.has(ph.id);
  }).length;

  // New messages = projects where notes count exceeds last-seen count
  const newNotes = visibleProjects.reduce((count, p) => {
    const stored = localStorage.getItem(`seenMsgsCount_${p.id}`);
    if (stored === null) return count; // never visited — no alert
    const projectNoteCount = notes.filter(n => n.project_id === p.id).length;
    return count + (projectNoteCount > parseInt(stored, 10) ? 1 : 0);
  }, 0);

  // Clients only see portfolios with accessible projects; admins see all portfolios
  const visiblePortfolios = allowedProjectIds
    ? portfolios.filter(pf => visibleProjects.some(p => p.portfolio === pf.name))
    : portfolios;

  // Brand-new account (not a client view) with nothing created yet
  const isNewUser = !allowedProjectIds && visibleProjects.length === 0;
  const sharedPortfolios = shared.filter(s => s.data.portfolio_name);
  const hasPortfolio = portfolios.length > 0;

  // Home shows the 6 most recently updated portfolios; the section title links to the full list.
  const PF_LIMIT = 6;
  const shownPortfolios = [...visiblePortfolios].sort((a, b) => String(b.updated_date || "").localeCompare(String(a.updated_date || ""))).slice(0, PF_LIMIT);
  const shownShared = sharedPortfolios.slice(0, Math.max(0, PF_LIMIT - shownPortfolios.length));
  const totalPortfolios = visiblePortfolios.length + sharedPortfolios.length;

  // Same idea for projects: the 6 most recently updated (yours first, then shared with you).
  const PROJ_LIMIT = 6;
  const ownProjects = visibleProjects.filter(p => !p.__token);
  const shownProjects = [...ownProjects].sort((a, b) => String(b.updated_date || b.created_date || "").localeCompare(String(a.updated_date || a.created_date || ""))).slice(0, PROJ_LIMIT);
  let projRoom = Math.max(0, PROJ_LIMIT - shownProjects.length);
  const shownSharedJobs = shared.map(({ job, data }) => {
    const take = (data.projects || []).slice(0, projRoom);
    projRoom -= take.length;
    return { job, data: { ...data, projects: take } };
  });
  const totalProjects = ownProjects.length + sharedProjects.length;

  if (accessLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const fadeUp = (delay = 0) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, ease: "easeOut", delay },
  });

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-6" {...touchHandlers}>
      {refreshing && (
        <div className="flex justify-center pt-2"><div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
      )}
      {/* Hero */}
      <motion.div className="pt-2" {...fadeUp(0)}>
        <p className="text-xs text-muted-foreground font-medium">Your Site Overview /</p>
        <h1 className="text-2xl font-extrabold font-display mt-0.5">Everything at a glance</h1>
      </motion.div>

      {/* New direct messages: one tap opens that conversation */}
      {unreadDMs.length > 0 && (
        <div className="space-y-2">
          {unreadDMs.slice(0, 3).map((dm) => (
            <Link
              key={`${dm.token || "me"}|${dm.withId}`}
              to="/chat"
              state={{ openDm: { token: dm.token, withId: dm.withId, name: dm.name } }}
              className="w-full flex items-center gap-3 rounded-xl border border-yellow-300/60 bg-yellow-300/10 px-4 min-h-[56px] active:scale-[0.99] transition-transform"
            >
              <span className="relative shrink-0">
                <MessageCircle className="w-6 h-6 text-yellow-300" />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-yellow-300 ring-2 ring-background animate-pulse" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold truncate">New message from {dm.name}</span>
                <span className="block text-[11px] text-muted-foreground">Tap to open</span>
              </span>
            </Link>
          ))}
          {unreadDMs.length > 3 && (
            <Link to="/chat" className="block text-center text-xs text-primary font-semibold py-1">+{unreadDMs.length - 3} more unread</Link>
          )}
        </div>
      )}

      {/* Jobs due for a follow-up (not shown to client-only users) */}
      {!allowedProjectIds && !isNewUser && <FollowUpList />}

      {isNewUser && (
        <motion.div {...fadeUp(0.07)} className="bg-card border border-border rounded-2xl p-6">
          <div className="w-12 h-12 rounded-xl bg-primary/15 flex items-center justify-center mb-4">
            <HardHat className="w-6 h-6 text-primary" />
          </div>
          <h2 className="text-xl font-extrabold font-display">Welcome to BuilderTrac</h2>
          <p className="text-sm text-muted-foreground mt-1">Set up your first job in about two minutes.</p>
          <ol className="mt-5 space-y-4">
            <li className="flex gap-3">
              {hasPortfolio
                ? <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                : <Building2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />}
              <div>
                <p className="font-semibold text-sm">1. Create a portfolio</p>
                <p className="text-xs text-muted-foreground">A portfolio is a company, contractor, or customer you do work for. Every project lives under one. Example: Rodger's Contracting.</p>
              </div>
            </li>
            <li className="flex gap-3">
              <FolderPlus className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">2. Add a project</p>
                <p className="text-xs text-muted-foreground">Create each job under its portfolio, with a name and site address.</p>
              </div>
            </li>
            <li className="flex gap-3">
              <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">3. Add your tasks</p>
                <p className="text-xs text-muted-foreground">Type them in, or add them as the job goes.</p>
              </div>
            </li>
            <li className="flex gap-3">
              <UserPlus className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">4. Invite your crew</p>
                <p className="text-xs text-muted-foreground">Bring in subs and customers so everyone sees the same job.</p>
              </div>
            </li>
          </ol>
          <Link
            to={hasPortfolio ? "/projects" : "/portfolios"}
            state={hasPortfolio ? undefined : { openCreate: true }}
            className="mt-6 flex items-center justify-center gap-2 w-full rounded-xl bg-primary text-primary-foreground font-semibold text-sm py-3 hover:opacity-90 transition-opacity"
          >
            {hasPortfolio ? <FolderPlus className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
            {hasPortfolio ? "Create your first project" : "Create your first portfolio"}
          </Link>
        </motion.div>
      )}

      {!isNewUser && (<>
      <motion.div {...fadeUp(0.07)}>
        <StatCards stats={[
          { value: urgentTasks, label: "Tasks Due / Overdue", href: "/projects" },
          { value: newNotes, label: "New Messages", href: "/projects" },
          { value: newDocs, label: "New Documents", href: "/documents" },
          { value: newPhotos, label: "New Photos", href: "/photos" },
        ]} />
      </motion.div>

      {/* Task Calendar */}
      <motion.div {...fadeUp(0.14)}>
        <h2 className="text-primary font-bold text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>Task Calendar</span>
        </h2>
        <TaskCalendar tasks={visibleTasks} projects={visibleProjects} appointments={allAppointments} projectLinks={projectLinks} />
      </motion.div>
      </>)}

      {/* Portfolios */}
      {(visiblePortfolios.length > 0 || sharedPortfolios.length > 0) && (
        <motion.div {...fadeUp(0.2)}>
          <h2 className="mb-3">
            <Link to="/portfolios" className="inline-flex items-center gap-2 min-h-[44px] -my-2 text-primary font-bold text-sm uppercase tracking-wider">
              <Layers className="w-4 h-4" /> Portfolios{totalPortfolios > PF_LIMIT ? ` (${totalPortfolios})` : ""}
              <span className="inline-flex items-center normal-case text-xs font-semibold text-muted-foreground">{totalPortfolios > PF_LIMIT ? "See all" : ""}<ChevronRight className="w-4 h-4" /></span>
            </Link>
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {shownPortfolios.map((pf, i) => {
              const pfProjects = visibleProjects.filter(p => p.portfolio === pf.name);
              const pfProjectIds = new Set(pfProjects.map(p => p.id));
              const pfHasNewPhotos = visiblePhotos.some(ph => {
                const cutoff72h = new Date(Date.now() - 72 * 60 * 60 * 1000);
                return pfProjectIds.has(ph.project_id) && new Date(ph.created_date) > cutoff72h && !seenPhotoIds.has(ph.id);
              });
              // Pick a cover photo from the portfolio's projects, fall back to logo
              const coverPhoto = visiblePhotos.find(ph => pfProjectIds.has(ph.project_id) && ph.photo_url);
              const coverImage = coverPhoto?.photo_url || pfProjects.find(p => p.image)?.image || pf.logo_url;
              return (
                <motion.div key={pf.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, delay: 0.18 + i * 0.05 }}>
                  <Link
                    to={`/portfolio/${pf.id}`}
                    className="relative rounded-xl overflow-hidden border border-border hover:border-primary/40 active:scale-[0.98] transition-all block aspect-[4/3]"
                  >
                    {coverImage ? (
                      <FileImage src={coverImage} alt={pf.name} className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 bg-muted" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    {pfHasNewPhotos && (
                      <span className="absolute top-2 right-2">
                        <Camera className="w-3.5 h-3.5 text-blue-400 drop-shadow" />
                      </span>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 p-2.5">
                      <p className="font-semibold text-sm text-white leading-tight truncate">{pf.name}</p>
                      <p className="text-[11px] text-white/70 mt-0.5">{pfProjects.length} project{pfProjects.length !== 1 ? "s" : ""}</p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
            {shownShared.map(({ job, data }) => {
              const pfProjects = data.projects || [];
              const cover = pfProjects.flatMap(p => p.photos || []).find(ph => ph.photo_url)?.photo_url || data.portfolio_style?.logo_url;
              return (
                <motion.div key={job.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}>
                  <Link to={`/shared/${job.token}`} className="relative rounded-xl overflow-hidden border border-border hover:border-primary/40 active:scale-[0.98] transition-all block aspect-[4/3]">
                    {cover ? <FileImage src={cover} alt={data.portfolio_name} className="absolute inset-0 w-full h-full object-cover" /> : <div className="absolute inset-0 bg-muted" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-2.5">
                      <p className="font-semibold text-sm text-white leading-tight truncate">{data.portfolio_name}</p>
                      <p className="text-[11px] text-white/70 mt-0.5">{pfProjects.length} project{pfProjects.length !== 1 ? "s" : ""}</p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Projects */}
      {!isNewUser && (
      <motion.div {...fadeUp(0.26)}>
        <h2 className="mb-3">
          <Link to="/projects" className="inline-flex items-center gap-2 min-h-[44px] -my-2 text-primary font-bold text-sm uppercase tracking-wider">
            Your Projects{totalProjects > PROJ_LIMIT ? ` (${totalProjects})` : ""}
            <span className="inline-flex items-center normal-case text-xs font-semibold text-muted-foreground">{totalProjects > PROJ_LIMIT ? "See all" : ""}<ChevronRight className="w-4 h-4" /></span>
          </Link>
        </h2>
        {visibleProjects.length === 0 && shared.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center">
            <HardHat className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No projects yet. Head to Projects to break ground.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {shownProjects.map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.22 + i * 0.06 }}>
                <ProjectCard project={p} allTasks={tasks} allNotes={notes} allPhotos={photos} />
              </motion.div>
            ))}
            <SharedProjectCards shared={shownSharedJobs} />
          </div>
        )}
      </motion.div>
      )}
    </div>
  );
}