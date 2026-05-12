"use client";

import { motion } from "framer-motion";

type Props = {
  /** 0..1 — fraction of the candle that has melted away. */
  progress: number;
  flickering?: boolean;
};

/**
 * SVG candle. The body shrinks from the top as `progress` increases.
 * A wax pool grows at the base. Flame fades out when fully melted.
 */
export default function Candle({ progress, flickering }: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const bodyTopY = 60 + p * 110; // candle top y; full height range = 110
  const bodyHeight = 170 - bodyTopY + 60; // remaining height
  const wickY = bodyTopY - 6;
  const flameOpacity = p >= 1 ? 0 : 1;
  const poolWidth = 50 + p * 70;

  return (
    <svg viewBox="0 0 200 260" width="180" height="220" aria-hidden="true">
      {/* glow */}
      {flameOpacity > 0 && (
        <radialGradient id="glow" cx="100" cy={wickY - 8} r="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffb454" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffb454" stopOpacity="0" />
        </radialGradient>
      )}
      {flameOpacity > 0 && <circle cx="100" cy={wickY - 8} r="60" fill="url(#glow)" />}

      {/* wax pool */}
      <ellipse cx="100" cy="232" rx={poolWidth / 2} ry="6" fill="#f3d8a8" opacity={0.9} />
      <ellipse cx="100" cy="234" rx={poolWidth / 2 + 6} ry="3" fill="#d9b884" opacity={0.5} />

      {/* candle body */}
      <defs>
        <linearGradient id="wax" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff5dc" />
          <stop offset="50%" stopColor="#ffe9b4" />
          <stop offset="100%" stopColor="#e6c584" />
        </linearGradient>
      </defs>
      <motion.rect
        x="70"
        y={bodyTopY}
        width="60"
        height={Math.max(0, bodyHeight)}
        rx="6"
        fill="url(#wax)"
        animate={{ y: bodyTopY, height: Math.max(0, bodyHeight) }}
        transition={{ type: "spring", stiffness: 90, damping: 20 }}
      />
      {/* dripping wax beads on the side near melt point */}
      {p > 0 && p < 1 && (
        <g opacity={0.85}>
          <ellipse cx="74" cy={bodyTopY + 10} rx="3" ry="6" fill="#ffe9b4" />
          <ellipse cx="126" cy={bodyTopY + 18} rx="2.5" ry="5" fill="#ffe9b4" />
        </g>
      )}

      {/* wick */}
      <rect x="98.5" y={wickY} width="3" height="10" fill="#3a2a18" />

      {/* flame */}
      <motion.g
        style={{ transformOrigin: `100px ${wickY - 12}px` }}
        animate={
          flickering
            ? { scale: [1, 1.05, 0.97, 1.03, 1], rotate: [0, 1.5, -1, 1, 0], opacity: [1, 0.95, 1, 0.97, 1] }
            : { scale: 1, rotate: 0, opacity: flameOpacity }
        }
        transition={flickering ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
      >
        <path
          d={`M100 ${wickY - 30} C 110 ${wickY - 18}, 112 ${wickY - 6}, 100 ${wickY - 2} C 88 ${wickY - 6}, 90 ${wickY - 18}, 100 ${wickY - 30} Z`}
          fill="#ffb454"
          opacity={flameOpacity}
        />
        <path
          d={`M100 ${wickY - 22} C 106 ${wickY - 14}, 107 ${wickY - 6}, 100 ${wickY - 4} C 93 ${wickY - 6}, 94 ${wickY - 14}, 100 ${wickY - 22} Z`}
          fill="#fff1c4"
          opacity={flameOpacity}
        />
      </motion.g>
    </svg>
  );
}
