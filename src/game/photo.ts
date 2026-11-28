/** The partners' photograph (the 'photo' clue): a sepia print drawn on a canvas, so it needs no image file.
 * Shown on the bedroom wall (Scene) and on the evidence card (EvidenceImage). */
export function drawPartnersPhoto(): HTMLCanvasElement {
 const c = document.createElement('canvas'); c.width = 360; c.height = 400; const g = c.getContext('2d')!;
 const grad = g.createLinearGradient(0, 0, 0, 400); grad.addColorStop(0, '#cdb48a'); grad.addColorStop(1, '#8d6e45'); g.fillStyle = grad; g.fillRect(0, 0, 360, 400);
 g.fillStyle = '#6f5535'; g.fillRect(0, 300, 360, 100); g.fillStyle = '#5c452a'; for (let i = 0; i < 3; i++) g.fillRect(0, 300 + i * 30, 360, 6); // precinct steps
 g.fillStyle = '#a3865c'; g.fillRect(250, 40, 80, 120); g.strokeStyle = '#4a3720'; g.lineWidth = 4; g.strokeRect(250, 40, 80, 120); // mirror behind them
 g.strokeStyle = 'rgba(255,240,190,.95)'; g.lineWidth = 4; g.beginPath(); g.ellipse(290, 70, 22, 7, 0, 0, Math.PI * 2); g.stroke(); // the halo, only in the mirror
 const figure = (x: number, w: number, h: number, hat: boolean) => { g.fillStyle = '#3a2a18'; g.beginPath(); g.arc(x, 300 - h, 22, 0, Math.PI * 2); g.fill(); g.fillRect(x - w / 2, 300 - h + 18, w, h - 18); if (hat) { g.fillRect(x - 30, 300 - h - 22, 60, 8); g.fillRect(x - 18, 300 - h - 42, 36, 22); } };
 figure(115, 80, 200, true); figure(225, 66, 178, false);
 g.strokeStyle = '#e8e0cc'; g.lineWidth = 6; g.beginPath(); g.moveTo(262, 140); g.lineTo(300, 92); g.stroke(); // the raised silver knife
 g.fillStyle = '#f4efe2'; g.beginPath(); g.ellipse(258, 146, 9, 4, -0.9, 0, Math.PI * 2); g.fill(); // feather on the hilt
 g.fillStyle = 'rgba(40,25,10,.85)'; g.font = 'italic 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Partners, always. — S.', 180, 385);
 const v = g.createRadialGradient(180, 200, 120, 180, 200, 270); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,25,10,.55)'); g.fillStyle = v; g.fillRect(0, 0, 360, 400);
 for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(30,20,10,${Math.random() * .12})`; g.fillRect(Math.random() * 360, Math.random() * 400, 1.5, 1.5); }
 return c;
}
let url = '';
/** PNG data URL of the print, drawn once (browser only). */
export function partnersPhotoUrl(): string { if (!url && typeof document !== 'undefined') url = drawPartnersPhoto().toDataURL('image/png'); return url; }
