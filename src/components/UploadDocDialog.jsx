import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "../components/ResponsiveSelect";
import { Textarea } from "@/components/ui/textarea";
import { shrinkImage, sizeLabel, tooBig, MAX_OWNER_DOC_MB } from "@/lib/imageUpload";
import { checkStorage, STORAGE_FULL_MESSAGE, STORAGE_LIMIT_LABEL } from "@/lib/storage";

export default function UploadDocDialog({ open, onClose, projectId, doc }) {
  const isEdit = !!doc;
  const [form, setForm] = useState(doc ? {
    name: doc.name || "", category: doc.category || "Plans", description: doc.description || "",
    version: doc.version || 1, size: doc.size || "",
  } : { name: "", category: "Plans", description: "", version: 1, size: "" });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (data) => {
      let file_url = doc?.file_url;
      const payload = { ...data, file_url };
      if (file) {
        setUploading(true);
        try {
          const upload = file.type.startsWith("image/") ? await shrinkImage(file) : file;
          const s = await checkStorage(upload.size);
          if (!s.ok) throw new Error(STORAGE_FULL_MESSAGE);
          if (s.nearFull) toast.warning(`You've used ${s.pct}% of your ${STORAGE_LIMIT_LABEL} storage.`);
          const res = await base44.integrations.Core.UploadPublicFile({ file: upload });
          file_url = res.file_url;
          payload.file_url = res.file_url;
          payload.size = sizeLabel(upload.size);
          payload.size_bytes = upload.size;
        } finally {
          setUploading(false);
        }
      }
      return isEdit ? base44.entities.Document.update(doc.id, payload) : base44.entities.Document.create({ ...payload, project_id: projectId });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents"] }); qc.invalidateQueries({ queryKey: ["storage-used"] }); toast.success(isEdit ? "Document updated" : "Document uploaded!"); onClose(); },
    onError: (err) => toast.error(err?.message || "The document couldn't be uploaded."),
  });

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (tooBig(f, MAX_OWNER_DOC_MB)) return toast.error(`File is too large. Maximum is ${MAX_OWNER_DOC_MB} MB.`);
    setFile(f);
    setForm(fm => ({ ...fm, size: sizeLabel(f.size) }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Document name is required");
    mutation.mutate(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="text-primary">{isEdit ? "Edit Document" : "Upload Document"}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Document Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Structural Plans - Level 4" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Category</Label>
              <ResponsiveSelect
                value={form.category}
                onValueChange={v => setForm(f => ({ ...f, category: v }))}
                options={["Plans", "Invoices", "Change Order", "Permits", "Contract"].map(c => ({ value: c, label: c }))}
              /></div>
            <div><Label>Version</Label><Input type="number" min={1} value={form.version} onChange={e => setForm(f => ({ ...f, version: Number(e.target.value) }))} /></div>
          </div>
          <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional notes..." rows={2} /></div>
          <div>
            <Label>File</Label>
            <Input type="file" onChange={handleFile} />
            <p className="text-[11px] text-muted-foreground mt-1">Photos are shrunk before upload.</p>
          </div>
          <Button type="submit" className="w-full" disabled={mutation.isPending || uploading}>{uploading ? "Uploading file..." : mutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Upload Document"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}