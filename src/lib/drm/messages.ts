/** Visitor text for each public refusal. */
export const VISITOR_MESSAGES: Record<string, string> = {
  not_found: "This link is not available.",
  revoked: "This link has been revoked.",
  not_started: "This link is not open yet.",
  expired: "This link has ended.",
  country_unknown: "This link cannot be opened because the country could not be determined.",
  country_not_allowed: "This link is not available in your country.",
  no_views_left: "This link has no views left.",
  license_required: "This work is available only through a license link.",
};

export function visitorMessage(code: string): string {
  return VISITOR_MESSAGES[code] ?? VISITOR_MESSAGES.not_found;
}
