import type { CardGame } from '../games/types'
import BagelSuit from './BagelSuit'
import Dartboard from './Dartboard'
import Dice from './Dice'
import { useTheme } from './themeContext'

const RED_SUITS = new Set(['♥', '♦'])

const TILE = 'w-10 h-[54px] shrink-0 rounded-md bg-card-face border border-card-edge flex'

/** A mini playing card (e.g. K♠), or the dartboard or dice, that stands for a game in lists. */
export default function CardTile({ face }: { face: CardGame['cardFace'] }) {
  const { suitArt } = useTheme()
  if (face === 'dartboard' || face === 'dice') {
    return (
      <div aria-hidden="true" className={`${TILE} items-center justify-center`}>
        {face === 'dice' ? <Dice /> : <Dartboard />}
      </div>
    )
  }
  const color = RED_SUITS.has(face.suit) ? 'text-card-red' : 'text-card-black'
  return (
    <div
      aria-hidden="true"
      className={`${TILE} flex-col justify-between px-[5px] py-[3px] font-extrabold ${color}`}
    >
      <span className="text-xs leading-none">{face.rank}</span>
      {suitArt === 'bagel' ? (
        <BagelSuit suit={face.suit} size={30} className="self-center" />
      ) : (
        <span className="text-lg leading-none self-center">{face.suit}</span>
      )}
      <span className="text-xs leading-none self-end rotate-180">{face.rank}</span>
    </div>
  )
}
