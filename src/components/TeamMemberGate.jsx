import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { HardHat, Lock } from "lucide-react";

/**
 * Wraps any action button/trigger. If the current user is a team member (not the app owner / admin
 * who paid), clicking shows an upgrade prompt instead of performing the action.
 *
 * Usage:
 *   <TeamMemberGate action="create projects">
 *     <Button onClick={...}>New Project</Button>
 *   </TeamMemberGate>
 */
export default function TeamMemberGate({ children, action = "use this feature" }) {
  const [showPrompt, setShowPrompt] = useState(false);

  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => base44.auth.me(),
  });

  // Admins (paying owners) pass through freely
  const isTeamMember = user?.role === "user";

  if (!isTeamMember) return children;

  return (
    <>
      {/* Clone child and intercept its click */}
      <span
        onClick={e => { e.preventDefault(); e.stopPropagation(); setShowPrompt(true); }}
        className="contents"
      >
        {children}
      </span>

      <Dialog open={showPrompt} onOpenChange={setShowPrompt}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader>
            <div className="flex justify-center mb-2">
              <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center">
                <HardHat className="w-7 h-7 text-primary-foreground" />
              </div>
            </div>
            <DialogTitle className="text-xl font-extrabold">
              Builder<span style={{ color: "#F5A623" }}>T</span>rac
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pb-2">
            <div className="flex items-center justify-center gap-1.5 text-muted-foreground text-sm">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Your team role doesn't include permission to {action}.</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Please ask your account administrator if you need this access.
            </p>
            <Button className="w-full font-semibold" onClick={() => setShowPrompt(false)}>
              OK
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}