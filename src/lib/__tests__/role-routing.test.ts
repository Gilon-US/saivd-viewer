import {homePath, roleRedirectPath} from "@/lib/role-routing";

const VIEWER_ROLES = ["user", "admin", "superuser", "network", null, undefined, "something-new"];

describe("homePath", () => {
  it.each(["artist", "artist_admin"])("%s lands on /artists", (role) => expect(homePath(role)).toBe("/artists"));
  it.each(VIEWER_ROLES)("%s lands on /dashboard/videos", (role) => expect(homePath(role)).toBe("/dashboard/videos"));
});

describe("roleRedirectPath", () => {
  it.each(VIEWER_ROLES)("never moves %s off /dashboard", (role) => {
    for (const p of ["", "/videos", "/images", "/upload", "/preferences", "/settings/users/1", "/testing"]) {
      expect(roleRedirectPath(`/dashboard${p}`, role)).toBeNull();
    }
  });

  it.each(VIEWER_ROLES)("sends %s from /artists to /dashboard/videos", (role) => {
    for (const p of ["", "/videos", "/settings", "/settings/users", "/anything/new"]) {
      expect(roleRedirectPath(`/artists${p}`, role)).toBe("/dashboard/videos");
    }
  });

  it.each(["artist", "artist_admin"])("maps shared dashboard pages for %s", (role) => {
    for (const p of ["/videos", "/images", "/upload", "/preferences"]) {
      expect(roleRedirectPath(`/dashboard${p}`, role)).toBe(`/artists${p}`);
    }
    expect(roleRedirectPath("/dashboard", role)).toBe("/artists");
    expect(roleRedirectPath("/dashboard/unknown", role)).toBe("/artists");
    expect(roleRedirectPath("/dashboard/testing", role)).toBeNull();
  });

  it.each(["artist", "artist_admin"])("leaves %s alone on artist pages, including new ones", (role) => {
    for (const p of ["", "/videos", "/images", "/upload", "/preferences", "/anything/new"]) {
      expect(roleRedirectPath(`/artists${p}`, role)).toBeNull();
    }
  });

  it("gives settings to artist_admin only", () => {
    expect(roleRedirectPath("/dashboard/settings", "artist_admin")).toBe("/artists/settings");
    expect(roleRedirectPath("/dashboard/settings/users/42", "artist_admin")).toBe("/artists/settings/users/42");
    expect(roleRedirectPath("/artists/settings/users", "artist_admin")).toBeNull();
    expect(roleRedirectPath("/dashboard/settings/users", "artist")).toBe("/artists");
    expect(roleRedirectPath("/artists/settings", "artist")).toBe("/artists");
    expect(roleRedirectPath("/artists/settings/users", "artist")).toBe("/artists");
  });

  it("ignores every other path", () => {
    for (const p of ["/v/1", "/i/1", "/embed/1", "/claim/t", "/api/videos", "/artistsx", "/dashboardx"]) {
      for (const role of ["user", "artist"]) expect(roleRedirectPath(p, role)).toBeNull();
    }
  });

  it("never loops: a redirect target is always final", () => {
    const pages = ["", "/videos", "/images", "/upload", "/preferences", "/settings", "/settings/users/1", "/x"];
    for (const role of [...VIEWER_ROLES, "artist", "artist_admin"]) {
      for (const p of pages.flatMap((r) => [`/dashboard${r}`, `/artists${r}`])) {
        const target = roleRedirectPath(p, role);
        if (target) expect(roleRedirectPath(target, role)).toBeNull();
      }
    }
  });
});
