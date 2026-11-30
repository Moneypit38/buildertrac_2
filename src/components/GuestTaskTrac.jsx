import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, Plus, Loader2, CheckCircle2 } from "lucide-react";
import { AutoTrac } from "@/components/FastTrac";
import { toast } from "sonner";

const priorityColors = { high: "text-red-400", medium: "text-yellow-400", low: "text-green-400" };

// TASKTRAC on a share link: a project manager describes the work, the model builds the
// task list, and one tap adds it to the job. Same prompt as the in-app generator.
export default function GuestTaskTrac({ token, project, reload }) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [tasks, setTasks] = useState(null);
  const [adding, setAdding] = useState(false);

  const call = async (action, extra) => {
    const { data } = await base44.functions.invoke("guestAccess", { token, action, ...extra });
    return data;
  };

  const generate = async () => {
    if (!prompt.trim()) return toast.error("Say what work you need tasks for first");
    setGenerating(true);
    setTasks(null);
    try {
      const data = await call("aiTasks", {
        project_id: project.id,
        context: prompt,
        existing_tasks: project.tasks.filter((t) => !t.parent_task_id).map((t) => t.title),
      });
      if (data?.error === "ai_limit") toast.error("That's the daily AI limit for this account. Try again tomorrow.");
      else if (data?.error) throw new Error(data.error);
      setTasks(data?.tasks || []);
    } catch {
      toast.error("Couldn't build the list. Please try again.");
    }
    setGenerating(false);
  };

  const addAll = async () => {
    setAdding(true);
    try {
      const data = await call("addTasks", { project_id: project.id, groups: tasks });
      if (data?.error) throw new Error(data.error);
      toast.success(`${data.added} task${data.added === 1 ? "" : "s"} added`);
      setOpen(false);
      setTasks(null);
      setPrompt("");
      await reload();
    } catch {
      toast.error("That didn't save. Please try again.");
    }
    setAdding(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label="Build my task list with AI"
        className="group h-12 w-full gap-1.5 px-3 border-2 border-[#F5A623] bg-[#2C2C2A] text-white hover:bg-[#3a3a37] hover:text-white"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#F5A623]" />
        <AutoTrac className="text-[15px]" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle><AutoTrac className="text-xl" busy={generating} /></DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground -mt-1">Build my task list with AI</p>
          <Textarea
            className="text-sm"
            rows={3}
            placeholder="What work do you need tasks for? (e.g. 'exterior lighting installation')"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <Button size="sm" onClick={generate} disabled={generating} className="gap-1.5 self-start">
            {generating ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating...</> : <><Sparkles className="w-3.5 h-3.5" /> Generate</>}
          </Button>

          {tasks && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                {tasks.length} task{tasks.length === 1 ? "" : "s"}, {tasks.reduce((n, t) => n + (t.subtasks?.length || 0), 0)} steps ready to add
              </p>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {tasks.map((t, i) => (
                  <div key={i} className="flex items-start gap-2 bg-accent/50 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight">{t.title}</p>
                      {t.description && <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{t.description}</p>}
                      {t.subtasks?.length > 0 && (
                        <ul className="mt-1 space-y-0.5 border-l border-border pl-2.5">
                          {t.subtasks.map((s, j) => <li key={j} className="text-xs text-muted-foreground leading-tight">{s}</li>)}
                        </ul>
                      )}
                    </div>
                    <span className={`text-[10px] font-semibold uppercase shrink-0 ${priorityColors[t.priority]}`}>{t.priority}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={addAll} disabled={adding || tasks.length === 0}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> {adding ? "Adding..." : "Add All Tasks"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setTasks(null)}>Discard</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}