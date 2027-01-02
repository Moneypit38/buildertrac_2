import { useState, useEffect } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, FolderKanban, FileText, Camera, Layers, ChevronLeft, MessageCircle } from "lucide-react";
import { useChatBadge } from "@/hooks/useChatBadge";
import HolidayOrnament from "./HolidayOrnament";
import SantaHat from "./SantaHat";
import { useSeason } from "@/lib/holiday";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { base44 } from "@/api/base44Client";
import { motion } from "framer-motion";
import { markViewed, getLastViewed } from "../hooks/useLastViewed";
import { ViewedContext, isUnseenRecent, useSeenIds } from "../lib/viewedContext";
import SettingsSheet from "./SettingsSheet";
import PartnerLogo from "./PartnerLogo";
import SiteFooter from "./SiteFooter";
import CelebrationHost from "./CelebrationHost";


// Tab page components — rendered persistently to preserve state
import Dashboard from "../pages/Dashboard";
import Portfolios from "../pages/Portfolios";
import Projects from "../pages/Projects";
import Documents from "../pages/Documents";
import Photos from "../pages/Photos";

// Map nav paths to their "last viewed" section keys
const NAV_SECTION_KEYS = {
  "/documents": "docs",
  "/photos": "photos",
};

const navItems = [
  { path: "/", icon: LayoutDashboard, label: "Home", Component: Dashboard },
  { path: "/portfolios", icon: Layers, label: "Portfolios", Component: Portfolios },
  { path: "/projects", icon: FolderKanban, label: "Projects", Component: Projects },
  { path: "/documents", icon: FileText, label: "Docs", Component: Documents },
  { path: "/photos", icon: Camera, label: "Photos", Component: Photos },
];

function isTabPath(pathname) {
  return navItems.some(n =>
    n.path === "/" ? pathname === "/" : pathname === n.path || pathname.startsWith(n.path + "/")
  );
}

