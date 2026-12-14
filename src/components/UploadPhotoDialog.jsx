import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Camera } from "lucide-react";
import { shrinkImage, tooBig, MAX_PHOTO_MB } from "@/lib/imageUpload";
import { checkStorage, STORAGE_FULL_MESSAGE, STORAGE_LIMIT_LABEL } from "@/lib/storage";

export default function UploadPhotoDialog({ open, onClose, projectId, photo }) {
  const isEdit = !!photo;
  const [form, setForm] = useState(photo ? { title: photo.title || "", description: photo.description || "" } : { title: "", description: "" });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(photo?.photo_url || null);
  const [uploading, setUploading] = useState(false);

  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (data) => {
      let photo_url = photo?.photo_url;
      const extra = {};
      if (file) {
        setUploading(true);
        try {
          const small = await shrinkImage(file);
          if (tooBig(small, MAX_PHOTO_MB)) throw new Error(`This photo is too large (${MAX_PHOTO_MB} MB max) and couldn't be shrunk. Try a different photo.`);
          const s = await checkStorage(small.size);
          if (!s.ok) throw new Error(STORAGE_FULL_MESSAGE);
          if (s.nearFull) toast.warning(`You've used ${s.pct}% of your ${STORAGE_LIMIT_LABEL} storage.`);
          const res = await base44.integrations.Core.UploadPublicFile({ file: small });
          photo_url = res.file_url;
          extra.size_bytes = small.size;
        } finally {
          setUploading(false);
        }
      }
      return isEdit ? base44.entities.SitePhoto.update(photo.id, { ...data, photo_url, ...extra }) : base44.entities.SitePhoto.create({ ...data, photo_url, ...extra, project_id: projectId });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["photos"] }); qc.invalidateQueries({ queryKey: ["storage-used"] }); toast.success(isEdit ? "Photo updated" : "Photo uploaded!"); onClose(); },
    onError: (err) => toast.error(err?.message || "The photo couldn't be uploaded."),
  });

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("Please choose a photo.");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("Photo title is required");
    mutation.mutate(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="text-primary flex items-center gap-2"><Camera className="w-5 h-5" /> {isEdit ? "Edit Photo" : "Add Site Photo"}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Photo Title *</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Foundation Pour - South Side" /></div>
          <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="What's happening in this photo..." rows={2} /></div>
          <div>
            <Label>Photo</Label>
            <Input type="file" accept="image/*" onChange={handleFile} />
            <p className="text-[11px] text-muted-foreground mt-1">Shrunk to 1600px before upload.</p>
          </div>
          {preview && <img src={preview} alt="Preview" className="w-full rounded-xl max-h-48 object-cover" />}
          <Button type="submit" className="w-full" disabled={mutation.isPending || uploading}>{uploading ? "Uploading..." : mutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Upload Photo"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}