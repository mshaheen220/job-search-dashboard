const COLORS = ['#6b8aff', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const PIECES = 36;

/** Drops confetti from the top of the screen. */
export function launchConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const container = document.createElement('div');
    container.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9999';
    document.body.appendChild(container);

    for (let i = 0; i < PIECES; i++) {
        const piece = document.createElement('div');
        const width = 6 + Math.random() * 6;
        const rotation = Math.random() * 360;
        Object.assign(piece.style, {
            position: 'absolute',
            top: '-16px',
            left: `${Math.random() * 100}%`,
            width: `${width}px`,
            height: `${width * (1.4 + Math.random() * 0.6)}px`,
            background: COLORS[i % COLORS.length],
            borderRadius: '2px',
        });
        container.appendChild(piece);
        piece.animate([
            { transform: `translate(0, 0) rotate(${rotation}deg)`, opacity: 1 },
            { transform: `translate(${(Math.random() - 0.5) * 220}px, ${window.innerHeight * 0.98 + Math.random() * 200}px) rotate(${rotation + (Math.random() - 0.5) * 1440}deg)`, opacity: 0.4 },
        ], { duration: 2200, delay: Math.random() * 160, easing: 'ease-out', fill: 'both' });
    }
    setTimeout(() => container.remove(), 2600);
}
