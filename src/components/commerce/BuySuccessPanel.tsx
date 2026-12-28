"use client";

import {useEffect, useState} from "react";

export function BuySuccessPanel({sessionId}: {sessionId: string | null}) {
  const [message, setMessage] = useState("Confirming payment…");

  useEffect(() => {
    if (!sessionId) {
      setMessage("Missing checkout session.");
      return;
    }
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries += 1;
      const body = await fetch(`/api/public/commerce/checkout?session_id=${encodeURIComponent(sessionId)}`).then((r) => r.json());
      if (body.data?.licensePath) {
        window.location.href = body.data.licensePath;
        window.clearInterval(timer);
        return;
      }
      if (tries > 20) {
        setMessage("Payment received. Your license link will appear here when activation finishes. Refresh in a moment.");
        window.clearInterval(timer);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [sessionId]);

  return (
    <main className="p-6">
      <p>{message}</p>
    </main>
  );
}
