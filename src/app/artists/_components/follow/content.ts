/** Copy for FollowArtist. The component reads this file and nothing else. */

export const followContent = {
  followButton: (artistName: string) => `Follow ${artistName}`,
  emailLabel: "Email",
  emailPlaceholder: "Email",
  submit: "Follow",
  note: (artistName: string) =>
    `Free Member account. No ID needed. We'll email you when ${artistName} posts new work.`,
  sent: (artistName: string) => `You're following ${artistName}. Check your email to confirm.`,
  error: "That didn't go through. Try again.",
  following: "Following",
} as const;

export function isBasicEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
