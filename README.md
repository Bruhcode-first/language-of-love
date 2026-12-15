# Language of Love 🌹

“I love you”, written **22,186 times in 117 languages**, growing into a single 3D rose.

Built with React + Three.js. Every sentence is its own quad on the GPU, flying from a swarm into a bud, then blooming.

## The sequence (~24 s)

| time | stage | what happens |
| --- | --- | --- |
| 0–4 s | **bud** | words swarm in and form a bud on a stem |
| 3–5 s | **stem** | sepals close around the bud |
| 5–10 s | **bloom** | the rose opens; the camera flies over it |
| 10–14 s | | close-up: read single sentences on the word-sphere at its heart |
| 14–21 s | | pull back, the leaves grow |
| 21.5 s | **quote** | *Love has no language, yet every language knows how to express it.* |

## Extras

- **After it plays:** drag to spin the rose, tap any word to see its language.
- **Search:** type a language (“japanese”) or a phrase (“te amo”); the camera glides to one of its words and highlights it.
- **Replay** and **sound on/off** buttons in the bottom corner. The ambient music is generated live in the browser.
- **Dedication:** add `?for=Name` to the link to put “— for Name” under the quote.
- **Jump to a moment:** `?at=12` starts at second 12 (add `&freeze` to hold it there).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # checks the flower geometry
npm run build    # static site in dist/
```

## Files

- `src/data/languageData.json`: the 117 languages
- `src/three/petalCoordinates.js`: where each sentence sits in the swarm, bud and bloom
- `src/three/wordShaders.js`: GPU animation for all 22,186 sentences
- `src/three/RoseScene.js`: renderer, camera, glow, tap-to-read
- `src/timeline.js`: the story's timing and camera path

## Publish

```bash
npm run deploy   # builds and pushes dist/ to the gh-pages branch
```

The site is served by GitHub Pages from the `gh-pages` branch.
