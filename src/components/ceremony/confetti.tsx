const colors = ["var(--primary)", "#e96f7e", "#86cedd", "#52c795", "#8a6ae0"];

// Posições fixas (sem sorteio): o desenho é o mesmo a cada vez.
const pieces = Array.from({ length: 80 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  width: 8 + (i % 3) * 3,
  height: 16,
  background: colors[i % colors.length],
  animation: `ceremony-fall ${2.2 + (i % 7) * 0.35}s linear ${(i % 11) * 0.12}s both`,
}));

export function Confetti() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map((style, i) => (
        <span key={i} className="absolute top-0 -translate-y-10" style={style} />
      ))}
    </div>
  );
}
