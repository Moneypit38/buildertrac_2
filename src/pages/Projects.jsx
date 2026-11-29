import { useState } from "react";
import { usePullToRefresh } from "../hooks/usePullToRefresh";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useClientAccess } from "../hooks/useClientAccess";
import { base44 } from "@/api/base44Client";
import ProjectCard from "../components/ProjectCard";
import CreateProjectDialog from "../components/CreateProjectDialog";
import { Button } from "@/components/ui/button";
import { Plus, FolderKanban } from "lucide-react";
import TeamMemberGate from "@/components/TeamMemberGate";
import { useSharedJobs } from "@/hooks/useSharedJobs";
import { SharedProjectCards } from "@/components/SharedCards";

function GroupHeading({ children }) {
  return <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider pt-2">{children}</h2>;
}

export default function Projects() {
  const shared = useSharedJobs();
  const { data: projects = [], isLoading } = useQuery({ queryKey: ["projects"], queryFn: () => base44.entities.Project.list() });
  const { data: allTasks = [] } = useQuery({ queryKey: ["tasks"], queryFn: () => base44.entities.Task.list() });
  const { data: allNotes = [] } = useQuery({ queryKey: ["notes"], queryFn: () => base44.entities.Note.list() });
  const { allowedProjectIds } = useClientAccess();
  const qc = useQueryClient();
  const { refreshing, touchHandlers } = usePullToRefresh(() => qc.invalidateQueries({ queryKey: ["projects"] }));
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState("All");

  const visibleProjects = allowedProjectIds
    ? projects.filter(p => allowedProjectIds.includes(p.id))
    : projects;

  const portfolioNames = [...new Set(visibleProjects.map(p => p.portfolio).filter(Boolean))];
  const portfolios = ["All", ...portfolioNames];
  const filtered = filter === "All" ? visibleProjects : visibleProjects.filter(p => p.portfolio === filter);

  // With more than one portfolio, "All" lists jobs under a heading per portfolio, so the cards don't repeat the name.
  const grouped = filter === "All" && portfolioNames.length > 0;
  const groups = grouped
    ? [
        ...portfolioNames.map(name => ({ title: name, items: filtered.filter(p => p.portfolio === name) })),
        { title: "No portfolio", items: filtered.filter(p => !p.portfolio) },
      ].filter(g => g.items.length > 0)
    : [{ title: null, items: filtered }];

  if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4" {...touchHandlers}>
      {refreshing && (
        <div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold font-display">Projects</h1>
        <TeamMemberGate action="create new projects">
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-1" /> New Project</Button>
        </TeamMemberGate>
      </div>

      {portfolios.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {portfolios.map(p => (
            <button key={p} onClick={() => setFilter(p)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${filter === p ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"}`}>
              {p}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && shared.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-8 text-center">
          <FolderKanban className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No projects here yet. Create your first one.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map(g => (
            <div key={g.title || "all"} className="space-y-3">
              {g.title && <GroupHeading>{g.title}</GroupHeading>}
              {g.items.map(p => (
                <ProjectCard key={p.id} project={p} showPortfolio={!grouped && filter === "All"} allTasks={allTasks} allNotes={allNotes} />
              ))}
            </div>
          ))}
          {filter === "All" && shared.length > 0 && (
            <div className="space-y-3">
              {grouped && <GroupHeading>Shared with me</GroupHeading>}
              <SharedProjectCards shared={shared} />
            </div>
          )}
        </div>
      )}

      <CreateProjectDialog open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  );
}
