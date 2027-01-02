import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Trash2, User, CalendarDays, X, FolderKanban, ChevronLeft, ChevronRight } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import FileImage from "@/components/FileImage";
import { toast } from "sonner";
import { markPhotoSeen } from "../lib/viewedContext";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";

function PhotoThumbnail({ photo, canDelete, onSelect }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => base44.entities.SitePhoto.delete(photo.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["photos"] }); toast.success("Photo removed"); },
  });

  return (
    <div
      onClick={() => onSelect(photo)}
      className="relative aspect-square rounded-lg overflow-hidden bg-accent cursor-pointer group hover:ring-2 hover:ring-primary/50 transition-all"
    >
      {photo.photo_url ? (
        <FileImage src={photo.photo_url} alt={photo.title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No image</div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      <p className="absolute bottom-1 left-1 right-1 text-white text-[10px] font-medium truncate opacity-0 group-hover:opacity-100 transition-opacity px-0.5">{photo.title}</p>

      {canDelete && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              onClick={e => e.stopPropagation()}
              className="absolute top-1 right-1 h-11 w-11 flex items-center justify-center bg-black/50 backdrop-blur rounded-xl text-white hover:text-destructive transition-all"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete photo?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently remove "{photo.title}".</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => remove.mutate()} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

// Full-screen photo viewer. Rendered straight into the page body so no header, nav bar
// or animated container can cover it or push it off screen.
export function PhotoExpanded({ photos, index, onIndexChange, onClose, canDelete, projectName }) {
  const qc = useQueryClient();
  const photo = photos[index];
  const hasMany = photos.length > 1;

  // Any place a photo is opened (grid, project strip, etc.) clears its alert
  useEffect(() => { markPhotoSeen(photo.id); }, [photo.id]);

  const step = (dir) => onIndexChange((index + dir + photos.length) % photos.length);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasMany) step(-1);
      if (e.key === "ArrowRight" && hasMany) step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const remove = useMutation({
    mutationFn: () => base44.entities.SitePhoto.delete(photo.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["photos"] }); toast.success("Photo removed"); onClose(); },
  });

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.title || "Photo"}
      className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-3xl overflow-hidden max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="relative">
          {photo.photo_url ? (
            <FileImage src={photo.photo_url} alt={photo.title} className="w-full object-contain max-h-[60vh] bg-black" />
          ) : (
            <div className="w-full h-48 flex items-center justify-center bg-accent text-muted-foreground">No image</div>
          )}
          <button
            onClick={onClose}
            aria-label="Close photo"
            className="absolute top-2 right-2 h-11 w-11 flex items-center justify-center bg-black/60 backdrop-blur rounded-xl text-white hover:text-primary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          {hasMany && (
            <>
              <button
                onClick={() => step(-1)}
                aria-label="Previous photo"
                className="absolute left-2 top-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center bg-black/60 backdrop-blur rounded-full text-white hover:text-primary transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                onClick={() => step(1)}
                aria-label="Next photo"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center bg-black/60 backdrop-blur rounded-full text-white hover:text-primary transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
        </div>
        <div className="p-4 space-y-2 overflow-y-auto">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-base">{photo.title}</h3>
            {hasMany && <span className="text-xs text-muted-foreground shrink-0 pt-0.5">{index + 1} of {photos.length}</span>}
          </div>
          {projectName && photo.project_id && (
            <Link to={`/project/${photo.project_id}`} onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline w-fit">
              <FolderKanban className="w-3 h-3" /> {projectName}
            </Link>
          )}
          {projectName && !photo.project_id && (
            <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
              <FolderKanban className="w-3 h-3" /> {projectName}
            </div>
          )}
          {photo.description && <p className="text-sm text-muted-foreground">{photo.description}</p>}
          <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
            <span className="flex items-center gap-1"><User className="w-3 h-3" /> {photo.created_by || "—"}</span>
            <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {photo.created_date?.slice(0, 10) || ""}</span>
          </div>
          {canDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button className="text-sm text-destructive flex items-center gap-1.5 mt-1 min-h-[44px] hover:underline">
                  <Trash2 className="w-4 h-4" /> Delete photo
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete photo?</AlertDialogTitle>
                  <AlertDialogDescription>This will permanently remove "{photo.title}".</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function PhotoGrid({ photos = [], canDelete = true, projects = [] }) {
  const [selectedIndex, setSelectedIndex] = useState(null);

  const handleSelect = (photo) => {
    markPhotoSeen(photo.id);
    setSelectedIndex(photos.findIndex(p => p.id === photo.id));
  };

  const projectNameFor = (photo) => projects.find(p => p.id === photo.project_id)?.name;

  return (
    <>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {photos.map(p => (
          <PhotoThumbnail key={p.id} photo={p} canDelete={canDelete} onSelect={handleSelect} />
        ))}
      </div>
      {selectedIndex !== null && photos[selectedIndex] && (
        <PhotoExpanded
          photos={photos}
          index={selectedIndex}
          onIndexChange={setSelectedIndex}
          onClose={() => setSelectedIndex(null)}
          canDelete={canDelete}
          projectName={projectNameFor(photos[selectedIndex])}
        />
      )}
    </>
  );
}