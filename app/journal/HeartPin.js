import { PIN_COLORS } from "./useStickyNotes";

// Heart-shaped pin. `size` is any CSS length (default 30px, the desktop size).
export default function HeartPin({ index, size = "30px", top = "-11px" }) {
    const colors = PIN_COLORS[index % PIN_COLORS.length];
    return (
        <span
            aria-hidden="true"
            style={{
                position: "absolute",
                top,
                left: "50%",
                width: size,
                height: size,
                transform: `translateX(-50%) rotate(${[-18, 12, -9, 17, 7, -14, 20, -5][index % 8]}deg)`,
                filter: "drop-shadow(1px 3px 2px rgba(65, 37, 26, 0.42))",
                zIndex: 1,
            }}
        >
            <svg
                viewBox="0 0 36 36"
                width="100%"
                height="100%"
                style={{
                    position: "relative",
                    display: "block",
                    overflow: "visible",
                }}
            >
                <defs>
                    <linearGradient id={`heart-pin-gradient-${index}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={colors[0]} />
                        <stop offset="48%" stopColor={colors[1]} />
                        <stop offset="100%" stopColor={colors[2]} />
                    </linearGradient>
                </defs>
                <path
                    d="M18 32 4.4 18.8C-4 10.5 8.2-1.5 17 7.3L18 8.4l1-1.1c8.8-8.8 21 3.2 12.6 11.5L18 32Z"
                    fill={`url(#heart-pin-gradient-${index})`}
                    stroke="rgba(255,255,255,0.68)"
                    strokeWidth="1.2"
                />
                <path
                    d="M7.5 12.5c1.2-3.4 4.7-4.6 7.1-2.8"
                    fill="none"
                    stroke="rgba(255,255,255,0.9)"
                    strokeLinecap="round"
                    strokeWidth="2.2"
                />
                <ellipse
                    cx="10.3"
                    cy="15.2"
                    rx="2.1"
                    ry="1.1"
                    fill="rgba(255,255,255,0.72)"
                    transform="rotate(-42 10.3 15.2)"
                />
            </svg>
        </span>
    );
}
