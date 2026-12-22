# Rhythm Play-Along Creator

Build rhythm play-along videos for the music classroom.

## Publish it
The finished website is `docs/index.html`. No build step is needed to publish it.

- **Netlify or Cloudflare Pages:** connect this repository, leave the build command empty, and set the publish / output directory to `docs`.

## Change it
Edit the files in `src/`, then rebuild (needs Node.js):

    npm install
    npm run build

Commit both your changes and the new `docs/index.html`. Do not edit `docs/index.html` by hand.

| File | What it holds |
|---|---|
| `src/page.html` | Layout, wording and styles |
| `src/app.js` | Buttons and screen behaviour |
| `src/core.js` | Rhythm symbols and timing |
| `src/render.js` | How the video is drawn |
| `src/audio.js` | Playback, taps and demo beat |
| `src/export.js` | Video file export |
| `src/themes.js` | Color choices and presets |
| `src/art.js` | Corner clipart |
| `src/fonts.js` | Title font menu and uploaded fonts |
| `src/icons.js` | Picture (iconic) notation |
| `src/projects.js` | Saved play-alongs and backup files |

## Third-party pieces
- Built-in fonts: SIL Open Font License 1.1, notices in `docs/font-licenses.txt`
- TAN Pearl, Brittany Signature, Riley, Alaya and Gloomy Sunday are not included; users add their own licensed files in the app
- Mediabunny and @mediabunny/aac-encoder: see the license files in `node_modules` after `npm install`
