/** The ways one Indian mobile number may have been typed at sign-up: bare, +91… or 91…. */
export function phoneForms(input: string): string[] {
  const digits = input.replace(/\D/g, '');
  if (digits.length < 10 || /[^\d\s+()-]/.test(input)) return [];
  const local = digits.slice(-10);
  return [...new Set([local, `+91${local}`, `91${local}`, `0${local}`, input.trim()])];
}
