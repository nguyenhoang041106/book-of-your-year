import os
from urllib.parse import quote

from book import Problem, notes, pictures, projects
from book.archive import Archive, _local, find
from tests.helper import EXAMPLE, WithFolder, jpeg

MONTH = """
# Archive 2026-03

## 2026-03-02

- 08:15 Đổi đơn vị \\[áp suất\\] · Claude · 2 messages, below
- 09:00 [[2026-03-02 Long one|Long one]] · ChatGPT · 14 messages. How do I start?

## Went on this month

- [[2026-02-20 Older]] · Claude

## Short chats

### 2026-03-02 08:15 Đổi đơn vị \\[áp suất\\] · Claude

**You:** 1 bar bằng bao nhiêu **kPa**?

**Claude:** An answer that must never be in the book.
"""


class Notes(WithFolder):
    def test_words(self):
        for text, want in {"**bold** and *soft* and `code`": "bold and soft and code", "[[a/b|shown]] [[plain]] [web](https://x.y/(z))": "shown plain web", "![[photo.jpg]]x": "x",
                           "2 \\* 3 \\[4\\]": "2 * 3 [4]", "decision ^decision-3": "decision", "a_b_c 5*3*2": "a_b_c 5*3*2", "x %%hidden%% y": "x  y"}.items():
            self.assertEqual(notes.words(text), want)

    def test_own_words_lose_the_signs(self):
        self.assertEqual(notes.own("## Head\n- one\n- [x] two\n\n> said\n\n```\ncode\n```\n"), "Head\none\ntwo\n\nsaid")

    def test_line_ends_and_codes(self):
        for data in ("---\r\nkind: home\r\n---\r\nxin chào\r\n".encode(), "---\nkind: home\n---\nxin chào\n".encode("utf-16"), b"\xef\xbb\xbf---\nkind: home\n---\nxin ch\xc3\xa0o\n"):
            props, text, own = notes.parts(notes.read(self.write("a.md", data)))
            self.assertEqual((props["kind"], text.strip(), own), ("home", "xin chào", ""))

    def test_split_letters_become_whole(self):
        self.assertEqual(notes.read(self.write("a.md", "Vie\u0323\u0302t")), "Việt")


class Pictures(WithFolder):
    def test_sizes(self):
        png = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR" + (30).to_bytes(4, "big") + (20).to_bytes(4, "big") + b"\x08\x02\0\0\0"
        webp = b"RIFF\0\0\0\0WEBPVP8X\x0a\0\0\0\0\0\0\0" + (29).to_bytes(3, "little") + (19).to_bytes(3, "little") + b"\0\0"
        for data, want in ((jpeg(30, 20), ("jpeg", 30, 20)), (jpeg(30, 20, 6), ("jpeg", 20, 30)), (jpeg(30, 20, 3), ("jpeg", 30, 20)), (png, ("png", 30, 20)), (b"GIF89a" + b"\x1e\0\x14\0", ("gif", 30, 20)),
                           (webp, ("webp", 30, 20)), (b"\0\0\0\x18ftypheic", ("", 0, 0)), (b"", ("", 0, 0)), (b"\xff\xd8", ("", 0, 0)), (b"\xff\xd8\xff\xe1\0", ("", 0, 0)), (b"\x89PNG\r\n\x1a\n", ("", 0, 0))):
            self.assertEqual(pictures.look(self.write("x", data))[:3], want, data[:12])


