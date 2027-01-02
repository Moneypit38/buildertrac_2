import { useState, useEffect } from "react";
import { motion } from "framer-motion";

import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { getSeenPhotoIds } from "../lib/viewedContext";
import FollowUpBadge from "@/components/FollowUpBadge";

// Only the statuses worth a second look get a tag. Planning and In Progress are the normal state.
const statusColors = {
  "On Hold": "bg-red-500/20 text-red-400",
  "Completed": "bg-green-500/20 text-green-400",
};

export default function ProjectCard({ project, showPortfolio = true, allTasks, allNotes, allPhotos, to }) {
  const { data: projectTasksData = [] } = useQuery({
    queryKey: ["tasks", project.id],
    queryFn: () => base44.entities.Task.filter({ project_id: project.id }),
    enabled: !allTasks,
    staleTime: 60000,
  });
  const { data: projectNotesData = [] } = useQuery({
    queryKey: ["notes", project.id],
    queryFn: () => base44.entities.Note.filter({ project_id: project.id }),
    enabled: !allNotes,
    staleTime: 60000,
  });
  const { data: projectPhotosData = [] } = useQuery({
    queryKey: ["photos", project.id],
    queryFn: () => base44.entities.SitePhoto.filter({ project_id: project.id }),
    enabled: !allPhotos,
    staleTime: 60000,
  });

  const projectTasks = allTasks ? allTasks.filter(t => t.project_id === project.id) : projectTasksData;
  const projectNotes = allNotes ? allNotes.filter(n => n.project_id === project.id) : projectNotesData;
  const projectPhotos = allPhotos ? allPhotos.filter(ph => ph.project_id === project.id) : projectPhotosData;

  const [seenPhotoIds, setSeenPhotoIds] = useState(() => getSeenPhotoIds());
  useEffect(() => {
    const handler = () => setSeenPhotoIds(getSeenPhotoIds());
    window.addEventListener("photos-seen-updated", handler);
    return () => window.removeEventListener("photos-seen-updated", handler);
  }, []);

  const hasNewPhotos = projectPhotos.some(ph => {
    const cutoff72h = new Date(Date.now() - 72 * 60 * 60 * 1000);
    return new Date(ph.created_date) > cutoff72h && !seenPhotoIds.has(ph.id);
  });

  const todayStr = new Date().toLocaleDateString("en-CA"); // local date, YYYY-MM-DD
  const overdueTasks = projectTasks.filter(t => !t.completed && t.status !== "Done" && t.due_date && t.due_date < todayStr);
  const overdueCount = overdueTasks.length;

  const hasUnseenOverdue = overdueCount > 0;

  // Unread messages badge — only show if notes arrived after last visit
  // If never visited (no localStorage entry), initialize to current count (no alert)
  const [seenCount, setSeenCount] = useState(() => {
    const stored = localStorage.getItem(`seenMsgsCount_${project.id}`);
    return stored !== null ? parseInt(stored, 10) : null; // null = never visited
  });
  useEffect(() => {
    const handler = () => {
      const stored = localStorage.getItem(`seenMsgsCount_${project.id}`);
      setSeenCount(stored !== null ? parseInt(stored, 10) : null);
    };
    window.addEventListener("msgs-seen-updated", handler);
    return () => window.removeEventListener("msgs-seen-updated", handler);
  }, [project.id]);
  // Only show badge if we have a baseline AND new messages arrived since then
  const hasUnreadMsgs = seenCount !== null && projectNotes.length > seenCount;

  const hasNew = hasUnreadMsgs || hasNewPhotos;

  return (
    <Link to={to || `/project/${project.id}`}
      className={`block bg-card border rounded-xl p-4 hover:border-primary/50 active:scale-[0.99] transition-all duration-200 ${hasUnseenOverdue ? "border-orange-400/60 border-t-2 border-t-orange-400" : "border-border"}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-foreground truncate">{project.name}</h3>
          {statusColors[project.status] && (
            <Badge variant="outline" className={`text-[10px] shrink-0 ${statusColors[project.status]}`}>
              {project.status}
            </Badge>
          )}
          {hasNew && (
            <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" role="img" aria-label="New messages or photos" />
          )}
          {hasUnseenOverdue && (
            <span className="ml-auto text-[11px] font-semibold text-orange-600 dark:text-orange-400 shrink-0">{overdueCount} overdue</span>
          )}
        </div>
        {project.address && (
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
            <MapPin className="w-3 h-3 shrink-0" /> <span className="truncate">{project.address}</span>
          </p>
        )}
        {showPortfolio && project.portfolio && (
          <p className="text-[11px] text-muted-foreground mt-1 uppercase tracking-wider">{project.portfolio}</p>
        )}
        <div className="mt-2 empty:hidden"><FollowUpBadge project={project} /></div>
      </div>
      {project.budget_total > 0 && (
        <div className="mt-2">
          <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
            <span>Budget</span>
            <span>${(project.budget_spent || 0).toLocaleString()} / ${project.budget_total.toLocaleString()}</span>
          </div>
          <div className="h-1 bg-accent rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, ((project.budget_spent || 0) / project.budget_total) * 100)}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
        </div>
      )}
    </Link>
  );
}