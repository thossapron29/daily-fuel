import type { Exercise } from '../../lib/training/catalog';

// Side-view coordinates in a 100 × 96 viewBox. Static start (light) and
// finish (cobalt) positions share the same exercise-specific support points.
type Pose = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
type Diagram = [Pose, Pose, string?];
const chair = 'M25 27V65H58M41 65V86M25 86H57';
const chest: Diagram = [
  [32, 34, 17, 48, 36, 40, 34, 58, 59, 59, 63, 84],
  [32, 34, 51, 35, 70, 36, 34, 58, 59, 59, 63, 84],
  chair,
];
const overhead: Diagram = [
  [32, 42, 51, 51, 52, 32, 34, 65, 60, 65, 63, 85],
  [32, 42, 38, 24, 39, 6, 34, 65, 60, 65, 63, 85],
  'M24 36V71H57M40 71V86',
];
const row: Diagram = [
  [33, 35, 52, 40, 70, 45, 34, 58, 60, 55, 82, 71],
  [33, 35, 19, 47, 39, 47, 34, 58, 60, 55, 82, 71],
  'M22 64H58M39 64V86M73 76L93 65',
];
const pulldown: Diagram = [overhead[1], overhead[0], overhead[2]];
const curl: Diagram = [
  [40, 30, 43, 48, 49, 66, 40, 55, 44, 70, 41, 85],
  [40, 30, 43, 48, 54, 33, 40, 55, 44, 70, 41, 85],
];
const press: Diagram = [
  [24, 51, 38, 60, 22, 63, 40, 72, 35, 47, 59, 41],
  [24, 51, 38, 60, 22, 63, 40, 72, 58, 54, 77, 35],
  'M10 49L33 79H64M68 21L92 48',
];
const squat: Pose = [49, 27, 57, 44, 62, 59, 48, 51, 51, 69, 49, 86];
const diagrams: Record<string, Diagram> = {
  chest,
  'cable-chest': [
    [43, 31, 30, 44, 48, 38, 40, 54, 52, 70, 61, 86],
    [43, 31, 62, 32, 81, 33, 40, 54, 52, 70, 61, 86],
  ],
  'db-chest': [
    [32, 58, 41, 74, 45, 55, 58, 58, 78, 60, 80, 84],
    [32, 58, 33, 40, 34, 22, 58, 58, 78, 60, 80, 84],
    'M8 65H70M19 65V86M63 65V86',
  ],
  'push-up': [
    [70, 68, 53, 76, 69, 86, 42, 75, 25, 80, 8, 86],
    [70, 49, 70, 67, 69, 86, 42, 65, 25, 76, 8, 86],
  ],
  shoulder: overhead,
  'db-shoulder': overhead,
  row,
  'cable-row': row,
  'db-row': [
    [56, 34, 57, 53, 58, 72, 31, 49, 38, 66, 32, 86],
    [56, 34, 36, 36, 43, 52, 31, 49, 38, 66, 32, 86],
  ],
  'wide-lat': pulldown,
  'v-row': row,
  'rope-hammer': curl,
  'face-pull': [
    [33, 35, 52, 35, 70, 35, 34, 58, 60, 55, 82, 71],
    [33, 35, 20, 34, 41, 25, 34, 58, 60, 55, 82, 71],
  ],
  'leg-extension': [
    [32, 34, 44, 49, 33, 59, 34, 58, 59, 59, 55, 84],
    [32, 34, 44, 49, 33, 59, 34, 58, 59, 59, 84, 59],
    chair,
  ],
  pulldown,
  'cable-lat': pulldown,
  curl,
  'cable-curl': curl,
  pushdown: [curl[1], curl[0]],
  press,
  'plate-press': press,
  squat: [squat, [47, 43, 65, 44, 82, 45, 30, 63, 55, 63, 49, 86]],
  lunge: [squat, [46, 39, 55, 53, 48, 61, 44, 62, 69, 62, 69, 86], 'M44 62L30 81L8 84'],
  rdl: [squat, [64, 41, 64, 59, 64, 77, 39, 50, 50, 67, 49, 86]],
  bridge: [
    [24, 80, 40, 82, 55, 84, 52, 80, 69, 60, 82, 85],
    [24, 80, 40, 82, 55, 84, 48, 65, 69, 54, 82, 85],
  ],
  'negative-pullup': [
    [46, 20, 69, 31, 57, 10, 43, 42, 48, 61, 30, 63],
    [53, 43, 55, 27, 57, 10, 50, 65, 56, 83, 38, 85],
    'M24 9H78',
  ],
  'leg-curl': [
    [32, 34, 44, 49, 33, 59, 34, 58, 59, 59, 84, 59],
    [32, 34, 44, 49, 33, 59, 34, 58, 59, 59, 55, 84],
    chair,
  ],
};
function PoseFigure({ pose, ghost }: { pose: Pose; ghost?: boolean }) {
  const [sx, sy, ex, ey, hx, hy, cx, cy, kx, ky, fx, fy] = pose;
  const length = Math.hypot(sx - cx, sy - cy);
  return (
    <g
      stroke={ghost ? 'var(--blue-line)' : 'var(--primary)'}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx={sx + (10 * (sx - cx)) / length}
        cy={sy + (10 * (sy - cy)) / length}
        r={5.5}
        fill={ghost ? 'var(--blue-line)' : 'var(--primary)'}
      />
      <path strokeWidth={6} d={`M${sx} ${sy} L${cx} ${cy} ${kx} ${ky} ${fx} ${fy} h5`} />
      <path strokeWidth={4.5} d={`M${sx} ${sy} L${ex} ${ey} ${hx} ${hy}`} />
    </g>
  );
}
export function Movement({ item }: { item: Exercise }) {
  const diagram = diagrams[item.id];
  // From overhead the arm positions remain distinct for both fly variations.
  if (item.id === 'pec-deck' || item.id === 'reverse-fly') {
    const closing = item.id === 'pec-deck';
    return (
      <svg
        className="train-movement"
        role="img"
        viewBox="0 0 100 96"
        aria-label={item.name + ' · มุมบน จากสีอ่อนไปสีเข้ม'}
      >
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {closing && <path stroke="var(--butter-ink)" strokeWidth="5" d="M32 74H68" />}
          <path stroke="var(--primary)" strokeWidth="10" d="M32 57H68" />
          <path
            d="M32 57L18 49L8 31M68 57L82 49L92 31"
            strokeWidth="5"
            stroke={closing ? 'var(--blue-line)' : 'var(--primary)'}
          />
          <path
            d="M32 57L34 35L46 18M68 57L66 35L54 18"
            strokeWidth="5"
            stroke={closing ? 'var(--primary)' : 'var(--blue-line)'}
          />
        </g>
        <circle cx="50" cy="56" r="11" fill="var(--primary)" stroke="var(--blue-soft)" strokeWidth="3" />
      </svg>
    );
  }
  if (!diagram) return null;
  return (
    <svg
      className="train-movement"
      role="img"
      aria-label={item.name + ' · ภาพแนวการเคลื่อนไหวจากสีอ่อนไปสีเข้ม'}
      viewBox="0 0 100 96"
    >
      <path d="M8 89H92" stroke="var(--blue-line)" strokeWidth="2" />
      {diagram[2] && (
        <path
          d={diagram[2]}
          stroke="var(--butter-ink)"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
      <PoseFigure pose={diagram[0]} ghost />
      <PoseFigure pose={diagram[1]} />
    </svg>
  );
}
