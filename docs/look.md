# The look

A family whiteboard on the fridge: marker ink on a pale board. In dark mode, the same fridge at night: cream on a deep blueberry board, as playful as by day. Paths are inside `frontend/`.

## Colors, paper and fonts

- **Colors** have names in `src/index.css` (`bg-board`, `bg-paper`, `text-ink`, `bg-marker` with `text-on-marker`), each with a day and a night value. Never a fixed color like `bg-white`. A new pair needs 4.5:1 for text and 3:1 for borders and icons, by day and by night.
- **The 8 colors of the people** (`bg-person-blue` and so on) are only for people. They differ in lightness too, for color-blind people. None is close to `danger`, or to `muted`, the grey of someone who left. The podium has these colors too: gold for the first place looked like the person with yellow.
- **Sticky-note yellow** marks one thing per page.
- **The paper** of every page is a fine grain made in code (`--grain`): it is small and repeats without a seam. The points stand on a torn note with two pins, light in both modes. Tried and dropped: wrinkled paper (it showed seams), and a warm glow at night (muddy).
- **Fonts.** Shantell Sans, like a note on the fridge, for headings and the names of chores and people. Atkinson Hyperlegible, easy for kids to read, for the rest. Both come from npm, not from Google. Shantell Sans stays the variable font: fixed weights are a smaller download, but one more package.
- **Light or dark** follows the system until someone uses the button in the header. `index.html` sets it before the page draws. `<meta name="darkreader-lock">` keeps the Dark Reader extension away.
- **High contrast** (Windows) takes every background away: the open tab and a picked choice then take the system's color.

## Buttons and icons

- **A box with a word** is only for the main action of a form, a question or an empty page, and where a new person would be lost without the word. "Log" in 20 boxes made a page loud. The rest is calmer:
  - **An action that an icon says:** a round button with the icon (`.button-icon`), 44 px, with its name for a screen reader and as a tooltip. With no circle when it matters less (`.button-icon-quiet`).
  - **A place to go to:** its name and an arrow (`PageLink`), or a whole row with an arrow at its end.
  - **One pick of many:** a row of choices that swipes sideways (`ChoiceRow`). It fades out where there is more, and a mouse gets an arrow there. A few choices that are the heading of numbers open the phone's own list (`WordSelect`).
  - **More of the page:** words and the arrow down (`.button-text`).
  - **A list of things to do:** rows with an icon at the end (`.button-row`), the dangerous one in red.
- **Open and filled** mean the same on every switch: open is "to do", filled is "on" (also the picked choice in a row) or "just logged".
- **Icons** (`src/components/icons.jsx`) are one set: a line of 2 px, one icon per meaning. The weight of the icon stands in the middle of its button: measure it after a change.
- **Cards** (`.card`) are for pages of small facts, like People. A page with one long list stays open.
- **The header is 80 px high on every page**, so the logo and the button never move. The tabs have a word under each icon.
- **The headings of Stats and People start level.** Points has the podium beside it, so it starts lower. Chores starts right under the header: 3 usual chores must show on a phone of 390 x 844, also with the bars of its browser (about 660 px left).

## Pictures

Small watercolors with a pencil line: a ginger cat on Chores, a shelf with a trophy on Points, a fridge with a star chart on People, one for each chore category, and the clipboard house as the logo. Drawings in code came first and missed that softness. Only the podium, the prizes and the paw prints are code (`src/art/`).

- **The files** are WebP with a clear background in `src/assets/`, in folders by what they are. `src/art/PageArt.jsx` keeps the room of a picture, and shows a soft block while it loads or if it fails.
- **A category** gets the picture that an admin picked, else the first one with a word in its name ("Dog walks" gets the dog), else none: a filler was a no. The picture stands right after the name, level with it, so the names line up and nothing moves in edit mode. A pet category gets paw prints too.
- **At night** the pictures get a little less light and a soft shadow. Only the Chores cat and the cottage in the settings have a picture of their own for the night.

To add or change one:

1. Paint it on flat green (`#00ff00`): whole, with a dark brown line of one width, the light from the upper left and one flat shadow. Put the PNG in `art-source/` (not in git). Several in a row with clear green gaps can share one sheet.
2. Add it to `scripts/cut-art.js`, whose head explains the options, and run `node scripts/cut-art.js`. It writes the WebP at 3 times the shown size, and `sizes.json`. A picture next to text needs `centered: true`, so it stands by its weight: the cup, not the steam over it.
3. For a category, add its name in `src/categories/categoryLibrary.js` and in `backend/data/categoryPictures.js`. A test compares the two.
4. After a change of the logo (`src/assets/logo/large.webp`), run `node scripts/make-icons.js` for the app icons.
5. After any change of the look, run `npm run readme:pictures` and check that the README still fits.
