# Book of your year

Version 1.0.0, 31 December 2026. **Try it on the made-up year first, then on a copy of your vault.** It was tested on Linux with made-up data, not yet on Windows and not with a real export.

It turns the year in your Obsidian vault into an illustrated book for printing: months, photos, projects, your own words and a page of numbers. It reads what the
life archive importer has made. You choose the year and who will see the book, tick photos and events, look at every page and approve it. Then it makes a PDF for the print shop.

It never writes into the vault. It installs nothing and needs no internet. It needs Python 3.10 or newer, which Thonny brings along, and Edge or Chrome.

The [guide with pictures](docs/GUIDE.md) goes once through everything. `examples/Sample book.pdf` is a finished book.

![Six pages of the made-up book](docs/pictures/7-the-book.jpg)

## Try it on Windows, in five minutes

1. Unpack the ZIP into a normal folder, for example `Documents\book-of-your-year`. Not inside the vault.
2. Open `book_of_your_year.py` in Thonny and press F5. A page opens in the browser.
3. Press **Open the example**. Choose 2026, **Only me** and **Tiếng Việt**, then **Start this book**.
4. Open **Photos**, press **Tick all of January**, then the button **Nobody else is in these**.
5. Open **Events** and press **Suggest for the whole year**.
6. Open **Look at every page**. Press **A** for each page to approve it.
7. Open **Make the PDF** and press the button. **Open the PDF** shows the book.
8. Press **Stop** at the top right.

If step 7 works on your computer, the main parts work there. Only choosing your own vault is then still untried.

## What goes in, and what does not

| In the archive | In the book |
|---|---|
| Private messages with other people | Never. Only how many there were, and only in a book for yourself |
| Answers from an AI | Never |
| What you asked an AI | Only what you tick. Suggested for yourself, only offered for other readers |
| Your posts | Only what you tick |
| Photos | Only those you tick and answer for: who else is in it, or took it? |
| Photos from a conversation | Marked in red, and never ticked together with others |
| Notes you wrote for yourself | Suggested for yourself, only offered for other readers |
| Project notes | The projects you tick, with their dated lines of the year |
| Names of people and groups from your conversations | A full name stops the page until you tick that this person agreed. In a book only for you it is pointed out |

The program cannot see everything. It does not know a nickname, or who is in a photo. That is why every page needs your own look.

**What stays out** is a list on the last screen. It is also saved as a text file beside the PDF.

## Project notes

A project note is a note with the tag `project` or the property `type: project`. The program finds the folder by itself. It takes:

- the first paragraph as the description,
- lines such as `- 2026-03-14: First lap without falling off`, and finished tasks with a date (`- [x] Ordered the parts ✅ 2026-03-02`),
- pictures that are shown in the note.

A project belongs to a year if a line, `created` or `updated` is from that year.

## For the print shop

| | |
|---|---|
| Page size | A5, A4 or square 21 x 21 cm |
| For cutting | 3 mm more on every side, if you tick it. Ask the shop |
| Number of pages | Filled up to a multiple of 4, if you want |
| Photos | As sharp as the file allows, 300 dpi at most. Place and camera are taken out |
| Fonts | All inside the file |
| Colours | RGB. Most digital print shops take that. The file has no CMYK colours, no cutting marks and no PDF/X |

The paper in the file is 148.2 x 209.9 mm for A5, because browsers round to whole points. The program looks at the finished file and says if a page, the paper or a font is not right.

## Your choices

They are in the folder `My books` beside the program: one file for each year and group of readers, and the finished PDFs. The file `settings.json` remembers the last vault. These files hold text and names from
your archive, so treat the folder like the vault. To move to another computer, copy the whole folder of the program.

**To remove everything**, delete the folder of the program. Nothing else was put on the computer.

## How it works on your computer

Python starts a small server that only this computer can reach, with a new key for each start. Edge or Chrome shows the page and makes the PDF, so what you approve is what is printed. The page loads nothing from the internet.
The program runs until you press **Stop**, or the Stop sign in Thonny.

```
python book_of_your_year.py read VAULT     says what is in the vault, changes nothing
```

More about how it was built is in [docs/design.md](docs/design.md), and what was tested is in [RESULT.md](RESULT.md).

MIT license, Nguyễn Hoàng. The fonts Literata and Be Vietnam Pro have the SIL Open Font License, which is in `book/fonts`.
