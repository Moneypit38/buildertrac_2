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

const digits = (s) => String(s || "").replace(/[^0-9+]/g, "");
const phoneOk = (s) => digits(s).length >= 7;
const emailOk = (s) => /^\S+@\S+\.\S+$/.test(String(s || "").trim());
const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

// Dictate or type a materials order, review it, and open Messages or Mail with it ready to send to the portfolio's inside salesperson.
export default function OrderDialog({ open, onClose, project }) {
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const { data: portfolios = [] } = useQuery({ queryKey: ["portfolios"], queryFn: () => base44.entities.Portfolio.list() });
  const portfolio = portfolios.find((p) => p.name === project.portfolio);
  const salesName = portfolio?.inside_sales_name || "";
  const salesPhone = portfolio?.inside_sales_phone || "";
  const salesEmail = portfolio?.inside_sales_email || "";

  const [items, setItems] = useState("");
  const [needed, setNeeded] = useState("");
  const [address, setAddress] = useState(project.address || "");
  const [cleaning, setCleaning] = useState(false);
  const [listening, setListening] = useState(false);
  const [repName, setRepName] = useState("");
  const [repPhone, setRepPhone] = useState("");
  const [repEmail, setRepEmail] = useState("");
  const [savingRep, setSavingRep] = useState(false);
  const recRef = useRef(null);

  // Recipient: the portfolio's inside salesperson, unless changed for this one order.
  const [override, setOverride] = useState(null);
  const [editing, setEditing] = useState(false);
  const [ovName, setOvName] = useState("");
  const [ovPhone, setOvPhone] = useState("");
  const [ovEmail, setOvEmail] = useState("");
  const toName = override ? override.name : salesName;
  const toPhone = override ? override.phone : salesPhone;
  const toEmail = override ? override.email : salesEmail;

  useEffect(() => {
    if (!open) return;
    setItems(""); setNeeded(""); setAddress(project.address || "");
    setRepName(""); setRepPhone(""); setRepEmail(""); setOverride(null); setEditing(false);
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
  const checkRecipient = (name, phone, email) => {
    if (!name.trim()) { toast.error("Add a name"); return false; }
    if (!phone.trim() && !email.trim()) { toast.error("Add a mobile number, an email, or both"); return false; }
    if (phone.trim() && !phoneOk(phone)) { toast.error("That mobile number looks too short"); return false; }
    if (email.trim() && !emailOk(email)) { toast.error("That email address doesn't look right"); return false; }
    return true;
  };

  const saveRecipient = async (name, phone, email, after) => {
    if (!checkRecipient(name, phone, email)) return;
    setSavingRep(true);
    try {
      await base44.entities.Portfolio.update(portfolio.id, { inside_sales_name: name.trim(), inside_sales_phone: phone.trim(), inside_sales_email: email.trim() });
      qc.invalidateQueries({ queryKey: ["portfolios"] });
      after?.();
    } catch { toast.error("Couldn't save. Please try again."); }
    setSavingRep(false);
  };

  const startEdit = () => { setOvName(toName); setOvPhone(toPhone); setOvEmail(toEmail); setEditing(true); };
  const useOnce = () => {
    if (!checkRecipient(ovName, ovPhone, ovEmail)) return;
    setOverride({ name: ovName.trim(), phone: ovPhone.trim(), email: ovEmail.trim() });
    setEditing(false);
  };
  const saveDefault = () => saveRecipient(ovName, ovPhone, ovEmail, () => { setOverride(null); setEditing(false); toast.success("Saved as the new default"); });

  const neededText = needed ? new Date(`${needed}T00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : "";
  const message = [
    `Order for ${project.name}`,
    address.trim() ? `Deliver to: ${address.trim()}` : null,
    neededText ? `Needed by: ${neededText}` : null,
    "",
    items.trim(),
    me?.full_name ? `- ${me.full_name}` : null,
  ].filter((l) => l !== null).join("\n").trim();

  const send = async (mode) => {
    if (!items.trim()) return toast.error("Say or type what you need first");
    try {
      const n = nowParts();
      await base44.entities.LogEntry.create({
        project_id: project.id, type: "Text/Email", with_whom: toName, is_order: true, share_with_customer: false,
        summary: `Order ${mode === "email" ? "email" : "text"} to ${toName}:\n${message}`, occurred_at: `${n.date}T${n.time}`,
        author_name: me?.full_name || "", author_email: me?.email || "",
      });
      qc.invalidateQueries({ queryKey: ["logs"] });
    } catch { /* still open the app */ }
    if (mode === "email") {
      window.location.href = `mailto:${toEmail.trim()}?subject=${encodeURIComponent(`Order for ${project.name}`)}&body=${encodeURIComponent(message)}`;
    } else {
      window.location.href = `sms:${digits(toPhone)}?&body=${encodeURIComponent(message)}`;
    }
    onClose();
  };

  const first = toName ? toName.split(" ")[0] : "sales";
  const both = !!toPhone && !!toEmail;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Order materials</DialogTitle></DialogHeader>

        {!portfolio ? (
          <p className="text-sm text-muted-foreground">This job isn't in a portfolio yet. Add it to one, then set that portfolio's inside salesperson.</p>
        ) : !salesPhone && !salesEmail ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Who takes orders for <span className="font-semibold text-foreground">{portfolio.name}</span>? Set them once and every job in this portfolio uses them. Add a mobile number, an email, or both.</p>
            <Input className="h-11" placeholder="Name (e.g. Mike at the lumber yard)" value={repName} onChange={(e) => setRepName(e.target.value)} />
            <Input className="h-11" type="tel" placeholder="Mobile number (for text)" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} />
            <Input className="h-11" type="email" placeholder="Email (optional)" value={repEmail} onChange={(e) => setRepEmail(e.target.value)} />
            <Button className="w-full h-11" onClick={() => saveRecipient(repName, repPhone, repEmail, () => toast.success("Inside salesperson saved"))} disabled={savingRep}>{savingRep ? "Saving..." : "Save"}</Button>
          </div>
        ) : (
          <div className="space-y-3">
            {editing ? (
              <div className="rounded-lg border border-border p-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Send this order to</p>
                <Input className="h-11" placeholder="Name" value={ovName} onChange={(e) => setOvName(e.target.value)} />
                <Input className="h-11" type="tel" placeholder="Mobile number (for text)" value={ovPhone} onChange={(e) => setOvPhone(e.target.value)} />
                <Input className="h-11" type="email" placeholder="Email (optional)" value={ovEmail} onChange={(e) => setOvEmail(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-11" onClick={useOnce}>Use for this order</Button>
                  <Button variant="outline" className="h-11" onClick={saveDefault} disabled={savingRep}>{savingRep ? "Saving..." : "Save as default"}</Button>
                </div>
                <button type="button" onClick={() => setEditing(false)} className="w-full text-xs text-muted-foreground min-h-[36px]">Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <p className="flex-1 min-w-0 text-xs text-muted-foreground break-words">
                  To: <span className="font-semibold text-foreground">{toName || "Inside sales"}</span>
                  {toPhone ? ` · ${toPhone}` : ""}{toEmail ? ` · ${toEmail}` : ""}{override ? " (this order only)" : ""}
                </p>
                {override && <button type="button" onClick={() => setOverride(null)} className="text-xs text-primary font-semibold min-h-[44px] px-1">Reset</button>}
                <button type="button" onClick={startEdit} className="inline-flex items-center gap-1 text-xs text-primary font-semibold min-h-[44px] px-2 rounded-xl active:bg-accent"><Pencil className="w-3.5 h-3.5" /> Change</button>
              </div>
            )}

            <div className="space-y-2">
              <Textarea rows={5} className="text-sm" value={items} onChange={(e) => setItems(e.target.value)}
                placeholder="Say or type the order. Example: twenty sheets of half inch drywall and four boxes of screws. (Tap the microphone on your keyboard to dictate.)" />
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
