/** Two dice on a CardTile, which stand for dice games in lists. */
export default function Dice() {
  return (
    <svg width="34" height="46" viewBox="0 0 34 46" fill="none">
      <g transform="rotate(-10 13 14)">
        <rect x="3" y="4" width="20" height="20" rx="4.5" className="fill-card-red" />
        <circle cx="13" cy="14" r="2.6" className="fill-card-face" />
      </g>
      <g transform="rotate(8 21 32)">
        <rect x="11" y="22" width="20" height="20" rx="4.5" className="fill-card-black stroke-card-face" strokeWidth="1.5" />
        {[[16.5, 27.5], [25.5, 27.5], [21, 32], [16.5, 36.5], [25.5, 36.5]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" className="fill-card-face" />
        ))}
      </g>
    </svg>
  )
}
