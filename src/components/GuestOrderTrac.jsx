import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mic, Sparkles, Loader2, MessageSquare, Mail } from "lucide-react";
import { toast } from "sonner";
import FastTrac from "@/components/FastTrac";

const digits = (s) => String(s || "").replace(/[^0-9+]/g, "");
const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

// FASTRAC on a share link: dictate or type a materials order, tidy it with AI, then
// open Messages or Mail with the order ready to send to the job's inside salesperson.
export default function GuestOrderTrac({ token, project, portfolio, guestName }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState("");
  const [cleaning, setCleaning] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  // The job's own inside person is used first, then the portfolio's.
  const jobHas = !!(project.inside_sales_phone || project.inside_sales_email);
  const pfHas = !!(portfolio?.inside_sales_phone || portfolio?.inside_sales_email);
  const base = jobHas ? project : pfHas ? portfolio : null;
  const toName = base?.inside_sales_name || "";
  const toPhone = base?.inside_sales_phone || "";
  const toEmail = base?.inside_sales_email || "";

  useEffect(() => {
    if (!open) {
      setItems("");
      try { recRef.current?.stop(); } catch { /* ignore */ }
    }
  }, [open]);
  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* ignore */ } }, []);

  const toggleMic = () => {
    if (listening) { try { recRef.current?.stop(); } catch { /* ignore */ } return; }
    try {
      const rec = new SR();
      rec.lang = "en-US"; rec.interimResults = false; rec.continuous = true;
      rec.onresult = (e) => {
        let t = "";
        for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + " ";
        if (t.trim()) setItems((p) => (p ? p.trimEnd() + "\n" : "") + t.trim());
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => { setListening(false); toast.error("Couldn't hear that. Try your keyboard's microphone instead."); };
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      toast.error("Voice isn't available here. Use your keyboard's microphone instead.");
    }
  };

  const tidy = async () => {
    if (!items.trim()) return toast.error("Say or type what you need first");
    setCleaning(true);
    try {
      const { data } = await base44.functions.invoke("guestAccess", {
        token, action: "aiOrder", project_id: project.id, text: items,
      });
      if (data?.error === "ai_limit") toast.error("That's the daily AI limit for this account. Try again tomorrow.");
      else if (data?.items) setItems(data.items);
      else throw new Error("empty");
    } catch {
      toast.error("Couldn't tidy that up. You can still send it as is.");
    }
    setCleaning(false);
  };

  const message = [
    `Re: ${project.name}`,
    project.address ? `Deliver to: ${project.address}` : null,
    "",
    items.trim(),
    guestName ? `- ${guestName}` : null,
  ].filter((l) => l !== null).join("\n").trim();

  const send = (mode) => {
    if (!items.trim()) return toast.error("Say or type what you need first");
    if (mode === "email") {
      window.location.href = `mailto:${toEmail}?subject=${encodeURIComponent(`Re: ${project.name}`)}&body=${encodeURIComponent(message)}`;
    } else {
      window.location.href = `sms:${digits(toPhone)}?&body=${encodeURIComponent(message)}`;
    }
    setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label="Order materials"
        className="group h-12 w-full gap-1.5 px-3 border-2 border-[#F5A623] bg-[#2C2C2A] text-white hover:bg-[#3a3a37] hover:text-white"
      >
        <FastTrac className="text-[15px]" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle><FastTrac className="text-xl" busy={cleaning} /></DialogTitle></DialogHeader>

          {!base ? (
            <p className="text-sm text-muted-foreground">
              Orders go to the job's inside salesperson. Ask the account owner to add one to this job or to the portfolio, then come back.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Send this order to <span className="font-semibold text-foreground">{toName || "inside sales"}</span>.
              </p>
              <div className="relative">
                <Textarea
                  rows={5}
                  className="text-sm pr-12"
                  placeholder="Tap the mic and say what you need, or type it here."
                  value={items}
                  onChange={(e) => setItems(e.target.value)}
                />
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label="Dictate the order"
                  className={`absolute top-2 right-2 inline-flex items-center justify-center h-11 w-11 rounded-xl ${listening ? "bg-destructive text-destructive-foreground" : "bg-accent text-muted-foreground"}`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
              <Button variant="outline" className="w-full h-11 gap-1.5" onClick={tidy} disabled={cleaning || !items.trim()}>
                {cleaning
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Tidying...</>
                  : <><Sparkles className="w-4 h-4 text-[#F5A623]" /> Tidy it up with AI</>}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                {toPhone && <Button className="h-11 gap-1.5" onClick={() => send("text")}><MessageSquare className="w-4 h-4" /> Text</Button>}
                {toEmail && <Button variant="outline" className="h-11 gap-1.5" onClick={() => send("email")}><Mail className="w-4 h-4" /> Email</Button>}
              </div>
              <p className="text-[11px] text-muted-foreground text-center">Opens Messages or Mail with the order ready to send.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}