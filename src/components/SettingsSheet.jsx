import { useState } from "react";
import { LogOut, Trash2, Sun, Moon, Database, AlertTriangle, ChevronRight, BarChart3 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useClientAccess } from "@/hooks/useClientAccess";
import ColorThemePicker from "@/components/ColorThemePicker";
import PartnerLogoSettings from "@/components/PartnerLogoSettings";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import OrphanCleanup from "@/components/OrphanCleanup";
import AiAccessSettings from "@/components/AiAccessSettings";

export default function SettingsSheet({ user }) {
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isClientOnly } = useClientAccess();
  const [open, setOpen] = useState(false);
  const [showClearDataDialog, setShowClearDataDialog] = useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearPassword, setClearPassword] = useState("");
  const [clearPasswordError, setClearPasswordError] = useState("");

  const handleClearAllData = async () => {
    setClearPasswordError("");
    setClearing(true);
    try {
      await base44.auth.loginViaEmailPassword(user.email, clearPassword);
    } catch {
      setClearPasswordError("Incorrect password. Please try again.");
      setClearing(false);
      return;
    }
    try {
      const uid = user.id;
      await Promise.all([
        base44.entities.Task.deleteMany({ created_by_id: uid }),
        base44.entities.Project.deleteMany({ created_by_id: uid }),
        base44.entities.Portfolio.deleteMany({ created_by_id: uid }),
        base44.entities.Document.deleteMany({ created_by_id: uid }),
        base44.entities.SitePhoto.deleteMany({ created_by_id: uid }),
        base44.entities.Appointment.deleteMany({ created_by_id: uid }),
        base44.entities.Note.deleteMany({ created_by_id: uid }),
        base44.entities.Contact.deleteMany({ created_by_id: uid }),
        base44.entities.PortfolioMember.deleteMany({ created_by_id: uid }),
        base44.entities.ProjectMember.deleteMany({ created_by_id: uid }),
      ]);
      queryClient.invalidateQueries();
      setClearPassword("");
      setShowClearDataDialog(false);
      setOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl active:scale-95 transition-transform" title="Settings">
            <Avatar className="w-10 h-10 border-2 border-primary cursor-pointer">
              <AvatarFallback className="bg-card text-primary font-bold text-base">
                {user?.full_name?.split(" ").map(n => n[0]).join("").toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
          </button>
        </SheetTrigger>
        <SheetContent side="right" className="w-80 flex flex-col p-0">
          <SheetHeader className="px-6 pt-6 pb-4 flex-shrink-0">
            <SheetTitle>Settings</SheetTitle>
          </SheetHeader>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto px-6 pb-8 space-y-4">
            {/* User info */}
            <div className="bg-muted/50 rounded-xl p-4">
              <p className="text-sm font-medium">{user?.full_name || "User"}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>

            {/* Color theme picker */}
            <ColorThemePicker />
            <PartnerLogoSettings />

            {user?.role === "admin" && (
              <>
                <div className="border-t border-border" />
                <AiAccessSettings />
              </>
            )}

            <div className="border-t border-border" />

            <div className="space-y-2">
              {!isClientOnly && (
                <>
                  <button
                    onClick={() => { setOpen(false); navigate("/report"); }}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-accent transition-colors min-h-[52px]"
                  >
                    <div className="flex items-center gap-3">
                      <BarChart3 className="w-4 h-4 text-primary" />
                      <div className="text-left">
                        <p className="text-sm font-medium">Business report</p>
                        <p className="text-xs text-muted-foreground">Portfolios, jobs and status</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <div className="border-t border-border" />
                </>
              )}

              {/* Theme toggle */}
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-accent transition-colors min-h-[52px]"
              >
                <div className="flex items-center gap-3">
                  {theme === "dark" ? <Sun className="w-4 h-4 text-muted-foreground" /> : <Moon className="w-4 h-4 text-muted-foreground" />}
                  <span className="text-sm font-medium">
                    {theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>

              <div className="border-t border-border" />

              <OrphanCleanup />

              <div className="border-t border-border" />

              {/* Clear all data */}
              <button
                onClick={() => setShowClearDataDialog(true)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-accent transition-colors min-h-[52px]"
              >
                <div className="flex items-center gap-3">
                  <Database className="w-4 h-4 text-orange-500" />
                  <div className="text-left">
                    <p className="text-sm font-medium">Clear All Data</p>
                    <p className="text-xs text-muted-foreground">Remove all projects, tasks & photos</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>

              <div className="border-t border-border" />

              {/* Sign out */}
              <button
                onClick={() => base44.auth.logout()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-accent transition-colors min-h-[52px]"
              >
                <LogOut className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Sign Out</span>
              </button>

              {/* Delete Account */}
              <button
                onClick={() => setShowDeleteAccountDialog(true)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-destructive/10 transition-colors min-h-[52px]"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
                <span className="text-sm font-medium text-destructive">Delete Account</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Clear Data confirmation */}
      <AlertDialog open={showClearDataDialog} onOpenChange={(v) => { setShowClearDataDialog(v); if (!v) { setClearPassword(""); setClearPasswordError(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" /> Clear All Data?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all your portfolios, projects, tasks, documents, photos, appointments, and notes. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="px-1 pb-2">
            <p className="text-sm font-medium mb-1.5">Enter your password to confirm</p>
            <Input
              type="password"
              placeholder="Your account password"
              value={clearPassword}
              onChange={(e) => { setClearPassword(e.target.value); setClearPasswordError(""); }}
              className="min-h-[44px]"
            />
            {clearPasswordError && <p className="text-xs text-destructive mt-1.5">{clearPasswordError}</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]" onClick={() => setClearPassword("")}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleClearAllData}
              disabled={clearing || !clearPassword.trim()}
              className="bg-orange-500 hover:bg-orange-600 text-white min-h-[44px]"
            >
              {clearing ? "Clearing..." : "Clear All Data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account confirmation */}
      <AlertDialog open={showDeleteAccountDialog} onOpenChange={setShowDeleteAccountDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove your account and all associated data. This action cannot be undone. You will be signed out immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  if (typeof base44.auth.deleteAccount === "function") {
                    await base44.auth.deleteAccount();
                  }
                } finally {
                  base44.auth.logout();
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 min-h-[44px]"
            >
              Delete & Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}