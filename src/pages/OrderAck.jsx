import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import FastTrac from "@/components/FastTrac";

// Public page opened from the "Got it" link in an order text or email. No sign-in.
export default function OrderAck() {
  const { token } = useParams();
  const [order, setOrder] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | missing | busy
  const [error, setError] = useState("");

  const call = async (action) => {
    const { data } = await base44.functions.invoke("orderAck", { token, action });
    return data;
  };

  useEffect(() => {
    let live = true;
    call("view")
      .then((d) => { if (live) { setOrder(d); setState("ready"); } })
      .catch(() => { if (live) setState("missing"); });
    return () => { live = false; };
  }, [token]);

  const confirm = async () => {
    setState("busy");
    setError("");
    try {
      setOrder(await call("confirm"));
    } catch {
      setError("Couldn't send that. Please try again.");
    }
    setState("ready");
  };

  const when = order?.acked_at
    ? new Date(order.acked_at).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center"><FastTrac className="text-2xl" /></div>

        {state === "loading" && (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        )}

        {state === "missing" && (
          <p className="text-center text-sm text-muted-foreground">This link isn't valid anymore. Ask the sender to send it again.</p>
        )}

        {(state === "ready" || state === "busy") && order && (
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div>
              <p className="text-xs text-muted-foreground">{order.from_name ? `From ${order.from_name}` : "Order"}</p>
              {order.project_name && <p className="font-semibold">{order.project_name}</p>}
            </div>
            <p className="text-sm whitespace-pre-wrap break-words">{order.message.replace(/^(Text|Email) to [^\n]*:\n/, "")}</p>
            {order.acked_at ? (
              <div className="flex items-center gap-2 text-sm text-green-700 font-medium">
                <CheckCircle2 className="w-5 h-5" /> Got it, confirmed {when}
              </div>
            ) : (
              <Button className="w-full h-12 text-base" onClick={confirm} disabled={state === "busy"}>
                {state === "busy" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Got it"}
              </Button>
            )}
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
