# The Little Mage

A storybook adventure for the web browser. You walk from above in a cut-paper world, and fight turn-based battles in watercolor with spells and dice.

This is level 1, a playtest of the game's mechanics: the road from the castle, through the village, to the swamp.

## Play it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open the address it prints. `npm run build` makes the finished game in `dist/`, and `npm test` checks the rules and the map.

## Change the game

Most changes only need the files in `src/data/`:

| File | What it sets |
| --- | --- |
| `spells.json` | Dice, recharge turns, prices and descriptions of spells |
| `items.json` | What the shop's items cost and do |
| `enemies.json` | Which spells each enemy knows |
| `rules.json` | Life, tokens, and the open questions in the playtest panel. `value` is the default |
| `level1.json` | Where everything stands on the map, and what people say |

After moving scenery in `level1.json`, run `python art/build.py map` to repaint the map (needs `pip install numpy pillow opencv-python-headless`). Walls follow the same file, so they always match the picture.

## Where things are

- `src/rules/`: battles, walls and saving, with no drawing in them
- `src/scenes/`: the title, walking and battle screens
- `src/view/`: puppets, poses, panels and sounds
- `art/`: the scripts that paint the pictures in `public/art/`
- `concept-art/`: Keaton's drawing, the style mockups and the animation tests

Only the little mage comes from Keaton's drawing. Every other picture and all the sounds are stand-ins.

Fonts: Gaegu and Chelsea Market, both under the SIL Open Font License.
