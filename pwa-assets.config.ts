import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// On a phone's home screen the poker chip sits on a full square tile of Worn
// Hoodie's dark `border`, like the other apps with a picture icon. It fills 90%
// of the Apple icon, and 80% (the safe zone) of the maskable icon. The favicons
// and the desktop icons are the chip alone, on transparency.
const TILE = '#47484d'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: {
      sizes: [64, 192, 512],
      favicons: [
        [48, 'favicon-48x48.ico'],
        [64, 'favicon.ico'],
      ],
      padding: 0,
    },
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0.2,
      resizeOptions: { background: TILE },
    },
    apple: {
      ...minimal2023Preset.apple,
      padding: 0.1,
      resizeOptions: { background: TILE },
    },
  },
  images: ['public/pwa-icon.png'],
})
