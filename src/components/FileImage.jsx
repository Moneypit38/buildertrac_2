import { useFileUrl } from "@/lib/fileUrl";

// A photo may be a normal public link or a private share-link upload, which needs a temporary
// link first. Renders nothing until that link is ready.
export default function FileImage({ src, alt = "", className, style }) {
  const url = useFileUrl(src);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} style={style} />;
}