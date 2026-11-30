import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";

// Owner-only control over who may spend AI credits. An account with no entry here
// (and that isn't the app admin) gets nothing from the AI features.
export default function AiAccessSettings() {
  const [accounts, setAccounts] = useState([]);
  const [approved, setApproved] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    (async () => {
      const [users, access] = await Promise.all([
        base44.entities.User.list(),
        base44.entities.AiAccess.list(),
      ]);
      setAccounts(users.filter((u) => u.email));
      setApproved(new Set(access.filter((a) => a.approved !== false).map((a) => String(a.email).toLowerCase())));
      setLoading(false);
    })();
  }, []);

  const toggle = async (account, on) => {
    const email = String(account.email || "").trim().toLowerCase();
    if (!email) return;
    setBusy(email);
    try {
      const existing = (await base44.entities.AiAccess.filter({ email }))[0];
      if (existing) {
        await base44.entities.AiAccess.update(existing.id, { approved: on, name: account.full_name || "" });
      } else if (on) {
        await base44.entities.AiAccess.create({ email, name: account.full_name || "", approved: true });
      }
      setApproved((prev) => {
        const next = new Set(prev);
        if (on) next.add(email); else next.delete(email);
        return next;
      });
      toast.success(on ? "AI turned on" : "AI turned off");
    } catch {
      toast.error("Couldn't save that");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 px-1">
        <Sparkles className="w-4 h-4 text-[#F5A623]" />
        <div className="text-left">
          <p className="text-sm font-medium">AI access</p>
          <p className="text-xs text-muted-foreground">Only switched-on accounts can use AI</p>
        </div>
      </div>
      {loading ? (
        <p className="text-xs text-muted-foreground px-1">Loading…</p>
      ) : accounts.length === 0 ? (
        <p className="text-xs text-muted-foreground px-1">No accounts yet.</p>
      ) : (
        <div className="rounded-xl bg-muted/50 divide-y divide-border">
          {accounts.map((account) => {
            const email = String(account.email).toLowerCase();
            return (
              <div key={account.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{account.full_name || email}</p>
                  <p className="text-xs text-muted-foreground truncate">{email}</p>
                </div>
                <Switch
                  checked={approved.has(email)}
                  disabled={busy === email}
                  onCheckedChange={(value) => toggle(account, value)}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}