// The cartoon bug, drawn with canvas: used by the portal icon and the game.
export function drawBug(g, w, a, b) {
  g.strokeStyle = '#37474f'; g.lineWidth = w * .035; g.lineCap = 'round';
  const s = w / 256;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w / 2 + side * 50 * s, (110 + i * 40) * s); g.lineTo(w / 2 + side * 104 * s, (92 + i * 52) * s); g.stroke(); }
  g.beginPath(); g.moveTo(w / 2 - 18 * s, 50 * s); g.lineTo(w / 2 - 40 * s, 12 * s); g.moveTo(w / 2 + 18 * s, 50 * s); g.lineTo(w / 2 + 40 * s, 12 * s); g.stroke();
  g.fillStyle = '#37474f'; g.beginPath(); g.arc(w / 2, 66 * s, 34 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = a; g.beginPath(); g.ellipse(w / 2, 150 * s, 70 * s, 84 * s, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = b; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(w / 2, 70 * s); g.lineTo(w / 2, 232 * s); g.stroke();
  g.fillStyle = b; for (const [x, y, r] of [[-34, 130, 12], [30, 120, 10], [-26, 186, 10], [34, 180, 12]]) { g.beginPath(); g.arc(w / 2 + x * s, y * s, r * s, 0, Math.PI * 2); g.fill(); }
  for (const side of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2 + side * 16 * s, 56 * s, 13 * s, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(w / 2 + side * 16 * s, 52 * s, 6 * s, 0, Math.PI * 2); g.fill(); }
}
