# Guide with pictures

This goes once through everything with the made-up year that comes in the folder `examples`. It takes about 15 minutes. The pictures were taken on Linux, so letters and buttons can look a
little different on Windows. The words are the same. The folder in picture 6 is only an example.

## 1. Start

1. Unpack the ZIP into a normal folder, for example `Documents\book-of-your-year`. Not inside the vault.
2. Open `book_of_your_year.py` in Thonny and press F5. A page opens in Edge or Chrome.
3. Press **Open the example**. For your own vault later: **Choose folder…**, then **Open**.

![The questions: which year, who will see it, which language](pictures/1-year-and-readers.jpg)

Nothing is chosen for you here, because these answers decide what is left out:

| Who will see it | What it changes |
|---|---|
| Only me | Names are only pointed out. The number of private messages can be in the figures |
| Family and friends | A full name stops the page until that person agreed. Conversations with an AI and notes to yourself are not suggested. Health and Money are not in the figures |
| Anyone | The same, and your posts are not suggested either |

Each year and each group of readers is a book of its own. You can begin the second one with your choices from the first. Agreements and approvals never come along.

## 2. Photos

![July: photos with ticks, and under each one the question who else is in it](pictures/2-photos.jpg)

1. Choose a month, then tick single photos or press **Tick all of July**.
2. Answer for each photo: **Nobody else**, or **Others, and they agreed**, with their names. The names are kept with your choices and are not printed. Without an answer the photo stays out.
3. Photos from conversations with other people are marked in red. "Tick all" leaves them out, so you have to choose each one yourself.
4. Click a photo to write words under it, to give it a page of its own, or to put it on the cover.

## 3. Events, projects, your words

![April: a post that is ticked and can be changed, and a step of a project](pictures/3-events.jpg)

- **Suggest for the whole year** ticks a first choice. Then untick what you do not want and change the words as you like. Your notes in the vault stay as they are.
- **Projects** gives every ticked project a page: what it is, its dated lines of the year, and its pictures.
- **Your words** is for a few lines in any month, and for the end of the book. This is what makes it a book and not a list.
- **Title and look** has the title, your name, the page size, the colour, and what is counted.

## 4. When a page has to wait

![A page of March with the name of a made-up friend, marked with an exclamation mark](pictures/4-a-page-that-waits.jpg)

The full name of somebody from your conversations is on this page, and the book is for family and friends. So the page cannot be approved yet. Do one of these:

- Ask that person. If the answer is yes, press **Open People** and tick the name.
- Press **Words of this month** and write it without the name.
- Press **Leave out**.

## 5. Look at every page

![Page 14 of 28, eleven pages are already approved](pictures/5-every-page.jpg)

Read each page, then press **A** to approve it or **L** to leave it out. The program goes on to the next one. What you see is exactly what will be printed. If you change something later, only the
pages that look different now have to be approved again. There is no button that approves all pages at once.

## 6. Make the PDF

![The PDF is ready: 28 pages, all fonts inside, and the list of what stays out](pictures/6-the-pdf.jpg)

The button works when every page has an answer. Read the list **What stays out** before that. The PDF and the same list as a text file are in the folder `My books` beside the program. An older PDF
is never overwritten: the next one is called print 2.

![Six pages of the made-up book](pictures/7-the-book.jpg)

A whole book is ready to look at: `examples\Sample book.pdf`.

## 7. Before you print

1. Ask the print shop for the page size, and whether they want 3 mm more on every side for cutting. Set both under **Title and look**.
2. Look through the whole PDF once more on the screen, best on another day.
3. Print one copy first. Colours come out darker on paper than on a screen.
4. Tell the shop that the pages are in order, one after the other. They put them in the right order for folding themselves.

## 8. Your own year

1. Run the life archive importer first, on a copy of the vault. This program reads the folder `Life archive` that it makes.
2. Start with the book for **Only me**, choose about 30 to 60 photos, and stop there. More can come later.
3. If others will see the book, start a second one for them and begin with the first. Then every page is looked at again with those readers in mind.

Press **Stop** at the top right when you have finished. Closing the page alone does not end the program. Everything is saved while you work.

## If something goes wrong

| What you see | What to do |
|---|---|
| "No life archive was found in this folder" | Choose the folder that you open in Obsidian. The importer must have been used on it |
| "This program lies in the vault" | Move the folder of the program out of the vault |
| "Neither Edge nor Chrome was found" | Press the link **open the pages** below it, then Ctrl+P, Save as PDF, margins None, background graphics on |
| A picture says why it cannot be shown | Browsers cannot show HEIC photos from an iPhone. Save them as JPEG and import them again. Photos that are still inside a ZIP have to be copied by the importer |
| "This book was changed in another window" | Close one of the two pages and load the other one again |
| "The page cannot reach the program" | It was ended in Thonny. Press F5 there again. Your choices are saved |
| "is damaged and is left alone" | Neither this file in `My books` nor the save before it (`.json.before`) can be read. Bring it back from a backup, or move both away to start that book again |
| Letters were drawn instead of set | The browser is old. Update Edge or Chrome and make the PDF again |
