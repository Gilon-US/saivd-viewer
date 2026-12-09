const PASSWORD_POLICY_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export function getPasswordPolicyError(password: string): string | null {
  if (!password) return "Password is required";
  if (!PASSWORD_POLICY_RE.test(password)) {
    return "Password must meet all requirements below";
  }
  return null;
}
