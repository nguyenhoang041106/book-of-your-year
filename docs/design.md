# Design

## What there is already

Looked up on 31 December 2026:

| Program | What it does | What is missing here |
|---|---|---|
| Awesome Yearbook, a plugin for Obsidian, free | Counts words and notes of a year and makes a picture to share | No photos, no events, no book |
| AlbumForge, free | Makes a photo album from the dates in photos | Knows nothing but photos |
| BookWright from Blurb, the programs of photo shops | Good for photo books that you put together by hand | Everything has to be placed by hand, and most are tied to one shop |
| zapptales, My Social Book | Print chats and posts as a book | Paid, and the private messages have to be uploaded |

So this program does what is missing between them: a book out of the archive in the vault, on your own computer, with the question who agreed.
For a pure photo book with free placing of pictures, a program of a photo shop is the better choice.

## The files

| File | Job |
|---|---|
| `book/notes.py` | reads Markdown as a reader sees it |
| `book/archive.py` | reads what the importer made: chats, posts, photos, counts of messages |
| `book/projects.py` | reads project notes |
| `book/pictures.py` | kind and size of a picture file |
| `book/shelf.py` | keeps the choices for each book |
| `book/desk.py`, `book/server.py` | what the page may ask for, and the small server |
| `book/pdf.py` | lets the browser make the PDF, and reads the PDF back |
| `book/web/rules.js` | **what may go into a book, for whom. No other file decides that** |
| `book/web/pages.js` | puts the pages together |
| `book/web/app.js` | the screens |
| `lab/whole.mjs` | goes through the whole program in a browser, as a person would |
| `lab/make_year.py` | made the example with the real importer, `lab/scenes.py` drew its photos |

## Rules it keeps

- The vault is only read. The program refuses to work if its own folder lies inside the vault.
- The year, the readers and the language have no default.
- The notes with private messages are not even opened. How many there were comes from the month notes of the importer, which only hold counts.
- A photo without an answer is in no page. There is no answer that is set by itself.
- An approval belongs to the exact content of one page for one group of readers. If a word, a photo or the page size changes, it is gone. Another page number does not change it.
- There is no button that approves all pages.
- A book for other readers can begin with the choices of the first one. Agreements and approvals do not come along, because they were given for other readers.
- Full names are found in capitals and without Vietnamese marks too. A first name or a name in small letters is only a hint, because "bình minh" is also the sunrise.
- Each photo is drawn anew for the PDF. So place, time and camera are not in the file.
- A PDF is never overwritten, and none is made if a picture is missing.
- Two open windows cannot overwrite each other. The second one is told.
- The server listens only on 127.0.0.1, wants a key that is new for each start, and gives out only pictures that belong to the archive or a project.

## Why the browser makes the PDF

The standard library of Python cannot make a PDF with Vietnamese text in a good font. Edge is on every Windows computer, breaks lines well and puts the fonts into the file. The
same browser shows the pages for approval, so both have the same lines. What a browser cannot do: CMYK colours, PDF/X and cutting marks. Many print shops for books and photo books take RGB.

The page itself loads nothing from the internet. Chrome and Edge call their own makers in the background, as they always do. The program switches off what can be switched off for the hidden window that makes the PDF.

## What a real export might change

The example was made with the importer from made-up exports. A real one can differ: many more chats, posts without text, photos without a date, names written in several ways. The program was tried with
400 photos, damaged files, missing files, the same photo twice, impossible dates and odd names. But only a real year shows what was not thought of.
