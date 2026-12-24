# Opening cinematic, first version

- `little-mage-opening.mp4`: the film, 1 minute 49 seconds, with placeholder music.
- `storyboard.jpg`: all twelve shots on one sheet. `index.html` is the same storyboard with the film on top.
- `live/`: the cinematic as code and pictures. `film(ctx, seconds)` in `cinematic.js` paints any moment on a 1920 x 1080 canvas.
- `source/`: the scripts that paint the pictures and make the music.

Only the little mage comes from Keaton's drawing. Everything else is stand-in art.

To rebuild, from `source/`: `python build.py` (pictures), `python twin.py` (the twin's shirt), `python page.py` (page edge and sprite positions),
`python music.py music.wav` (sound), then `node shoot.js film frames 0 109` (video frames).

Fonts: Gaegu and Chelsea Market, both under the SIL Open Font License.
