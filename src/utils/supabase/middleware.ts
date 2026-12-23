import {createServerClient} from "@supabase/ssr";
import {NextResponse, type NextRequest} from "next/server";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {homePath, roleRedirectPath} from "@/lib/role-routing";

function isLocalHost(request: NextRequest) {
  const host = request.headers.get("host") || request.nextUrl.host || "";
  return host.startsWith("127.0.0.1") || host.startsWith("localhost");
}

/** Absolute redirect on the Host the browser used. Next rewrites request.url from 127.0.0.1 to localhost, which drops the Viewer session cookie. */
function hostRedirect(pathWithQuery: string, request: NextRequest) {
  const host = request.headers.get("host") || request.headers.get("x-forwarded-host") || request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "") || "http";
  const target = new URL(pathWithQuery, `${proto}://${host}`);
  // NextResponse.redirect() rewrites 127.0.0.1 to localhost; set Location ourselves.
  return new NextResponse(null, {status: 307, headers: {Location: target.toString()}});
}

function appRedirect(pathWithQuery: string, request: NextRequest, keepSearch = false) {
  if (isLocalHost(request)) return hostRedirect(pathWithQuery, request);
  const redirectUrl = new URL(pathWithQuery, request.url);
  if (keepSearch) redirectUrl.search = request.nextUrl.search;
  return NextResponse.redirect(redirectUrl);
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({name, value}) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({name, value, options}) => supabaseResponse.cookies.set(name, value, options));
        },
      },
    }
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: {user},
  } = await supabase.auth.getUser();

  // Get the pathname from the URL
  const {pathname} = request.nextUrl;

  // Check if this is the root route
  const isRootRoute = pathname === "/";

  // Protected routes that require authentication
  const protectedRoutes = ["/dashboard", "/artists", "/videos"];
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));

  // Auth routes that should redirect to dashboard if already authenticated
  const authRoutes = ["/login", "/register"];
  const isAuthRoute = authRoutes.some((route) => pathname === route);

  // Protected API routes pattern
  const isProtectedApiRoute =
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/health") &&
    !pathname.startsWith("/api/auth") &&
    !pathname.startsWith("/api/auth-test") &&
    !pathname.startsWith("/api/public/") && // Public, unauthenticated endpoints (e.g. share-by-link)
    !/^\/api\/users\/[^/]+\/public-key$/.test(pathname) && // Creator key lookup used by verification
    !pathname.startsWith("/api/oembed") && // oEmbed discovery (WordPress, Notion, etc.)
    !pathname.startsWith("/api/presentation/") && // Proxied presentation QR mint
    !pathname.startsWith("/api/creator/") && // Proxied creator public profile metadata
    !pathname.startsWith("/api/videos/upload") && // Allow upload endpoint (handles its own auth)
    !pathname.startsWith("/api/callbacks") &&
    !pathname.startsWith("/api/webhooks/") &&
    !pathname.startsWith("/api/billing/plans") &&
    !pathname.startsWith("/api/internal/storage-usage");

  // Redirect if accessing protected route without authentication
  if (isProtectedRoute && !user) {
    return appRedirect(`/login?redirectTo=${encodeURIComponent(pathname)}`, request);
  }

  // Role-based UI routing: artists use /artists, everyone else uses /dashboard.
  const isDashboardPath = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isArtistsPath = pathname === "/artists" || pathname.startsWith("/artists/");
  if (user && (isAuthRoute || isRootRoute || isDashboardPath || isArtistsPath)) {
    let role: string | null = "superuser";
    if (!isBootstrapSuperuserEmail(user.email)) {
      const {data: profile, error} = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      // Role unknown (lookup failed): leave the user where they are. Pages and APIs do their own checks.
      role = error ? null : ((profile?.role as string | undefined) ?? "user");
    }
    const target =
      isAuthRoute || isRootRoute ? homePath(role) : role === null ? null : roleRedirectPath(pathname, role);
    if (target) {
      const search = isDashboardPath || isArtistsPath ? request.nextUrl.search : "";
      const redirectResponse = appRedirect(`${target}${search}`, request, Boolean(search) || isDashboardPath || isArtistsPath);
      // Keep session cookies refreshed by getUser() above; dropping them signs the user out.
      supabaseResponse.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
      return redirectResponse;
    }
  }

  // Redirect to login if accessing root route without authentication
  if (isRootRoute && !user) {
    return appRedirect("/login", request);
  }

  // Handle protected API routes
  if (isProtectedApiRoute && !user) {
    return NextResponse.json(
      {success: false, error: {code: "unauthorized", message: "Authentication required"}},
      {status: 401}
    );
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  return supabaseResponse;
}
