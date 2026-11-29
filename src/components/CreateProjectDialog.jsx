import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ResponsiveSelect";

export default function CreateProjectDialog({ open, onClose, project, defaultPortfolio }) {
  const isEdit = !!project;
  const [form, setForm] = useState(project ? {
    name: project.name || "", address: project.address || "", portfolio: project.portfolio || "",
    status: project.status || "Planning", budget_total: project.budget_total ?? "", budget_spent: project.budget_spent ?? "",
    inside_sales_name: project.inside_sales_name || "", inside_sales_phone: project.inside_sales_phone || "", inside_sales_email: project.inside_sales_email || "",
  } : { name: "", address: "", portfolio: defaultPortfolio || "", status: "Planning", budget_total: "", budget_spent: "", inside_sales_name: "", inside_sales_phone: "", inside_sales_email: "" });

  const qc = useQueryClient();
  const { data: portfolios = [] } = useQuery({ queryKey: ["portfolios"], queryFn: () => base44.entities.Portfolio.list() });
  const mutation = useMutation({
    mutationFn: (data) => isEdit ? base44.entities.Project.update(project.id, data) : base44.entities.Project.create(data),
    onMutate: async (data) => {
      if (isEdit) return;
      await qc.cancelQueries({ queryKey: ["projects"] });
      const prev = qc.getQueryData(["projects"]);
      qc.setQueryData(["projects"], (old = []) => [...old, { ...data, id: `temp-${Date.now()}`, created_date: new Date().toISOString() }]);
      return { prev };
    },
    onError: (err, _, ctx) => {
      if (ctx?.prev) qc.setQueryData(["projects"], ctx.prev);
      toast.error("Failed to save project: " + (err?.message || "unknown error"));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      if (isEdit) qc.invalidateQueries({ queryKey: ["project", project.id] });
    },
    onSuccess: () => { toast.success(isEdit ? "Project updated" : "Project created!"); onClose(); },
  });

  const portfolioSales = portfolios.find(p => p.name === form.portfolio)?.inside_sales_name || "";

  const handleSubmit = () => {
    if (!form.name.trim()) return toast.error("Project name is required");
    if ((form.inside_sales_phone.trim() || form.inside_sales_email.trim()) && !form.inside_sales_name.trim()) return toast.error("Add the inside salesperson's name");
    if (form.inside_sales_email.trim() && !/^\S+@\S+\.\S+$/.test(form.inside_sales_email.trim())) return toast.error("That inside sales email doesn't look right");
    if (mutation.isPending) return;
    mutation.mutate({
      ...form,
      budget_total: form.budget_total === "" ? 0 : Number(form.budget_total),
      budget_spent: form.budget_spent === "" ? 0 : Number(form.budget_spent),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="text-primary">{isEdit ? "Edit Project" : "New Project"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><Label>Project Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Downtown Tower" /></div>
          <div><Label>Address</Label><Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123 Main St, Los Angeles, CA" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Portfolio</Label>
              <ResponsiveSelect
                value={form.portfolio || "__none__"}
                onValueChange={v => setForm(f => ({ ...f, portfolio: v === "__none__" ? "" : v }))}
                placeholder="None"
                options={[{ value: "__none__", label: "None" }, ...portfolios.map(p => ({ value: p.name, label: p.name }))]}
              />
            </div>
            <div><Label>Status</Label>
              <ResponsiveSelect
                value={form.status}
                onValueChange={v => setForm(f => ({ ...f, status: v }))}
                placeholder="Status"
                options={["Planning", "In Progress", "On Hold", "Completed"].map(s => ({ value: s, label: s }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Total Budget ($)</Label><Input type="number" min={0} value={form.budget_total} placeholder="0" onChange={e => setForm(f => ({ ...f, budget_total: e.target.value === "" ? "" : Number(e.target.value) }))} /></div>
            <div><Label>Spent ($)</Label><Input type="number" min={0} value={form.budget_spent} placeholder="0" onChange={e => setForm(f => ({ ...f, budget_spent: e.target.value === "" ? "" : Number(e.target.value) }))} /></div>
          </div>
          <div className="border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Inside Sales (optional)</p>
            <p className="text-[11px] text-muted-foreground mb-3">
              Who takes material orders for this job.{portfolioSales ? ` Leave blank to use ${portfolioSales}, the portfolio's.` : " Leave blank to use the portfolio's, if it has one."}
            </p>
            <div className="space-y-3">
              <Input value={form.inside_sales_name} onChange={e => setForm(f => ({ ...f, inside_sales_name: e.target.value }))} placeholder="Name" />
              <Input type="tel" value={form.inside_sales_phone} onChange={e => setForm(f => ({ ...f, inside_sales_phone: e.target.value }))} placeholder="Mobile number (for text orders)" />
              <Input type="email" value={form.inside_sales_email} onChange={e => setForm(f => ({ ...f, inside_sales_email: e.target.value }))} placeholder="Email (for email orders)" />
            </div>
          </div>
          <Button type="button" onClick={handleSubmit} className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Create Project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}