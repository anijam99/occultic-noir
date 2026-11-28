/** File name for a pre-generated line: first 24 hex chars of SHA-256("voice|text"). Shared by the generator and the game. */
export const voiceHashInput = (text: string, voiceId: string) => `${voiceId}|${text}`;
type NodeHash = (alg: 'sha256') => { update: (s: string) => { digest: (enc: 'hex') => string } };
export function voiceFileHash(text: string, voiceId: string, createHash: NodeHash): string {
  return createHash('sha256').update(voiceHashInput(text, voiceId)).digest('hex').slice(0, 24);
}
export async function voiceFileHashAsync(text: string, voiceId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(voiceHashInput(text, voiceId)));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
