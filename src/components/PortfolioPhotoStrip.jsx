import { useState } from "react";
import { PhotoExpanded } from "./PhotoGrid";
import FileImage from "@/components/FileImage";

// The portfolio page shows photos from all of its projects. Tapping one opens it full screen;
// the viewer names the project it belongs to and opens that project on tap.
export default function PortfolioPhotoStrip({ photos = [], projects = [] }) {
  const [selectedIndex, setSelectedIndex] = useState(null);

  if (!photos.length) return null;
  const preview = photos.slice(0, 4);
  const extra = photos.length - preview.length;
  const projectNameFor = (photo) => projects.find(p => p.id === photo.project_id)?.name;

  return (
    <>
      <div className="flex gap-1.5">
        {preview.map((ph, i) => (
          <button
            key={ph.id}
            type="button"
            onClick={() => setSelectedIndex(i)}
            aria-label={`Open photo ${ph.title || ""}`}
            className="relative h-16 w-full flex-1 rounded-lg overflow-hidden bg-accent hover:ring-2 hover:ring-primary/50 transition-all active:scale-95"
          >
            <FileImage src={ph.photo_url} alt={ph.title} className="w-full h-full object-cover" />
            {i === preview.length - 1 && extra > 0 && (
              <span className="absolute inset-0 bg-black/50 flex items-center justify-center text-xs font-semibold text-white">
                +{extra}
              </span>
            )}
          </button>
        ))}
      </div>
      {selectedIndex !== null && photos[selectedIndex] && (
        <PhotoExpanded
          photos={photos}
          index={selectedIndex}
          onIndexChange={setSelectedIndex}
          onClose={() => setSelectedIndex(null)}
          canDelete={false}
          projectName={projectNameFor(photos[selectedIndex])}
        />
      )}
    </>
  );
}