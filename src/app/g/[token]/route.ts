import {NextRequest, NextResponse} from "next/server";
import {requireLinkSecret} from "@/lib/drm/secret";
import {visitorMessage} from "@/lib/drm/messages";

function unavailable() {
  return new NextResponse(`<!doctype html><html><body style="margin:0;background:#fff;color:#111;font-family:sans-serif"><main style="padding:1.5rem"><p>${visitorMessage("not_found")}</p></main></body></html>`, {
    status: 404,
    headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
  });
}

function handoffPage(token: string) {
  const unavailableText = JSON.stringify(visitorMessage("not_found"));
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Public library</title></head><body style="margin:0;background:#000;color:#fff;font-family:sans-serif"><main style="padding:1.5rem"><p>Opening library…</p></main><script>
(function () {
  var token = ${JSON.stringify(token)};
  history.replaceState(null, "", "/library");
  fetch("/api/public/library/exchange", {
    method: "POST",
    credentials: "include",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({token: token})
  }).then(function (response) {
    if (!response.ok) {
      document.body.innerHTML = "<main style=\\"padding:1.5rem;background:#fff;color:#111;min-height:100vh\\"><p>" + ${unavailableText} + "</p></main>";
      document.body.style.background = "#fff";
      return;
    }
    location.replace("/library");
  }).catch(function () {
    document.body.innerHTML = "<main style=\\"padding:1.5rem;background:#fff;color:#111;min-height:100vh\\"><p>" + ${unavailableText} + "</p></main>";
    document.body.style.background = "#fff";
  });
})();
</script></body></html>`;
  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function GET(_request: NextRequest, context: {params: Promise<{token: string}>}) {
  try {
    requireLinkSecret();
  } catch {
    return unavailable();
  }
  const {token} = await context.params;
  if (!token) return unavailable();
  return handoffPage(token);
}
