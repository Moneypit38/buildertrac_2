import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import DateInput from "@/components/DateInput";
import { Mic, Sparkles, Loader2, Send, Pencil, Mail } from "lucide-react";
import { toast } from "sonner";
import { nowParts } from "@/lib/logTypes";
import FastTrac from "@/components/FastTrac";
import { newAckToken, ackUrl } from "@/lib/ack";

const digits = (s) => String(s || "").replace(/[^0-9+]/g, "");
const phoneOk = (s) => digits(s).length >= 7;
const emailOk = (s) => /^\S+@\S+\.\S+$/.test(String(s || "").trim());
const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

// Dictate or type a materials order, review it, and open Messages or Mail with it ready to send.
// The recipient is the job's own inside salesperson if it has one, otherwise the portfolio's.
export default function OrderDialog({ open, onClose, project }) {
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const { data: portfolios = [] } = useQuery({ queryKey: ["portfolios"], queryFn: () => base44.entities.Portfolio.list() });
  const portfolio = portfolios.find((p) => p.name === project.portfolio);

  const jobHas = !!(project.inside_sales_phone || project.inside_sales_email);
  const pfHas = !!(portfolio?.inside_sales_phone || portfolio?.inside_sales_email);
  const source = jobHas ? "job" : pfHas ? "portfolio" : null;
  const base = source === "job" ? project : source === "portfolio" ? portfolio : null;
  const salesName = base?.inside_sales_name || "";
  const salesPhone = base?.inside_sales_phone || "";
  const salesEmail = base?.inside_sales_email || "";

  const [items, setItems] = useState("");
  const [needed, setNeeded] = useState("");
  const [address, setAddress] = useState(project.address || "");
  const [cleaning, setCleaning] = useState(false);
  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);
  const recRef = useRef(null);

  // The form used both for first-time setup and for "Change".
  const [editing, setEditing] = useState(false);
  const [fName, setFName] = useState("");
  const [fPhone, setFPhone] = useState("");
  const [fEmail, setFEmail] = useState("");

  // Recipient for this one order only.
  const [override, setOverride] = useState(null);
  const toName = override ? override.name : salesName;
  const toPhone = override ? override.phone : salesPhone;
  const toEmail = override ? override.email : salesEmail;

  useEffect(() => {
    if (!open) return;
    setItems(""); setNeeded(""); setAddress(project.address || "");
    setFName(""); setFPhone(""); setFEmail(""); setOverride(null); setEditing(false);
  }, [open, project.id, project.address]);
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
      const { data } = await base44.functions.invoke("aiAssist", { action: "order", text: items, project_name: project.name });
      if (data?.items) setItems(data.items); else throw new Error("empty");
    } catch {
      toast.error("Couldn't tidy that up. You can still send it as is.");
    }
    setCleaning(false);
  };

  // A recipient needs a name and at least one way to reach them.
  const check = () => {
    if (!fName.trim()) { toast.error("Add a name"); return false; }
    if (!fPhone.trim() && !fEmail.trim()) { toast.error("Add a mobile number, an email, or both"); return false; }
    if (fPhone.trim() && !phoneOk(fPhone)) { toast.error("That mobile number looks too short"); return false; }
    if (fEmail.trim() && !emailOk(fEmail)) { toast.error("That email address doesn't look right"); return false; }
    return true;
  };
  const values = () => ({ inside_sales_name: fName.trim(), inside_sales_phone: fPhone.trim(), inside_sales_email: fEmail.trim() });

  const saveTo = async (target) => {
    if (!check()) return;
    setSaving(true);
    try {
      if (target === "portfolio") {
        await base44.entities.Portfolio.update(portfolio.id, values());
        qc.invalidateQueries({ queryKey: ["portfolios"] });
      } else {
        await base44.entities.Project.update(project.id, values());
        qc.invalidateQueries({ queryKey: ["project", project.id] });
        qc.invalidateQueries({ queryKey: ["projects"] });
      }
      setOverride(null);
      setEditing(false);
      toast.success(target === "portfolio" ? `Saved for all of ${portfolio.name}` : "Saved for this job");
    } catch { toast.error("Couldn't save. Please try again."); }
    setSaving(false);
  };

  const useOnce = () => {
    if (!check()) return;
    setOverride({ name: fName.trim(), phone: fPhone.trim(), email: fEmail.trim() });
    setEditing(false);
  };
  const startEdit = () => { setFName(toName); setFPhone(toPhone); setFEmail(toEmail); setEditing(true); };

  const neededText = needed ? new Date(`${needed}T00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : "";
  const message = [
    `Re: ${project.name}`,
    address.trim() ? `Deliver to: ${address.trim()}` : null,
    neededText ? `Needed by: ${neededText}` : null,
    "",
    items.trim(),
    me?.full_name ? `- ${me.full_name}` : null,
  ].filter((l) => l !== null).join("\n").trim();

  const send = async (mode) => {
    if (!items.trim()) return toast.error("Say or type what you need first");
    const ackToken = newAckToken();
    let sent = message;
    try {
      const n = nowParts();
      await base44.entities.LogEntry.create({
        project_id: project.id, type: "Text/Email", with_whom: toName, is_order: true, share_with_customer: false, ack_token: ackToken,
        summary: `${mode === "email" ? "Email" : "Text"} to ${toName}:\n${message}`, occurred_at: `${n.date}T${n.time}`,
        author_name: me?.full_name || "", author_email: me?.email || "",
      });
      const url = ackUrl(ackToken);
      sent = `${message}\n\nTap to confirm you got this: ${url}\n\n(Link won't open? Copy and paste into your browser: ${url.replace(/^https?:\/\//, "")})`;
      qc.invalidateQueries({ queryKey: ["logs"] });
    } catch { /* still open the app, just without a confirm link */ }
    if (mode === "email") {
      window.location.href = `mailto:${toEmail.trim()}?subject=${encodeURIComponent(`Re: ${project.name}`)}&body=${encodeURIComponent(sent)}`;
    } else {
      window.location.href = `sms:${digits(toPhone)}?&body=${encodeURIComponent(sent)}`;
    }
    onClose();
  };

  const first = toName ? toName.split(" ")[0] : "sales";
  const both = !!toPhone && !!toEmail;
  const whose = override ? "this order only" : source === "job" ? "set for this job" : "portfolio default";

  const form = (
    <div className="space-y-2">
      <Input className="h-11" placeholder="Name (e.g. Mike at the lumber yard)" value={fName} onChange={(e) => setFName(e.target.value)} />
      <Input className="h-11" type="tel" placeholder="Mobile number (for text)" value={fPhone} onChange={(e) => setFPhone(e.target.value)} />
      <Input className="h-11" type="email" placeholder="Email (optional)" value={fEmail} onChange={(e) => setFEmail(e.target.value)} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle><FastTrac className="text-xl" /></DialogTitle></DialogHeader>

        {!source ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Who is your inside person for <span className="font-semibold text-foreground">{project.name}</span>? Orders and messages go to them. Add a mobile number, an email, or both.</p>
            {form}
            <Button className="w-full h-11" onClick={() => saveTo("job")} disabled={saving}>{saving ? "Saving..." : "Save for this job"}</Button>
            {portfolio && (
              <Button variant="outline" className="w-full h-11" onClick={() => saveTo("portfolio")} disabled={saving}>Save for all of {portfolio.name}</Button>
            )}
            <p className="text-[11px] text-muted-foreground text-center">A job's own salesperson is used first. Jobs without one use the portfolio's.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {editing ? (
              <div className="rounded-lg border border-border p-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Send this order to</p>
                {form}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="h-11" onClick={useOnce}>This order only</Button>
                  <Button className="h-11" onClick={() => saveTo("job")} disabled={saving}>{saving ? "Saving..." : "Save for this job"}</Button>
                </div>
                {portfolio && (
                  <button type="button" onClick={() => saveTo("portfolio")} disabled={saving} className="w-full text-xs text-primary font-semibold min-h-[40px]">Save for all of {portfolio.name} instead</button>
                )}
                <button type="button" onClick={() => setEditing(false)} className="w-full text-xs text-muted-foreground min-h-[36px]">Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <p className="flex-1 min-w-0 text-xs text-muted-foreground break-words">
                  To: <span className="font-semibold text-foreground">{toName || "Inside sales"}</span>
                  {toPhone ? ` · ${toPhone}` : ""}{toEmail ? ` · ${toEmail}` : ""} ({whose})
                </p>
                {override && <button type="button" onClick={() => setOverride(null)} className="text-xs text-primary font-semibold min-h-[44px] px-1">Reset</button>}
                <button type="button" onClick={startEdit} className="inline-flex items-center gap-1 text-xs text-primary font-semibold min-h-[44px] px-2 rounded-xl active:bg-accent"><Pencil className="w-3.5 h-3.5" /> Change</button>
              </div>
            )}

            <div className="space-y-2">
              <Textarea rows={5} className="text-sm" value={items} onChange={(e) => setItems(e.target.value)}
                placeholder="What do you need? Say or type it. Example: twenty pieces of 2 by 4 by 16 treated, and four boxes of screws. Saying "pieces of" keeps the number and the size apart. (Tap the microphone on your keyboard to dictate.)" />
              <div className="flex gap-2">
                {SR && (
                  <Button type="button" variant={listening ? "default" : "outline"} className="flex-1 h-11 gap-1.5" onClick={toggleMic}>
                    <Mic className="w-4 h-4" /> {listening ? "Listening... tap to stop" : "Speak"}
                  </Button>
                )}
                <Button type="button" variant="outline" className="flex-1 h-11 gap-1.5" onClick={tidy} disabled={cleaning || !items.trim()}>
                  {cleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Tidy with AI
                </Button>
              </div>
            </div>

            <Input className="h-11" placeholder="Deliver to" value={address} onChange={(e) => setAddress(e.target.value)} />
            <DateInput className="h-11" placeholder="Needed by" value={needed} onChange={(e) => setNeeded(e.target.value)} />

            {items.trim() && (
              <div className="rounded-lg border border-border bg-accent/40 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Preview</p>
                <p className="text-sm whitespace-pre-wrap break-words">{message}</p>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className={`grid gap-2 ${both ? "grid-cols-2" : "grid-cols-1"}`}>
                {toPhone && (
                  <Button className="h-11 gap-1.5" onClick={() => send("text")} disabled={!items.trim()}><Send className="w-4 h-4" /> Text {first}</Button>
                )}
                {toEmail && (
                  <Button variant={toPhone ? "outline" : "default"} className="h-11 gap-1.5" onClick={() => send("email")} disabled={!items.trim()}><Mail className="w-4 h-4" /> Email {first}</Button>
                )}
              </div>
              <Button variant="ghost" className="w-full h-11" onClick={onClose}>Cancel</Button>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Opens your Messages or Mail app with this ready to send. You tap Send there.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
