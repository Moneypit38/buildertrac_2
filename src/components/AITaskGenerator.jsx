import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Plus, Loader2, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AutoTrac } from "@/components/FastTrac";
import { celebrate } from "@/lib/celebrate";

export default function AITaskGenerator({ projectId, projectName }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedTasks, setGeneratedTasks] = useState(null);

  const createTasks = useMutation({
    mutationFn: (tasks) => base44.entities.Task.bulkCreate(tasks.map(t => ({
      title: t.title,
      description: t.description || "",
      priority: t.priority || "medium",
      status: "Not Started",
      project_id: projectId,
    }))),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks", projectId] });
      celebrate(`${generatedTasks.length} tasks added!`);
      setGeneratedTasks(null);
      setOpen(false);
      setPrompt("");
    },
  });

  const handleGenerate = async () => {
    if (!prompt.trim() && !projectName) return;
    setGenerating(true);
    setGeneratedTasks(null);
    const { data } = await base44.functions.invoke("aiAssist", {
      action: "tasks",
      project_name: projectName || "",
      context: prompt || "",
      existing_tasks: (qc.getQueryData(["tasks", projectId]) || []).map((t) => t.title),
    });
    setGenerating(false);
    setGeneratedTasks(data?.tasks || []);
  };

  const priorityColors = { high: "text-red-400", medium: "text-yellow-400", low: "text-green-400" };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label="Build my task list with AI"
        className="group h-9 gap-1.5 px-3 rounded-lg border-2 border-[#F5A623] bg-[#2C2C2A] text-white hover:bg-[#3a3a37] hover:text-white"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#F5A623]" />
        <AutoTrac className="text-[13px]" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle><AutoTrac className="text-xl" busy={generating} /></DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground -mt-1">Build my task list with AI</p>
          <Textarea
            className="text-sm"
            rows={3}
            placeholder="What work do you need tasks for? (e.g. 'exterior lighting installation', 'bathroom remodel')"
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
          />
          <Button size="sm" onClick={handleGenerate} disabled={generating} className="gap-1.5 self-start">
            {generating ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating...</> : <><Sparkles className="w-3.5 h-3.5" /> Generate</>}
          </Button>

          {generatedTasks && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{generatedTasks.length} tasks ready to add</p>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {generatedTasks.map((t, i) => (
                  <div key={i} className="flex items-start gap-2 bg-accent/50 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight">{t.title}</p>
                      {t.description && <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{t.description}</p>}
                    </div>
                    <span className={`text-[10px] font-semibold uppercase shrink-0 ${priorityColors[t.priority]}`}>{t.priority}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={() => createTasks.mutate(generatedTasks)} disabled={createTasks.isPending}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> {createTasks.isPending ? "Adding..." : "Add All Tasks"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setGeneratedTasks(null)}>Discard</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
