import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import DateInput from "@/components/DateInput";
import { Mic, Sparkles, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { nowParts } from "@/lib/logTypes";

const digits = (s) => String(s || "").replace(/[^0-9+]/g, "");
const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

// Dictate or type a materials order, review it, and open Messages with it ready to send to the portfolio's inside salesperson.
export default function OrderDialog({ open, onClose, project }) {
  const qc = useQueryClient();
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const { data: portfolios = [] } = useQuery({ queryKey: ["portfolios"], queryFn: () => base44.entities.Portfolio.list() });
  const portfolio = portfolios.find((p) => p.name === project.portfolio);
  const salesName = portfolio?.inside_sales_name || "";
  const salesPhone = portfolio?.inside_sales_phone || "";

  const [items, setItems] = useState("");
  const [needed, setNeeded] = useState("");
  const [address, setAddress] = useState(project.address || "");
  const [cleaning, setCleaning] = useState(false);
  const [listening, setListening] = useState(false);
  const [repName, setRepName] = useState("");
  const [repPhone, setRepPhone] = useState("");
  const [savingRep, setSavingRep] = useState(false);
  const recRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setItems(""); setNeeded(""); setAddress(project.address || ""); setRepName(""); setRepPhone("");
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

  const saveRep = async () => {
    if (!repName.trim() || digits(repPhone).length < 7) return toast.error("Add a name and a mobile number");
    setSavingRep(true);
    try {
      await base44.entities.Portfolio.update(portfolio.id, { inside_sales_name: repName.trim(), inside_sales_phone: repPhone.trim() });
      qc.invalidateQueries({ queryKey: ["portfolios"] });
      toast.success("Inside salesperson saved");
    } catch { toast.error("Couldn't save. Please try again."); }
    setSavingRep(false);
  };

  const neededText = needed ? new Date(`${needed}T00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : "";
  const message = [
    `Order for ${project.name}`,
    address.trim() && `Deliver to: ${address.trim()}`,
    neededText && `Needed by: ${neededText}`,
    "",
    items.trim(),
    me?.full_name ? `- ${me.full_name}` : "",
  ].filter((l) => l !== false && l !== undefined).join("\n").trim();

  const send = async () => {
    if (!items.trim()) return toast.error("Say or type what you need first");
    try {
      const n = nowParts();
      await base44.entities.LogEntry.create({
        project_id: project.id, type: "Text/Email", with_whom: salesName, is_order: true, share_with_customer: false,
        summary: `Order text to ${salesName}:\n${message}`, occurred_at: `${n.date}T${n.time}`,
        author_name: me?.full_name || "", author_email: me?.email || "",
      });
      qc.invalidateQueries({ queryKey: ["logs"] });
    } catch { /* still open Messages */ }
    window.location.href = `sms:${digits(salesPhone)}?&body=${encodeURIComponent(message)}`;
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Order materials</DialogTitle></DialogHeader>

        {!portfolio ? (
          <p className="text-sm text-muted-foreground">This job isn't in a portfolio yet. Add it to one, then set that portfolio's inside salesperson.</p>
        ) : !salesPhone ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Who takes orders for <span className="font-semibold text-foreground">{portfolio.name}</span>? Set them once and every job in this portfolio uses them.</p>
            <Input className="h-11" placeholder="Name (e.g. Mike at the lumber yard)" value={repName} onChange={(e) => setRepName(e.target.value)} />
            <Input className="h-11" type="tel" placeholder="Mobile number" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} />
            <Button className="w-full h-11" onClick={saveRep} disabled={savingRep}>{savingRep ? "Saving..." : "Save"}</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">To: <span className="font-semibold text-foreground">{salesName || "Inside sales"}</span> · {salesPhone}</p>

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
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Text preview</p>
                <p className="text-sm whitespace-pre-wrap break-words">{message}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Button variant="outline" className="h-11" onClick={onClose}>Cancel</Button>
              <Button className="h-11 gap-1.5" onClick={send} disabled={!items.trim()}><Send className="w-4 h-4" /> Text {salesName ? salesName.split(" ")[0] : "sales"}</Button>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Opens your Messages app with this ready to send. You tap Send there.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
