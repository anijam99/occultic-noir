/** Longest a spoken line may hold a cinematic's clock: its likely length plus slack, never more than 15 s, so a stalled
 * voice request can never leave a cutscene (or the black wake-up veil) stuck on screen. */
export const lineHoldMs = (text: string) => Math.min(15_000, 3000 + text.length * 85);
