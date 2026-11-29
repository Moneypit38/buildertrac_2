import { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import RowMenu from "@/components/RowMenu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import TaskItem from "../components/TaskItem";
import DocumentCard from "../components/DocumentCard";
import PhotoGrid from "../components/PhotoGrid";
import CreateTaskDialog from "../components/CreateTaskDialog";
import UploadDocDialog from "../components/UploadDocDialog";
import UploadPhotoDialog from "../components/UploadPhotoDialog";
import CreateProjectDialog from "../components/CreateProjectDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, MapPin, ClipboardList, FileText, Camera, DollarSign, Users, MessageSquare, NotebookPen, History, Zap } from "lucide-react";

import { toast } from "sonner";
import { deleteProjectCascade, deleteWarning } from "@/lib/projectCleanup";
import { markViewed } from "../hooks/useLastViewed";
import ProjectMembersTab from "../components/ProjectMembersTab";
import NotesTab from "../components/NotesTab";
import SubtaskList from "../components/SubtaskList";
import AITaskGenerator from "../components/AITaskGenerator";
import LogTab, { useLogEntries } from "../components/LogTab";
import LogEntryDialog from "../components/LogEntryDialog";
import { formatWhen } from "@/lib/logTypes";
import ProjectPhotoStrip from "../components/ProjectPhotoStrip";
import FollowUpBadge from "../components/FollowUpBadge";
import FollowUpDone from "../components/FollowUpDone";
import OrderDialog from "../components/OrderDialog";
import FastTrac from "../components/FastTrac";
import { useClientAccess } from "../hooks/useClientAccess";

export default function ProjectDetail() {
  const { projectId } = useParams();
  const urlParams = new URLSearchParams(window.location.search);
  const tabParam = urlParams.get("tab");
  const apptParam = urlParams.get("appt");
  const { data: project, isLoading } = useQuery({ queryKey: ["project", projectId], queryFn: () => base44.entities.Project.get(projectId) });
  const { data: tasks = [] } = useQuery({ queryKey: ["tasks", projectId], queryFn: () => base44.entities.Task.filter({ project_id: projectId }) });
  const { data: docs = [] } = useQuery({ queryKey: ["documents", projectId], queryFn: () => base44.entities.Document.filter({ project_id: projectId }) });
  const { data: photos = [] } = useQuery({ queryKey: ["photos", projectId], queryFn: () => base44.entities.SitePhoto.filter({ project_id: projectId }) });
  const { data: currentUser } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const { data: myMembership = [] } = useQuery({ queryKey: ["membership", projectId], queryFn: () => base44.entities.ProjectMember.filter({ project_id: projectId }), enabled: !!currentUser });
  const myRole = myMembership.find(m => m.user_email === currentUser?.email)?.role;
  const isAdmin = myRole === "admin" || currentUser?.role === "admin";

  const { data: notes = [] } = useQuery({
    queryKey: ["notes", projectId],
    queryFn: () => base44.entities.Note.filter({ project_id: projectId }),
  });

  const msgsCountKey = `seenMsgsCount_${projectId}`;
  const seenCount = parseInt(localStorage.getItem(msgsCountKey) || "0", 10);
  const msgsBadge = notes.length > seenCount;

  const markMsgsViewed = () => {
    localStorage.setItem(msgsCountKey, String(notes.length));
    window.dispatchEvent(new Event("msgs-seen-updated"));
  };

  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [showDocDialog, setShowDocDialog] = useState(false);
  const [editDoc, setEditDoc] = useState(null);
  const [showPhotoDialog, setShowPhotoDialog] = useState(false);
  const [editPhoto, setEditPhoto] = useState(null);
  const [showEditProject, setShowEditProject] = useState(false);
  const [activeTab, setActiveTab] = useState(tabParam === "appointments" ? "log" : (tabParam || "tasks"));
  const [showLog, setShowLog] = useState(false);
  const [showOrder, setShowOrder] = useState(false);
  const { isClientOnly } = useClientAccess();
  const tabsRef = useRef(null);
  const openHistory = () => {
    setActiveTab("log");
    setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const { data: logEntries = [] } = useLogEntries(projectId);
  const lastLog = [...logEntries].sort((a, b) => (b.occurred_at || b.created_date || "").localeCompare(a.occurred_at || a.created_date || ""))[0];
  const [openInvite, setOpenInvite] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState({});
  const navigate = useNavigate();
  const qc = useQueryClient();
  const deleteProject = useMutation({
    mutationFn: () => deleteProjectCascade(projectId),
    onSuccess: () => { qc.invalidateQueries(); toast.success("Project deleted"); navigate("/"); },
  });


  const toggleExpand = (id) => setExpandedTasks(p => ({ ...p, [id]: !p[id] }));

  if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!project) return <div className="p-4 text-center text-muted-foreground">Project not found</div>;

  const rootTasks = tasks.filter(t => !t.parent_task_id);
  const subProgress = (id) => {
    const kids = tasks.filter(x => x.parent_task_id === id);
    return { total: kids.length, done: kids.filter(x => x.completed).length };
  };
  const budgetPct = project.budget_total > 0 ? Math.min(100, ((project.budget_spent || 0) / project.budget_total) * 100) : 0;

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">


      {/* Header */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold font-display">{project.name}</h1>
            {project.address && <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="w-3.5 h-3.5" /> {project.address}</p>}
            {project.portfolio && <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">{project.portfolio}</p>}
          </div>
          <div className="flex items-center gap-1">
            {isAdmin && (
              <div className="ml-1 mr-1">
                <RowMenu
                  onEdit={() => setShowEditProject(true)}
                  onDelete={() => deleteProject.mutate()}
                  editLabel="Edit project"
                  deleteLabel="Delete project"
                  deleteTitle="Delete project?"
                  deleteText={deleteWarning(project.name, { tasks: tasks.length, notes: notes.length, photos: photos.length, docs: docs.length })}
                />
              </div>
            )}
          </div>
        </div>
        <div className="mt-3">
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 gap-2 text-sm font-semibold px-3" onClick={() => setShowLog(true)}>
              <NotebookPen className="w-4 h-4" /> Log activity
            </Button>
            <Button variant={activeTab === "log" ? "default" : "outline"} className="h-12 gap-2 text-sm font-semibold px-3" onClick={openHistory}>
              <History className="w-4 h-4" /> History{logEntries.length > 0 ? ` (${logEntries.length})` : ""}
            </Button>
          </div>
          {!isClientOnly && (
            <Button variant="outline" aria-label="FASTRAC: quick order to support" className="group w-full h-12 gap-1.5 px-3 mt-2 border-2 border-[#F5A623] bg-[#2C2C2A] text-white hover:bg-[#3a3a37] hover:text-white" onClick={() => setShowOrder(true)}>
              <Zap className="w-3.5 h-3.5 text-[#F5A623]" />
              <FastTrac className="text-[15px]" />
            </Button>
          )}
          <button type="button" onClick={openHistory} className="w-full text-left mt-1.5 min-h-[32px] text-xs text-muted-foreground truncate">
            {lastLog
              ? `Last: ${lastLog.type}${lastLog.with_whom ? ` with ${lastLog.with_whom}` : ""}, ${formatWhen(lastLog.occurred_at, lastLog.created_date)}`
              : "Nothing logged yet"}
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-2 empty:hidden"><FollowUpBadge project={project} /><FollowUpDone project={project} /></div>
        </div>
        {project.budget_total > 0 && (
          <div className="mt-3 pt-3 border-t border-border">
            <div className="flex items-center gap-2 text-sm mb-1.5">
              <DollarSign className="w-4 h-4 text-primary" />
              <span className="text-muted-foreground">Budget:</span>
              <span className="font-semibold">${(project.budget_spent || 0).toLocaleString()}</span>
              <span className="text-muted-foreground">/ ${project.budget_total.toLocaleString()}</span>
            </div>
            <div className="h-2 bg-accent rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
        )}
        <ProjectPhotoStrip photos={photos} projectName={project.name} />
      </div>

      {/* Tabs */}
      <Tabs ref={tabsRef} value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full h-auto bg-card border border-border p-1 flex gap-0.5">
          <TabsTrigger value="tasks" className="flex-1 flex-col gap-0.5 text-[11px] px-0.5 py-1.5 min-h-[48px]"><ClipboardList className="w-4 h-4" /><span>Tasks</span></TabsTrigger>
          <TabsTrigger value="docs" className="flex-1 flex-col gap-0.5 text-[11px] px-0.5 py-1.5 min-h-[48px]"><FileText className="w-4 h-4" /><span>Docs</span></TabsTrigger>
          <TabsTrigger value="photos" className="flex-1 flex-col gap-0.5 text-[11px] px-0.5 py-1.5 min-h-[48px]" onClick={() => { markViewed("photos"); window.dispatchEvent(new Event("photos-seen-updated")); }}><Camera className="w-4 h-4" /><span>Photos</span></TabsTrigger>
          <TabsTrigger value="team" className="flex-1 flex-col gap-0.5 text-[11px] px-0.5 py-1.5 min-h-[48px]"><Users className="w-4 h-4" /><span>Team</span></TabsTrigger>
          <TabsTrigger value="notes" className="flex-1 flex-col gap-0.5 text-[11px] px-0.5 py-1.5 min-h-[48px] relative" onClick={markMsgsViewed}>
            <span className="relative">
              <MessageSquare className="w-4 h-4" />
              {msgsBadge && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-yellow-300 ring-2 ring-background animate-pulse" />}
            </span>
            <span>Messages</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 w-full gap-1.5 text-sm font-semibold px-3" onClick={() => { setEditTask(null); setShowTaskDialog(true); }}><Plus className="w-4 h-4" /> Add Task</Button>
            <AITaskGenerator projectId={projectId} projectName={project?.name} />
          </div>
          {rootTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No tasks yet. Add your first task above.</p>
          ) : (
            <div className="space-y-2">
              {rootTasks.map(t => (
                <div key={t.id}>
                  <TaskItem task={t} subProgress={subProgress(t.id)} onExpand={() => toggleExpand(t.id)} expanded={!!expandedTasks[t.id]} onEdit={() => { setEditTask(t); setShowTaskDialog(true); }} />
                  {expandedTasks[t.id] && <SubtaskList parentTaskId={t.id} projectId={projectId} />}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="docs" className="space-y-3 mt-4">
          <Button size="sm" onClick={() => { setEditDoc(null); setShowDocDialog(true); }}><Plus className="w-4 h-4 mr-1" /> Upload Document</Button>
          {docs.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center"><FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">No documents yet. Upload your first blueprint.</p></div>
          ) : (
            <div className="space-y-2">{docs.map(d => <DocumentCard key={d.id} doc={d} canDelete={true} />)}</div>
          )}
        </TabsContent>

        <TabsContent value="photos" className="space-y-3 mt-4">
          <Button size="sm" onClick={() => { setEditPhoto(null); setShowPhotoDialog(true); }}><Plus className="w-4 h-4 mr-1" /> Add Photo</Button>
          {photos.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center"><Camera className="w-8 h-8 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">No site photos yet. Capture the progress.</p></div>
          ) : (
            <PhotoGrid photos={photos} canDelete={true} projects={project ? [project] : []} />
          )}
        </TabsContent>

        <TabsContent value="log" className="mt-4">
          <LogTab projectId={projectId} tasks={tasks} highlightApptId={apptParam} onLog={() => setShowLog(true)} />
        </TabsContent>

        <TabsContent value="team" className="mt-4">
          <ProjectMembersTab projectId={projectId} autoOpenInvite={openInvite} onInviteOpened={() => setOpenInvite(false)} />
        </TabsContent>

        <TabsContent value="notes" className="mt-4">
          <NotesTab projectId={projectId} />
        </TabsContent>
      </Tabs>

      {showOrder && <OrderDialog open={showOrder} onClose={() => setShowOrder(false)} project={project} />}
      {showLog && <LogEntryDialog open={showLog} onClose={() => setShowLog(false)} projectId={projectId} />}
      {showTaskDialog && <CreateTaskDialog open={showTaskDialog} onClose={() => setShowTaskDialog(false)} projectId={projectId} task={editTask} />}
      {showDocDialog && <UploadDocDialog open={showDocDialog} onClose={() => setShowDocDialog(false)} projectId={projectId} doc={editDoc} />}
      {showPhotoDialog && <UploadPhotoDialog open={showPhotoDialog} onClose={() => setShowPhotoDialog(false)} projectId={projectId} photo={editPhoto} />}
      {showEditProject && <CreateProjectDialog open={showEditProject} onClose={() => setShowEditProject(false)} project={project} />}
    </div>
  );
}