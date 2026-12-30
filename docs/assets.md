# Free assets

Everything here is free to use. Add a row before adding any new font, icon or image.

| Asset | Where | Source | Licence |
| --- | --- | --- | --- |
| Logo and browser tab icon | `frontend/public/favicon.svg` | Drawn for PrepBot with Claude | Our own, no attribution needed |
| Tips and Privacy pictures | `frontend/src/components/Pictures.jsx` | Drawn for PrepBot with Claude | Our own, no attribution needed |
| Home page 3D door scene | `frontend/src/home/doorScene.js` | Written for PrepBot with Claude, drawn with [Three.js](https://threejs.org) (MIT) | Our own, no attribution needed |
| Interviewer orb | `frontend/src/components/InterviewerTile.jsx` | Drawn for PrepBot with Claude | Our own, no attribution needed |
| Font: Plus Jakarta Sans | npm package `@fontsource-variable/plus-jakarta-sans` | [Google Fonts](https://fonts.google.com/specimen/Plus+Jakarta+Sans) | SIL Open Font License 1.1 |
| Font: Bricolage Grotesque (home page) | npm package `@fontsource-variable/bricolage-grotesque` | [Google Fonts](https://fonts.google.com/specimen/Bricolage+Grotesque) | SIL Open Font License 1.1 |
| Icons | `frontend/src/components/icons.js` | [Lucide](https://lucide.dev) | ISC |

The font files ship with our app, so visitors' browsers do not contact Google to load them.

Colours are in `frontend/tailwind.config.js`: `room` (background), `panel` (cards), `cream` and `mist` (text), `glow` (buttons
and highlights) with `bark` (text on it), `mint` for good and `alert` for problems. Shared styles are in `frontend/src/components/styles.js`.
The test pages and the gaze recording page still use the old `indigo` and `slate`.

Need another picture? [unDraw](https://undraw.co) is free. Skip anything marked Pro or Premium.
