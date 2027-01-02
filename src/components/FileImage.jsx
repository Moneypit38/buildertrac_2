import { useEffect, useState } from "react";
import { useFileUrl } from "@/lib/fileUrl";

// A photo may be a normal public link or a private share-link upload, which needs a temporary
// link first. Renders nothing until that link is ready, then fades in as it loads.
export default function FileImage({ src, alt = "", className, style }) {
  const url = useFileUrl(src);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [url]);

  if (!url) return null;
  return (
    <img
      src={url}
      alt={alt}
      className={className}
      style={{ ...style, opacity: loaded ? 1 : 0, transition: "opacity 300ms ease-out" }}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
    />
  );
}