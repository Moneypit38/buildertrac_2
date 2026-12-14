import { useQuery } from "@tanstack/react-query";
import { HardDrive } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { getStorageUsed, formatStorage, STORAGE_LIMIT_BYTES, STORAGE_LIMIT_LABEL, STORAGE_WARN_AT } from "@/lib/storage";

export default function StorageUsage() {
  const { data: used, isLoading, isError } = useQuery({
    queryKey: ["storage-used"],
    queryFn: getStorageUsed,
  });

  if (isError) return null;
  const pct = Math.min(100, ((used || 0) / STORAGE_LIMIT_BYTES) * 100);
  const warn = (used || 0) / STORAGE_LIMIT_BYTES >= STORAGE_WARN_AT;

  return (
    <div className="bg-muted/50 rounded-xl p-4 space-y-2">
      <div className="flex items-center gap-2">
        <HardDrive className="w-4 h-4 text-primary" />
        <p className="text-sm font-medium">Storage</p>
      </div>
      <Progress value={isLoading ? 0 : pct} className={warn ? "[&>div]:bg-orange-500" : ""} />
      <p className="text-xs text-muted-foreground">
        {isLoading ? "Checking…" : `${formatStorage(used || 0)} of ${STORAGE_LIMIT_LABEL} used`}
      </p>
    </div>
  );
}
