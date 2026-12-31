# Result: book of your year 1.0.0

31 December 2026. Finished in one run. Try it on the made-up year first, then on a copy of the vault.

## What works

- A book from what the life archive importer made: cover, the year in numbers, a chapter for each month, a page for each project, closing words.
- The year, the readers (only me, family and friends, anyone) and the language of the headings are asked at the start. Nothing is chosen beforehand.
- You choose photos, events, steps of projects and your own notes, and can change every text for the book. The vault stays as it is.
- **You approve every page.** What you see is what is printed. A page that changes afterwards has to be approved again, and there is no button for all pages at once.
- **Other people stay out unless they agreed.** Private messages and answers from an AI are never offered. Each photo needs an answer to "who else is in it, or took it?". In a book for others a full name from your conversations stops the page.
- "What stays out" is shown before the PDF is made and saved beside it.
- A PDF in A5, A4 or square, with or without 3 mm for cutting, with all fonts inside. The program looks at the finished file and says what is wrong with it.
- Vietnamese and English.
- A guide with pictures, `docs/GUIDE.md`, and a finished book of 32 pages, `examples/Sample book.pdf`.

## What free programs already do

The Obsidian plugin Awesome Yearbook makes statistics and a picture to share, but no book and no photos. AlbumForge and the programs of photo shops make photo books, but know nothing about notes. Services that print
chats cost money and need the private messages uploaded. This program fills that gap. See `docs/design.md`.

## Tests

| Test | Result |
|---|---|
| Own tests of the Python part | 32 of 32 pass on Python 3.10, 3.11, 3.12 and 3.13 |
| Own tests of the rules for names and photos | 8 of 8 pass |
| The whole way in a real browser, from the vault to the PDF, read back by another program | 98 of 98 checks pass on Chrome 143. The main part, 28 checks, also on Chrome 137 |
| The five minutes in the README, from the unpacked ZIP | Works |
| Vault test lab 1.0.0, two made-up vaults, 11 situations each | Nothing unexpected. 0 files of the vault changed. Two situations were not tried, because the program writes nothing into the vault (a file held open, you write while it runs) |
| Large vault of 5,527 files | 10 seconds from the start to the finished PDF, the choices made by a script |
| 400 photos, 160 pages | 35 seconds for the PDF, 41 MB |
| Stopped in the middle, 15 times | Nothing in the vault changed |
| All pages of the sample book | Looked at one by one |

The reports are in `test-report`.

## Not tested

- **Windows, Edge and Thonny.** Written for them, but run on Linux with Chrome only. The window for choosing a folder and the buttons that open the PDF or its folder were not tried on Windows.
- **A real export.** None exists yet. The example was made by the real importer from made-up exports. In a real year these things could go wrong:
  - many more photos and chats than in the example, so that choosing takes long,
  - photos without a date. They need a month by hand, or they can only be on the cover,
  - HEIC photos from an iPhone. A browser cannot show them. The program names them and leaves them out,
  - photos that are still in a ZIP. The importer has to copy them first,
  - names that are written in another way in a post than in the conversation. The program would not know them,
  - posts and questions full of links or code, which look bad on paper. They can be changed or left out.
- **The real vault or a copy of it.**
- **A print shop.** No book was printed. The file has RGB colours, and no CMYK, no PDF/X and no cutting marks. Ask the shop, and print one copy first.
- Edge or Chrome from before 2025 put letters into the PDF as drawings (seen with Chrome 131, not with 137 and 143). The program says so.

## What it cannot know

- Nicknames, and names of people who are not in your conversations.
- Who is in a photo. It only knows your answer.
- Whether a person really agreed. It only keeps your tick.

## Choices made

- Topics Health and Money are not in the figures of a book for others.
- The number of private messages is only in a book for yourself.
- A photo from a conversation has to be chosen by itself. "Tick all" leaves it out.
- Photos are printed whole. Only two kinds are cut at the edges to fill the page: the cover photo, and a photo on a page of its own if it has nearly the shape of the page.
- The choices are kept beside the program and not in the vault.
- The program runs until you press Stop. Closing the page does not end it.

## Open, for Hoàng to decide

- **Which year, and who will see it.** The program asks. A first book only for yourself is the easiest start.
- Whom to ask for agreement before a book for others is made.
- Which print shop, and what page size and cutting border they want.

## What the last review found and fixed

- A book with few or no photos could be printed without its fonts, because the browser did not wait for them: 9 of 16 tries. The fonts are now inside the page. 0 of 36 tries.
- A photo that was twice in a photo list was missing from the PDF. Now it is there, and no PDF is made if any picture is missing.
- An impossible date such as 31 February in a project note was taken as a day. Now that line is left out.
- The word "false" stood in the window of a photo.

No second person has reviewed the code.

## Next

- Nothing more is planned. First the five minutes in `README.md` on Windows, then the importer with a real export on a copy of the vault, then this program.
