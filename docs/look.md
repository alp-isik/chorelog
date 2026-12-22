# The look

A family whiteboard on the fridge: marker ink on a pale board. In dark mode, the same fridge at night with a night-light: cream on a deep blueberry board, as playful as the light one. Paths are inside `frontend/`.

- **Light and dark.** The system setting picks the mode until someone uses the sun/moon toggle in the header. `index.html` sets `data-theme` on `<html>` before the page draws, and `src/browser/theme.js` switches it. `<meta name="darkreader-lock">` makes Dark Reader leave the app alone.
- **Fonts.** Shantell Sans for headings and for the names of chores, people and the household. Atkinson Hyperlegible for the rest: small details, times, points and forms (easy for kids to read, and 0/O and 1/l look different). Both come from npm (`@fontsource`), not from Google.
- **Sticky-note yellow** for one thing per page.
- **The board** is paper with a fine grain, made in code (`--grain` in `src/index.css`), the same on every page.

## Colors

- Use the color names from `src/index.css` (`bg-board`, `bg-paper`, `text-ink`, `text-muted`, `bg-marker` with `text-on-marker`, `bg-sticky` with `text-on-sticky`), never fixed colors like `bg-white`. Each name has a light and a dark value.
- A new color pair needs WCAG AA contrast in both modes: 4.5:1 for text, 3:1 for borders and icons.
- High contrast (Windows) takes every background color away. The open tab and a picked choice take the system's own color (`forced-colors` in `src/index.css`).
- The colors of the people (`bg-person-blue` and 7 more) are only for people. They differ in lightness too, so they stay apart next to each other in a bar and for color-blind people, and none is close to `danger` or to `muted`, the grey of someone who left.

## Buttons and icons

- **A box with a word** (`.button-primary`, `.button-outline`) is only for the main action of a form, a question or an empty page, for "Cancel" beside it, and where a new person would be lost without the word (the first page, inviting while you are alone). Everything else is calmer:
  - **An action that an icon says:** a round button with only the icon (`.button-icon`), 44 px everywhere, with its name for a screen reader and as the tooltip. The main one of a page can be blue, a less important one beside it has no circle (`.button-icon-quiet`).
  - **A place to go to:** its name and the arrow to the right, with no box (`PageLink`). A row of a list that opens something has the same arrow at its end, and the whole row is the button.
  - **More of the page:** the words and the arrow down (`.button-text`). **A new thing in a list:** a plus and the words.
  - **A list of things to do**, in the settings and in the sheet of a person: rows with an icon at the end (`.button-row`), the dangerous one in red.
- **The check logs a chore** (`LogButton`). Open is "to do", filled is "just logged": the same as outline and filled for every switch.
- **Icons** (`src/components/icons.jsx`): one set, a grid of 24, a round line of 2 px on the screen at every size, one icon per meaning. The weight of each icon stands in the middle of its button: measure it after a change.

## Pictures

Small painted pictures, watercolor with a pencil line, give each page some warmth: the ginger cat that stretches by day and sleeps at night on Chores, a shelf with a trophy on Points, a white fridge on People with a star chart, a child's house drawing and magnets, a cottage in the settings with its lights on at night, a small picture for each chore category from a library of about 50 (the ready-made lists, an armchair for Home, a basket of cleaning things for Other, and many more for the categories a household makes), a calendar with ticked days for "Your usual", and on the other pages a picture that fits what the page is for, never the same twice. The logo, a clipboard house painted the same way, sits by the name in the header.

- Each is a WebP in `src/assets/` with a clear background, in folders by what they are: `categories/` (named after the category), `cats/`, `logo/` and `pages/` (one per page). `src/art/PageArt.jsx` shows it: it keeps the picture's room, shows a soft block while it loads or if it fails, and hides it from screen readers.
- **Which picture a category gets** (`src/categories/CategoryArt.jsx`): the one an admin picked goes first (`entryFor` in `categoryLibrary.js`). With no pick, the first picture with a word in the name wins ("Dog walks" the dog, "Garden shed" the wheelbarrow). No word, no picture (an empty box). Two categories may share a picture when both match it. A pet category (cat, dog or pet in the name) gets paw prints too.
- **A new picture:** paint it on flat green (#00ff00), put the PNG in `art-source/` (not in git), add it to `scripts/cut-art.js` and run `node scripts/cut-art.js`. It cuts the green out and writes the WebP at 3 times the shown size, sharp on the best phones, and `sizes.json` with the size on the page. Each picture is whole, with a dark brown line of one width and one flat shadow under it, and the light comes from the upper left.
- **A new picture for a category** also needs its name in `src/categories/categoryLibrary.js` and in `backend/data/categoryPictures.js`. A test compares both lists.
- **At night**, the pictures get a little less light and a soft shadow (`src/art/page-art.css`), so they sit on the dark board. Only the Chores cat and the cottage have their own night picture.
- **In the header**, a picture is 88 px high on the page. The logo is cut out of its light card too (`onCard`), or the card shows as a light box at night and in the app icons.
- **A sheet of several pictures** in a row, with clear green gaps, is cut into one WebP each (`source`, `parts` and `part` in `cut-art.js`). They keep the sheet's top and bottom, so they keep their sizes next to each other.
- **A picture next to text** gets `centered: true`: the same size, with its weight in the middle of the file, so it stands level with the text. By its box alone, the steam over the cup pushed the cup down. A centered picture painted alone is a sheet of one (`parts: 1`).
- **The app icons** are the logo, `src/assets/logo/large.webp`: run `node scripts/make-icons.js` after a change to it. In a browser tab it is the house alone, on a Home Screen it stands on a tile in the color of the board.
- **Drawn in code** (`src/art/`, the colors in `drawings.css`, a day and a night value each): the podium, the rosettes and the paw prints. The podium stands on the right of the "Points" heading with its steps on the heading's baseline, with a step for each person on the first 3 places (`podiumPeople.js`) in their color. The height is the place, and a tie shares it, so there can be more than 3 steps: then all are narrower.
- After a change to the look, run `npm run readme:pictures`, look at the 3 pictures in `docs/`, and check that the README still fits them.
