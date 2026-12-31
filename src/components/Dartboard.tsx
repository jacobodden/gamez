/** The dartboard on a CardTile, which stands for darts in lists. */
export default function Dartboard() {
  // Alternating segments: a dashed ring whose dashes are 1/20 of the turn.
  const segments = (r: number) => `${(Math.PI * 2 * r) / 20}`
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
      <circle cx="17" cy="17" r="16" className="fill-card-black" />
      <circle cx="17" cy="17" r="8" className="stroke-card-face" strokeWidth="9" strokeDasharray={segments(8)} />
      <circle cx="17" cy="17" r="13" className="stroke-card-red" strokeWidth="2" strokeDasharray={segments(13)} />
      <circle cx="17" cy="17" r="8" className="stroke-card-red" strokeWidth="2" strokeDasharray={segments(8)} />
      <circle cx="17" cy="17" r="3" className="fill-card-red stroke-card-face" strokeWidth="1" />
    </svg>
  )
}