class Reading(WithFolder):
    def setUp(self):
        super().setUp()
        self.note("Life archive home.md", "home", "# Life archive home")

    def archive(self):
        return Archive(find(self.vault))

    def test_no_archive(self):
        os.remove(os.path.join(self.vault, "Life archive", "Life archive home.md"))
        self.write("Projects home.md", "---\nkind: home\n---\n")
        self.assertIsNone(find(self.vault))
        with self.assertRaises(Problem):
            find(os.path.join(self.vault, "nowhere"))

    def test_month(self):
        self.note("Months/Archive 2026-03.md", "month", MONTH, "My own line.\n")
        self.note("Topics/Archive topic Electronics.md", "topic", "# Archive topic Electronics\n\n- 2026-03-02 Long one, in [[Archive 2026-03]] · ChatGPT")
        a = self.archive()
        self.assertEqual([(c["time"], c["title"], c["opening"], c["messages"], c["topics"]) for c in a.chats],
                         [("08:15", "Đổi đơn vị [áp suất]", "1 bar bằng bao nhiêu kPa?", 2, []), ("09:00", "Long one", "How do I start?", 14, ["Electronics"])])
        self.assertEqual([(o["month"], o["text"]) for o in a.own], [("2026-03", "My own line.")])
        self.assertNotIn("must never", str(vars(a)))

    def test_messages_are_not_even_opened(self):
        path = self.note("Private/Messages/Lan/2026-03 Lan.md", "messages", "secret words")
        from unittest import mock
        seen, read = [], notes.read
        with mock.patch.object(notes, "read", lambda p: seen.append(p) or read(p)):
            a = self.archive()
        self.assertNotIn(path, seen)
        self.assertNotIn("secret", str(vars(a)))

    def test_posts_only_own(self):
        self.note("Private/Posts.md", "posts", "# Facebook posts\n\n#### 2026-03-02\n\n07:00 **You:** Hôm nay trời mưa.\n\nHai dòng.\n\n(👍 Lan)\n\n09:00 **Lan Ví Dụ:** Not mine.\n\n#### 2026-03-04\n\n10:00 **You:** Second")
        self.assertEqual([(p["date"], p["text"]) for p in self.archive().posts], [("2026-03-02", "Hôm nay trời mưa.\n\nHai dòng."), ("2026-03-04", "Second")])

    def test_photos(self):
        self.write("Life archive/Private/Photos/a.jpg", jpeg(40, 30))
        far = self.write("other/ảnh (1).jpg", jpeg(30, 40, 6))
        link = "file:///" + quote(far.replace(os.sep, "/").lstrip("/"), safe="/:")  # as the importer writes it
        self.note("Private/Photos/Photos 2026-03.md", "photos", f"""# Photos 2026-03

## 2026-03-02

- 10:00 a.jpg · sent, with Lan Ví Dụ
  ![[a.jpg|240]]
- 11:00 [ảnh (1).jpg]({link}) · 1 exact copy: b.jpg
- 12:00 film.mp4 · posted
- 13:00 lost.jpg in Photos.zip
- gone.jpg
  ![[gone.jpg|240]]
""")
        a = self.archive()
        shots = [a.measure(p) for p in a.photos]
        self.assertEqual({(p["name"], p["w"], p["h"], p["how"], p["with"]) for p in shots}, {("a.jpg", 40, 30, "sent", "Lan Ví Dụ"), ("ảnh (1).jpg", 40, 30, "", ""), ("lost.jpg in Photos.zip", 0, 0, "", ""), ("gone.jpg", 0, 0, "", "")})
        self.assertEqual(a.videos, {"2026": 1})
        self.assertTrue(all(p["why"] for p in shots if not p["w"]))

    def test_places_on_windows(self):
        self.assertEqual(_local("///C:/Users/H/%E1%BA%A3nh%20%281%29.jpg", True), "C:\\Users\\H\\ảnh (1).jpg")
        self.assertEqual(_local("//nas/photos/a.jpg", True), "\\\\nas\\photos\\a.jpg")
        self.assertEqual(_local("///home/a%20b.jpg", False), "/home/a b.jpg")

    def test_same_photo_twice_has_two_names(self):
        self.note("Private/Photos/Photos 2026-03.md", "photos", "# Photos 2026-03\n\n## 2026-03-02\n\n- 10:00 a.jpg\n- 10:00 a.jpg")
        self.assertEqual(len({p["id"] for p in self.archive().photos}), 2)

    def test_damaged_notes_do_not_stop_it(self):
        self.note("Months/a.md", "month", "")
        self.write("Life archive/Months/b.md", bytes(range(256)) * 20)
        self.write("Life archive/Months/c.md", "---\nkind: month")
        self.write("Life archive/Months/d.md", "---\nkind: photos\n---\n- \n- ·\n  ![[")
        a = self.archive()
        self.assertEqual((a.chats, a.posts), ([], []))

    def test_example(self):
        a = Archive(find(EXAMPLE))
        self.assertEqual((len(a.chats), len(a.posts), sum(a.talks.values()), a.trouble), (40, 7, 494, []))
        self.assertTrue(all(a.measure(p)["kind"] for p in a.photos))
        self.assertIn("Lan Ví Dụ", a.names)


class Projects(WithFolder):
    def test_project(self):
        self.write("wiki/pictures/bot.jpg", jpeg(40, 30))
        self.write("wiki/projects/Robot.md", """---
tags: [project, uni]
status: building
created: 2025-11-02
updated: 2026-12-01
---
# Robot dò line

> quoted

A small car that follows a **black line**.

![[bot.jpg|300]] ![x](../pictures/none.jpg)

- 2026-03-02: Chọn động cơ ^decision-1
- 2025-11-03: Older
- 2026-02-31: Not a day
- [x] Solder the board ✅ 2026-04-05
```
- 2026-09-09: in code
```
""")
        self.write("wiki/projects/index.md", "# no project")
        self.write(".obsidian/p.md", "---\ntags: project\n---\n")
        self.assertEqual([os.path.basename(f) for f in projects.find(self.vault)], ["projects"])
        found, trouble = projects.read(os.path.join(self.vault, "wiki", "projects"), self.vault)
        p = projects.in_year(found[0], "2026")
        self.assertEqual((len(found), trouble, p["name"], p["about"]), (1, [], "Robot dò line", "A small car that follows a black line."))
        self.assertEqual([(x["date"], x["text"]) for x in p["lines"]], [("2026-03-02", "Chọn động cơ"), ("2026-04-05", "Solder the board")])
        self.assertEqual([os.path.basename(x) for x in p["pictures"]], ["bot.jpg"])
        self.assertIsNone(projects.in_year(found[0], "2024"))

    def test_kinds_of_tags(self):
        for tags, want in (("[project]", True), ("project", True), ('["#project", x]', True), ("projects", True), ("[projector]", False), ("[my-project-x]", False)):
            self.assertEqual(projects.is_project({"tags": tags}), want, tags)
