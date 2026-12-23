import { useState } from "react";
import { Button } from "@/components/ui/button";
import GoogleIcon from "@/components/GoogleIcon";
import { Apple, Loader2 } from "lucide-react";
import { signInWithProvider } from "@/lib/authMfaFlow";

/**
 * "Continue with Google / Apple" buttons for the sign-in and sign-up screens.
 * Accounts created through either provider have no password, so this is the only
 * way back in for them. The provider redirects away and returns to returnTo.
 */
export default function SocialSignIn({ returnTo = "/", onError }) {
  const [busy, setBusy] = useState(null);

  const start = async (provider) => {
    onError?.("");
    setBusy(provider);
    try {
      await signInWithProvider(provider, returnTo);
    } catch (err) {
      onError?.(err.message || "Sign-in failed. Try again.");
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full h-12 font-medium"
        onClick={() => start("google")}
        disabled={!!busy}
      >
        {busy === "google" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <GoogleIcon className="w-5 h-5 mr-2" />}
        Continue with Google
      </Button>
      <Button
        type="button"
        variant="outline"
        className="w-full h-12 font-medium"
        onClick={() => start("apple")}
        disabled={!!busy}
      >
        {busy === "apple" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Apple className="w-5 h-5 mr-2" />}
        Continue with Apple
      </Button>
    </div>
  );
}