function getActiveTab(pathname) {
  if (pathname === "/") return "/";
  const match = navItems.find(n => n.path !== "/" && (pathname === n.path || pathname.startsWith(n.path + "/")));
  return match?.path || "/";
}

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const season = useSeason();
  const chatBadge = useChatBadge();
  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const queryClient = useQueryClient();
  const { refreshing, ready, touchHandlers } = usePullToRefresh(() => queryClient.invalidateQueries());
  const [lastViewedTimes, setLastViewedTimes] = useState({
    docs: getLastViewed("docs"),
    photos: getLastViewed("photos"),
  });

  const onTab = isTabPath(location.pathname);
  const activeTab = getActiveTab(location.pathname);
  const isChildRoute = !onTab;

  // Lazy-mount tabs: only mount a tab once it's been visited, then keep it alive
  const [mountedTabs, setMountedTabs] = useState(() => new Set([activeTab]));
  useEffect(() => {
    setMountedTabs(prev => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  // A detail page opened from a scrolled page (a project opened from a portfolio, for example)
  // starts at the top instead of at the previous page's scroll position.
  useEffect(() => {
    if (isChildRoute) window.scrollTo(0, 0);
  }, [location.pathname, isChildRoute]);

  // Fetch data needed for nav badge counts
  const { data: docs = [] } = useQuery({ queryKey: ["documents"], queryFn: () => base44.entities.Document.list(), staleTime: 60000 });
  const { data: photos = [] } = useQuery({ queryKey: ["photos"], queryFn: () => base44.entities.SitePhoto.list(), staleTime: 60000 });

  // Mark section as viewed whenever the active tab changes OR on first mount
  useEffect(() => {
    const sectionKey = NAV_SECTION_KEYS[activeTab];
    if (sectionKey) {
      markViewed(sectionKey);
      const newTs = getLastViewed(sectionKey);
      setLastViewedTimes(prev => ({ ...prev, [sectionKey]: newTs }));
      if (sectionKey === "photos") window.dispatchEvent(new Event("photos-seen-updated"));
      if (sectionKey === "docs") window.dispatchEvent(new Event("docs-seen-updated"));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, onTab]); // onTab included so navigating back to a tab from a child route also triggers

  // Badge counts per nav path
  // Re-renders when a photo/doc is opened, so the dot clears right away
  const { seenPhotoIds, seenDocIds } = useSeenIds();
  const navBadges = {
    "/documents": docs.filter(d => isUnseenRecent(d.created_date, seenDocIds, d.id)).length,
    "/photos": photos.filter(ph => isUnseenRecent(ph.created_date, seenPhotoIds, ph.id)).length,
  };

  return (
    <ViewedContext.Provider value={lastViewedTimes}>
    <div className="min-h-screen flex flex-col relative isolate" style={{ backgroundColor: 'hsl(var(--background))', backgroundImage: 'var(--decor-bg, none)', backgroundSize: 'var(--decor-bg-size, 160px 160px)' }}>
      {/* Soft theme-colored glow behind the top of the page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 -z-10"
        style={{ background: "radial-gradient(120% 100% at 50% 0%, hsl(var(--primary) / 0.10), transparent 70%)" }}
      />
      {/* Header with safe-area top inset */}
      <header
        className="sticky top-0 z-50 bg-card border-b-2 border-primary"
        style={{ paddingTop: `max(0.75rem, env(safe-area-inset-top))`, paddingBottom: "0.75rem" }}
      >
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 'var(--decor-strip-h, 0px)', background: 'var(--decor-strip, none)', pointerEvents: 'none' }} />
        <div className="max-w-2xl mx-auto px-4 flex items-center justify-between">
          {/* Brand or Back button */}
          {isChildRoute ? (
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-primary font-semibold min-h-[48px] min-w-[48px] -ml-1.5 px-2 rounded-xl active:bg-accent transition-colors"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={2.5} />
              <span className="text-base">Back</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-h-[48px]">
              <Link to="/" className="font-display text-xl font-extrabold text-foreground tracking-tight flex items-center">
                Builder<span className="relative" style={{color: "#F5A623"}}>T{season === "christmas" && <SantaHat />}</span>rac<HolidayOrnament />
              </Link>
              <PartnerLogo />
            </div>
          )}

          {/* Right actions */}
          <div className="flex items-center gap-1.5">
            <Link to="/chat" aria-label="Chat" className="relative inline-flex items-center justify-center h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground active:bg-accent transition-colors">
              <MessageCircle className="w-6 h-6" />
              {chatBadge && <span className="absolute top-2 right-2 w-3 h-3 rounded-full bg-yellow-300 ring-2 ring-background animate-pulse" />}
            </Link>
            <SettingsSheet user={user} />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto" style={{ paddingBottom: "calc(4rem + env(safe-area-inset-bottom))" }} {...touchHandlers}>
        {/* Pull-to-refresh indicator */}
        {ready && !refreshing && (
          <div className="flex justify-center py-3 text-xs font-semibold text-primary">Release to refresh</div>
        )}
        {refreshing && (
          <div className="flex justify-center py-3">
            <div className="w-5 h-5 border-2 border-border border-t-primary rounded-full animate-spin" />
          </div>
        )}
        {/* Tab pages — lazily mounted on first visit, then kept alive (hidden) */}
          {navItems.map(({ path, Component }) => (
            mountedTabs.has(path) ? (
              <div key={path} className={onTab && activeTab === path ? "block" : "hidden"}>
                <Component />
              </div>
            ) : null
          ))}

          {/* Child routes (e.g. /project/:id) — slide in over tabs.
              No exit animation here: with an exiting wrapper the next page was mounted inside it and
              then destroyed and rebuilt, which broke taps on a page opened from another detail page. */}
          {isChildRoute && (
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
            >
              <Outlet />
            </motion.div>
          )}
        {!isChildRoute && <SiteFooter />}
      </main>

      {/* Bottom nav with safe-area bottom inset */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t-2 border-primary"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="max-w-2xl mx-auto flex justify-around px-1.5 gap-0.5">
          {navItems.map(({ path, icon: Icon, label }) => {
            const isActive = path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);
            const badgeCount = navBadges[path] || 0;
            return (
              <Link
                key={path}
                to={path}
                className={`flex-1 flex flex-col items-center gap-1 min-h-[56px] py-2.5 rounded-xl transition-all duration-200 relative active:scale-95 ${isActive ? "text-primary bg-accent" : "text-muted-foreground hover:text-foreground"}`}
              >
                <motion.span
                  className="relative"
                  animate={isActive ? { scale: 1.15 } : { scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                  <Icon className="w-6 h-6" strokeWidth={2.25} />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-yellow-300 ring-2 ring-background animate-pulse" />
                  )}
                </motion.span>
                <span className="text-[11px] font-medium">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CelebrationHost />
    </div>
    </ViewedContext.Provider>
  );
}