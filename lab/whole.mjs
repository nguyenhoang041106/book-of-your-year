// The whole way in a real browser, from the vault to the finished PDF, on copies of the made-up year.
//   BOOK_BROWSER=/path/to/chrome PLAYWRIGHT=/folder/with/node_modules/ node lab/whole.mjs PART [FOLDER]
// PART is one of: me, others, sizes, faults, many, first, vault. FOLDER keeps what was made. A PDF is looked at again by lab/check_pdf.py (needs pypdf).
// The part "vault" makes one book from a vault that is given after FOLDER. The vault test lab runs it, see lab/lab.sh.
import { createRequire } from "module";
import { execFileSync, spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)("playwright");
const HERE = path.dirname(import.meta.dirname), PYTHON = process.env.PYTHON || "python3", [part, keep, given] = process.argv.slice(2);
const top = keep || fs.mkdtempSync(path.join(os.tmpdir(), "book-")), home = path.join(top, "home " + part), vault = given ? path.resolve(given) : path.join(top, "vault " + part);
let good = 0, bad = 0, page, browser, program;
const check = (what, ok, more = "") => { ok ? good++ : bad++; console.log(`${ok ? "ok  " : "NOT "} ${what}${ok ? "" : "  " + JSON.stringify(more)}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function begin({ env = {}, prepare } = {}) {
  fs.rmSync(home, { recursive: true, force: true });
  if (!given) fs.rmSync(vault, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
  if (!given) fs.cpSync(path.join(HERE, "examples", "Made-up vault"), vault, { recursive: true, preserveTimestamps: true });
  prepare?.();
  program = spawn(PYTHON, ["-u", "-c", "import sys; sys.path.insert(0, sys.argv[1])\nfrom book.main import serve\nserve(sys.argv[2], 0, False)", HERE, home], { env: { ...process.env, ...env } });
  program.stderr.on("data", d => { check("nothing on the error output", false, String(d)); });
  const address = await new Promise(r => program.stdout.on("data", d => { const m = /http\S+/.exec(d); if (m) r(m[0]); }));
  browser = await chromium.launch({ executablePath: process.env.BOOK_BROWSER, args: (process.env.BOOK_BROWSER_MORE || "").split(" ").filter(Boolean) });
  page = await window_(address);
  return address;
}
async function window_(address) {
  const p = await browser.newPage({ viewport: { width: 1360, height: 860 } });
  p.setDefaultTimeout(8000);
  p.on("console", m => { if (m.type() === "error" && !/status of (400|404)|ERR_CONNECTION_REFUSED/.test(m.text())) check("nothing wrong in the browser", false, m.text()); });
  p.on("pageerror", e => check("nothing wrong in the browser", false, e.stack));
  p.on("request", r => { if (!r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("blob:") && !r.url().startsWith("data:")) check("nothing from the internet", false, r.url()); });
  await p.addInitScript(() => {  // a slip in the program shows as one of these words on a screen
    const see = n => { if (n.nodeType === 3 && /^\s*(false|true|undefined|null|NaN|\[object .*)\s*$/.test(n.data)) console.error("a stray word on the screen: " + n.data + " in " + n.parentNode?.textContent.slice(0, 80)); n.childNodes.forEach(see); };
    new MutationObserver(all => all.forEach(m => m.addedNodes.forEach(see))).observe(document, { childList: true, subtree: true });
  });
  await p.goto(address);
  await p.waitForSelector("#vault");
  return p;
}
async function enter(p, audience, language, other) {
  await p.fill("#vault", vault);
  await p.click("main button.main");
  await p.click('input[value="2026"]');
  await p.click(`input[name=audience][value=${audience}]`);
  if (await p.locator(`input[value=${language}]`).count()) await p.click(`input[value=${language}]`);
  if (other) await p.click(`input[name=other][value=${other}]`);
  await p.click("main button.main");
  await p.waitForSelector("text=Line under it");
}
const go = name => page.click(`#steps >> text=${name}`);
const side = () => page.locator("#side").innerText();
const say = f => page.evaluate(f);
const settle = () => page.waitForFunction(() => document.getElementById("saved").textContent === "Saved");
const closeDialog = () => page.click("dialog >> text=/^(Close|Done)$/");
async function answerAll(who = "none", names = "") {
  await page.evaluate(([who, names]) => { const S = window.book; for (const s of [...S.data.photos, ...S.data.projects.flatMap(p => p.pictures)]) if (s.kind) S.book.photos[s.id] = { ...S.book.photos[s.id], on: true, who, names }; }, [who, names]);
}
async function approveAll() {
  await go("Look at every page");
  const stopped = [];
  for (let i = 0; i < 400 && !await page.locator("text=Every page is decided").count(); i++) {
    if (await page.locator("#approve").isDisabled()) { stopped.push(await page.locator("#side .warn").innerText()); await page.keyboard.press("l"); } else await page.keyboard.press("a");
  }
  return stopped;
}
async function makePdf() {
  await go("Make the PDF");
  await page.click("#make");
  await page.waitForSelector("text=/The PDF is ready|You can also do it by hand|can no longer be read|could not be/", { timeout: 200000 });
  return page.locator("#made").innerText();
}
const files = end => fs.readdirSync(path.join(home, "My books")).filter(n => n.endsWith(end)).sort();
const look = (pdf, ...words) => JSON.parse(execFileSync(process.env.PYPDF_PYTHON || PYTHON, [path.join(HERE, "lab", "check_pdf.py"), path.join(home, "My books", pdf), ...words], { encoding: "utf8" }));

// Every page as drawn: nothing outside its box, no picture stretched, no picture over another thing.
const drawn = () => page.evaluate(() => {
  const out = [], S = window.book;
  for (const p of S.pages) {
    const all = p.el.getBoundingClientRect(), box = p.box.getBoundingClientRect();
    if (p.kind !== "cover" && p.box.scrollHeight > p.box.clientHeight + 1 || p.box.scrollWidth > p.box.clientWidth + 1) out.push(`${p.label}: more than fits (${p.box.scrollHeight} of ${p.box.clientHeight})`);
    for (const e of p.box.querySelectorAll("p, h1, h3, img, figcaption, time, .tiles div")) {
      const r = e.getBoundingClientRect();
      if (r.width && (r.right > box.right + 2 || r.left < box.left - 2 || r.bottom > box.bottom + 2 || r.top < box.top - 2) || r.right > all.right) out.push(`${p.label}: ${e.tagName} sticks out`);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") out.push(`${p.label}: ${e.tagName} is wider than its place: ${e.textContent.slice(0, 40)}`);
    }
    for (const i of p.box.querySelectorAll("img")) {
      const s = [...S.data.photos, ...S.data.projects.flatMap(x => x.pictures)].find(x => x.id === i.dataset.p), r = i.getBoundingClientRect();
      if (Math.abs(r.width / r.height / (s.w / s.h) - 1) > .02) out.push(`${p.label}: ${s.name} is stretched`);
    }
    const parts = [...p.box.querySelectorAll("figure, .event, p.say, h1")].map(e => e.getBoundingClientRect());
    parts.forEach((a, i) => parts.slice(i + 1).forEach(b => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`${p.label}: two things lie over each other`); }));
  }
  return [...new Set(out)];
});

const PARTS = {
  // A book for his own shelf, every page approved with the keys, and a second print.
  async me() {
    await begin();
    await page.fill("#vault", path.join(top, "nothing here"));
    await page.click("main button.main");
    await page.waitForSelector("dialog[open]");
    check("a wrong folder is said in words", (await page.locator("dialog").innerText()).includes("There is no folder with that name"));
    await closeDialog();
    await page.fill("#vault", vault);
    await page.click("main button.main");
    await page.waitForSelector("text=Which year, and who");
    check("no year, reader or language is chosen beforehand", await page.locator("main input:checked").count() === 0);
    check("nothing starts without them", await page.locator("main button.main").isDisabled());
    await page.click('input[value="2026"]'); await page.click("input[value=me]");
    check("nothing starts without a language", await page.locator("main button.main").isDisabled());
    await page.click("input[value=vi]"); await page.click("main button.main");
    await page.waitForSelector("text=Line under it");
    await page.fill("input[type=text] >> nth=1", "Robot, núi và mười hai tháng");
    await go("Photos");
    check("no photo is ticked beforehand", await page.locator(".shot.on").count() === 0);
    await page.click(".months >> text=July");
    await page.click("text=Tick all of July");
    check("photos sent to people are not ticked with the rest", await page.locator(".shot.on").count() === 6 && await page.locator(".shot:not(.on) .from").count() === 2, await page.locator(".shot.on").count());
    check("the page asks who else is in them", (await page.locator(".warn").innerText()).includes("6 ticked photos have no answer yet"));
    await go("Look at every page");
    check("without an answer they are in no page", await say(() => window.book.pages.every(p => !p.shots.length)));
    await go("Photos"); await page.click("text=Nobody else is in these 6");
    await page.click(".shot.on .see >> nth=1"); await page.waitForSelector("dialog img");
    await page.fill("dialog input[type=text]", "Bình minh trên đường lên <b>đỉnh</b> & xuống");
    await page.click("dialog >> text=On the cover"); await closeDialog();
    await go("Events"); await page.click("text=Suggest for the whole year");
    check("suggesting says what it ticked", (await page.locator("dialog").innerText()).includes("ticked"));
    await closeDialog();
    await answerAll(); await go("Projects"); await go("Your words");
    await page.fill("textarea >> nth=-1", "Một năm ít nói hơn và làm nhiều hơn.");
    await go("Look at every page");
    check("the page is whole in every way", !(await drawn()).length, await drawn());
    check("the cover asks first", (await side()).includes("yours to decide"));
    await go("Make the PDF");
    check("no PDF before every page is decided", await page.locator("#make").isDisabled());
    check("no page stops in a book for himself", !(await approveAll()).length);
    const n = await say(() => window.book.pages.length);
    let said = await makePdf();
    check("the PDF is ready and nothing is wrong with it", said.includes("The PDF is ready") && said.includes("all fonts inside") && !said.includes("not as it should be"), said);
    const pdf = files(".pdf")[0], r = look(pdf, "Tháng Mười Một", "Những con số", "Bình minh trên đường lên <b>đỉnh</b> & xuống", "Một năm ít nói hơn và làm nhiều hơn.", "Robot dò line", "Điều còn lại", "Đồng hồ LED", "494");
    check("the name of the file says year and reader", pdf === "Book 2026 for me, print 1.pdf", pdf);
    check("the number of pages can be divided by 4", r.pages % 4 === 0 && r.pages >= n && r.pages < n + 4, r);
    check("A5", r.sizes.length === 1 && Math.abs(r.sizes[0][0] - 148) < .6 && Math.abs(r.sizes[0][1] - 210) < .6, r.sizes);
    check("the Vietnamese words can be read out of the PDF", !r.missing.length, r.missing);
    check("every font is inside", r.fonts.length > 3 && !r.loose.length, r);
    check("no picture carries a place or a camera", !r.exif && r.pictures > 20, r);
    check("no picture is finer than the 300 dots per inch it needs", r.finest <= 303, r.finest);
    check("the program sees the same as pypdf", said.includes(`${r.pages} pages`));
    const out = fs.readFileSync(path.join(home, "My books", files("left out.txt")[0]), "utf8");
    check("the list of what was left out lies beside it", out.includes("494 private messages") && out.includes("Every answer of an AI"), out);
    await settle();
    said = await makePdf();
    check("a second print does not replace the first", files(".pdf").length === 2 && files(".pdf")[1].includes("print 2"), files(".pdf"));

    // Coming back: everything is as it was left. One change asks for that page again and for no other.
    const shown = await window_(page.url());
    await enter(shown, "me", "vi"); [page] = [shown];
    await go("Look at every page");
    check("after a new start every page is still approved", (await side()).includes("Every page is decided"), await side());
    await go("Your words"); await page.fill("textarea >> nth=0", "Tháng Giêng, bắt đầu lại.");
    await go("Look at every page");
    const open = await say(() => window.book.pages.filter(p => !window.book.book.approved[p.mark]).map(p => p.label));
    check("only the changed month has to be approved again", open.length >= 1 && open.every(l => l === "Tháng Một"), open);
    await go("Title and look"); await page.selectOption("main select >> nth=0", "A4"); await go("Look at every page");
    check("another size asks for every page again", await say(() => window.book.pages.every(p => !window.book.book.approved[p.mark])));
    await page.click("#stop");
    await page.waitForSelector("text=You can close this page");
    await sleep(1800);
    check("Stop ends the program", program.exitCode === 0, program.exitCode);
  },

  // Books for others: what is held back.
  async others() {
    await begin({ prepare() {
      const topics = path.join(vault, "Life archive", "Topics"), music = fs.readFileSync(path.join(topics, "Archive topic Music.md"), "utf8");
      for (const t of ["Money", "Health"]) fs.writeFileSync(path.join(topics, `Archive topic ${t}.md`), music.replaceAll("Music", t));
    } });
    await enter(page, "me", "vi");
    await answerAll("agreed", "Lan"); await go("People");
    await page.click("text=Lan Ví Dụ"); await settle();
    await page.click("#steps >> text=The year"); await page.click("input[name=audience][value=family]"); await page.click("input[value=vi]");
    await page.click("input[name=other][value=me]"); await page.click("main button.main"); await page.waitForSelector("text=Line under it");
    const now = await say(() => ({ people: Object.keys(window.book.book.people).length, asked: Object.values(window.book.book.photos).filter(p => p.who === "agreed" || p.names).length, on: Object.values(window.book.book.photos).filter(p => p.on).length, approved: Object.keys(window.book.book.approved).length }));
    check("a book begun with another one keeps the ticks but no agreement", now.people === 0 && now.asked === 0 && now.approved === 0 && now.on > 20, now);
    await answerAll(); await go("Events"); await page.click("text=Suggest for the whole year");
    check("conversations with an AI are not suggested for others", !(await page.locator("dialog").innerText()).includes("longest conversations"));
    await closeDialog();
    await go("Look at every page");
    let text = await say(() => window.book.pages.map(p => p.el.innerText).join("\n"));
    check("no number of messages", !text.includes("494") && !text.includes("tin nhắn"));
    check("the archive knows about money and health", await say(() => window.book.data.chats.filter(c => c.topics.includes("Money") && c.topics.includes("Health")).length === 2));
    check("no money or health in the figures", !/Tiền|Sức khỏe/.test(text), text.match(/.*(Tiền|Sức khỏe).*/)?.[0]);
    check("no names yet", await say(() => window.book.pages.every(p => !p.names.length)));
    await go("Your words"); await page.fill("textarea >> nth=1", "Tập đàn với Lan Ví Dụ, và cả nhà.");
    await go("Look at every page");
    await say(() => { window.book.at = window.book.pages.findIndex(p => p.names.length); }); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowRight");
    check("a full name stops the page", (await side()).includes("Lan Ví Dụ is named here and has not agreed yet") && await page.locator("#approve").isDisabled(), await side());
    await page.keyboard.press("a");
    check("the key does not get around it", await say(() => { const S = window.book; return S.pages.filter(p => p.names.length).every(p => !S.book.approved[p.mark]); }));
    await page.click("text=Open People");
    check("People says on which page", (await page.locator("main").innerText()).includes("now on: Tháng Hai"));
    await page.click("text=Lan Ví Dụ"); await page.waitForTimeout(200); await go("Look at every page");
    check("with the agreement the page can be approved", await say(() => window.book.pages.every(p => !p.names.length)));
    await go("Your words"); await page.fill("textarea >> nth=1", "Tập đàn với Lan, và cả nhà. Rồi Minh Mẫu gọi."); await go("People"); await page.click("text=Lan Ví Dụ"); await page.waitForTimeout(200);
    const stopped = await approveAll();
    check("a page with a name can be left out instead", stopped.length === 1 && stopped[0].includes("Minh Mẫu"), stopped);
    const said = await makePdf();
    check("the PDF for the family is ready", said.includes("The PDF is ready"), said);
    const r = look(files(".pdf")[0], "Tập đàn với Lan");
    check("the page that was left out is not in it", r.missing.length === 1 && !r.text.includes("Minh Mẫu") && !r.text.includes("Lan Ví Dụ"), r.missing);
    const out = fs.readFileSync(path.join(home, "My books", files("left out.txt")[0]), "utf8");
    check("the list names the page and the topics", out.includes("Tháng Hai") && /Their number is not in it either/.test(out) && /as a topic in the figures/.test(out), out);
    check("each reader has a book of its own", files(".json").length === 2, files(".json"));
    await page.click("#steps >> text=The year"); await page.click("input[name=audience][value=anyone]"); await page.click("input[value=en]"); await page.click("main button.main"); await page.waitForSelector("text=Line under it");
    await go("Events"); await page.click("text=Suggest for the whole year"); await closeDialog();
    check("for anyone only projects are suggested", await say(() => !Object.values(window.book.book.items).some(i => i.on) && Object.values(window.book.book.projects).length === 3));
    await go("Your words");
    check("own notes are said to be written for yourself", (await page.locator("main").innerText()).includes("written for yourself"));
  },

  // All sizes, with and without the border for cutting, in both languages.
  async sizes() {
    await begin();
    await enter(page, "me", "en");
    await answerAll();
    await say(() => { const S = window.book; S.book.cover = S.data.photos.find(p => p.date.startsWith("2026-07") && p.w > p.h).id; S.book.photos[S.data.photos.find(p => p.h > p.w).id].own = true; S.book.name = "Nam Ví Dụ"; });
    await go("Events"); await page.click("text=Suggest for the whole year"); await closeDialog();
    await say(() => { const S = window.book; for (const c of S.data.chats) S.book.items[c.id] = { on: true }; for (const p of S.data.projects) for (const l of p.lines) S.book.items["m-" + l.id] = { on: true }; S.book.months["2026-03"] = { words: Array.from({ length: 30 }, (_, i) => `Đoạn thứ ${i + 1}. ` + "Ngày dài, mưa nhỏ, học bài rồi lại học bài. ".repeat(1 + i % 7)).join("\n\n") }; });
    for (const size of ["A5", "A4", "square"]) for (const bleed of [false, true]) for (const language of ["vi", "en"]) for (const each of [1, 3, 4]) {
      if (size !== "A5" && language === "vi" && each !== 3) continue;
      await page.evaluate(x => { Object.assign(window.book.book, x); window.book.pages = null; }, { size, bleed, language, each });
      await go("Look at every page");
      const wrong = await drawn(), text = await say(() => window.book.pages.flatMap(p => [...p.box.querySelectorAll("p.say")]).map(p => p.textContent).join(" ").replace(/\s+/g, " "));
      const all = [...Array(30).keys()].every(i => text.includes(`Đoạn thứ ${i + 1}.`)), longest = (text.match(/Ngày dài, mưa nhỏ, học bài rồi lại học bài\./g) || []).length;
      check(`${size}${bleed ? " with a border" : ""}, ${language}, ${each} on a page: whole`, !wrong.length && all && longest === [...Array(30).keys()].reduce((n, i) => n + 1 + i % 7, 0), wrong.length ? wrong.slice(0, 6) : [all, longest]);
    }
    for (const [size, bleed, w, h] of [["A4", true, 216, 303], ["square", true, 216, 216], ["square", false, 210, 210]]) {
      await page.evaluate(x => { const S = window.book; Object.assign(S.book, x); S.pages = null; }, { size, bleed, each: 3, language: "en" });
      await go("Look at every page");
      await say(() => { const S = window.book; for (const p of S.pages) S.book.approved[p.mark] = p.label; });
      const said = await makePdf(), r = look(files(".pdf").at(-1), "November");
      check(`${size}${bleed ? " with a border" : ""}: ${w} x ${h} mm, nothing wrong`, said.includes("all fonts inside") && !said.includes("not as it should be") && r.sizes.length === 1 && Math.abs(r.sizes[0][0] - w) < .6 && Math.abs(r.sizes[0][1] - h) < .6 && !r.missing.length, [said, r.sizes]);
    }
  },

  // What goes wrong in real life.
  async faults() {
    const address = await begin({ prepare() {
      fs.writeFileSync(path.join(vault, "wiki", "projects", "odd.md"), "---\ntags: [project]\ncreated: 2026-02-02\n---\n# <img src=x onerror=alert(1)> & \"quotes\"\n\nA line with <script>alert(1)</script> and a [link](https://example.com/x) in it, long enough.\n\n- 2026-02-03: " + "unbroken".repeat(60) + "\n");
      const shot = path.basename(execFileSync("find", [path.join(vault, "Life archive"), "-name", "*.jpg"], { encoding: "utf8" }).trim().split("\n").sort()[0]);
      fs.writeFileSync(path.join(vault, "Life archive", "Private", "twice.md"), `---\ntags: [life-archive]\nkind: photos\n---\n# Photos 2026-02\n\n## 2026-02-20\n\n` + `- 10:00 [[${shot}]]\n  ![[${shot}|240]]\n`.repeat(2));
    } });
    await enter(page, "me", "en");
    await answerAll();
    const second = await window_(address);
    await enter(second, "me", "en");
    await page.fill("input[type=text] >> nth=0", "First window"); await settle();
    await second.fill("input[type=text] >> nth=0", "Second window");
    await second.waitForSelector("dialog[open]");
    check("a second window cannot overwrite the first", (await second.locator("dialog").innerText()).includes("changed in another window") && JSON.parse(fs.readFileSync(path.join(home, "My books", "Book 2026 for me.json"), "utf8")).title === "First window");
    await second.close({ runBeforeUnload: false });
    await go("Projects"); await page.click('main >> text=onerror');
    await page.waitForTimeout(200);
    await go("Look at every page");
    check("the same photo twice in a list is two photos", await say(() => window.book.data.photos.filter(p => p.id.endsWith("-2")).length) === 1);
    const odd = await say(() => { const p = window.book.pages.find(p => p.label.includes("onerror")); return { text: p?.el.innerText, img: p?.el.querySelectorAll("img, script").length }; });
    check("signs of HTML in a note stay plain words", odd.img === 0 && odd.text.includes("<script>alert(1)</script>"), odd);
    check("a word without an end is broken, not cut", !(await drawn()).length, await drawn());
    await go("Title and look"); await page.fill("input[type=text] >> nth=0", "Mộttiêuđềrấtdàikhôngcókhoảngtrắngnàocả".repeat(6)); await go("Look at every page");
    await page.click("#strip button >> nth=0");
    check("a title that does not fit stops the cover", await page.locator("#approve").isDisabled() && (await side()).includes("too long"), await side());
    await go("Title and look"); await page.fill("input[type=text] >> nth=0", "Short");
    await approveAll();
    const gone = await say(() => window.book.data.photos.find(p => p.date === "2026-07-05")), at = execFileSync("find", [vault, "-name", "*" + gone.name.replace(/[[\]]/g, "?")], { encoding: "utf8" }).trim().split("\n")[0];
    fs.renameSync(at, at + ".away");
    await go("Make the PDF");
    await page.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    const cdp = await page.context().newCDPSession(page); await cdp.send("Network.clearBrowserCache"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    let said = await makePdf();
    check("a photo that is gone is named, and no PDF is made", said.includes(gone.name) && said.includes("can no longer be read") && !files(".pdf").length, said);
    fs.renameSync(at + ".away", at);
    said = await makePdf();
    check("once it is back the PDF is made", said.includes("The PDF is ready"), said);
    const r = look(files(".pdf")[0], "<script>alert(1)</script>");
    check("the odd words are in the PDF as words", !r.missing.length, r.missing);
    program.kill("SIGINT"); await sleep(1500);
    await go("Title and look"); await page.fill("input[type=text] >> nth=0", "After the end"); await page.waitForSelector("dialog[open]");
    check("a program that ended is said in words", (await page.locator("dialog").innerText()).includes("Start it again"));
    await browser.close();

    const first = fs.readFileSync(path.join(home, "My books", "Book 2026 for me.json"));
    await begin({ env: { BOOK_BROWSER: "/nowhere/browser" }, prepare() { fs.mkdirSync(path.join(home, "My books"), { recursive: true }); fs.writeFileSync(path.join(home, "My books", "Book 2026 for me.json"), first); } });
    await enter(page, "me", "en"); await approveAll();
    said = await makePdf();
    check("without Edge and Chrome the pages can be opened by hand", said.includes("You can also do it by hand"), said);
    const [hand] = await Promise.all([page.context().waitForEvent("page"), page.click("#made a")]);
    await hand.waitForLoadState("load");
    const byHand = await hand.evaluate(() => ({ pages: document.querySelectorAll(".page").length, pictures: [...document.images].filter(i => i.naturalWidth).length, all: document.images.length, fonts: document.fonts.check("12px Literata") }));
    check("and they are all there with their pictures", byHand.pages % 4 === 0 && byHand.pages > 20 && byHand.pictures === byHand.all && byHand.all > 20, byHand);
    fs.writeFileSync(path.join(top, "by hand.pdf"), await hand.pdf({ preferCSSPageSize: true, printBackground: true }));
    check("the same paper comes out by hand", fs.statSync(path.join(top, "by hand.pdf")).size > 1e6);
    check("the vault is as it was", !execFileSync("diff", ["-rq", "--exclude=odd.md", "--exclude=twice.md", vault, path.join(HERE, "examples", "Made-up vault")], { encoding: "utf8" }));
  },

  // The five minutes of the README, word for word, with the file that is started in Thonny.
  async first() {
    const own = path.join(top, "book-of-your-year"), window1 = path.join(top, "browser.sh"), opened = path.join(top, "opened.txt");
    fs.cpSync(HERE, own, { recursive: true, filter: f => !/^(\.git|dist|My books|settings\.json|__pycache__|\.ruff_cache)$/.test(path.basename(f)) });
    // stands in for Edge: writes down the page that it should show, and makes the PDF like the real one
    fs.writeFileSync(window1, `#!/bin/sh\ncase "$*" in *--headless*) exec "${process.env.BOOK_BROWSER}" "$@";; *) echo "$*" > "${opened}";; esac\n`, { mode: 0o755 });
    program = spawn(PYTHON, [path.join(own, "book_of_your_year.py")], { cwd: top, env: { ...process.env, BOOK_BROWSER: window1 } });
    program.stderr.on("data", d => { check("nothing on the error output", false, String(d)); });
    for (let i = 0; i < 100 && !(fs.existsSync(opened) && fs.readFileSync(opened, "utf8").includes("http")); i++) await sleep(100);
    browser = await chromium.launch({ executablePath: process.env.BOOK_BROWSER, args: (process.env.BOOK_BROWSER_MORE || "").split(" ").filter(Boolean) });
    page = await window_(fs.readFileSync(opened, "utf8").trim());
    await page.click("text=Open the example");
    await page.click("label >> text=31 photos"); await page.click("text=Only me"); await page.click("text=Tiếng Việt"); await page.click("text=Start this book");
    await go("Photos"); await page.click("text=Tick all of January"); await page.click("button >> text=Nobody else is in these");
    await go("Events"); await page.click("text=Suggest for the whole year"); await closeDialog();
    await go("Look at every page"); await page.waitForSelector("#approve");
    const pages = await say(() => window.book.pages.length);
    for (let i = 0; i < pages; i++) await page.keyboard.press("a");
    check(`${pages} pages approved with the key A`, (await side()).includes("Every page is decided"), await side());
    const said = await makePdf();
    check("the PDF is ready", said.includes("The PDF is ready") && !said.includes("not as it should be"), said);
    console.log("     " + said.split("\n")[0]);
    check("everything lies in the folder of the program", fs.readdirSync(path.join(own, "My books")).sort().join() === "Book 2026 for me, print 1, what was left out.txt,Book 2026 for me, print 1.pdf,Book 2026 for me.json,Book 2026 for me.json.before", fs.readdirSync(path.join(own, "My books")));
    await say(() => { for (const c of Object.values(window.book.book.photos)) c.on = false; window.book.pages = null; });
    await approveAll();
    const none = await say(() => window.book.pages.every(p => !p.shots.length)), plain = await makePdf();
    check("a book without any photo has its fonts too", none && plain.includes("all fonts inside"), [none, plain]);
    await page.click("#stop"); await page.waitForSelector("text=You can close this page");
    for (let i = 0; i < 50 && program.exitCode === null; i++) await sleep(100);
    check("Stop ends the program", program.exitCode === 0, program.exitCode);
  },
  // One whole book from a vault that is given.
  async vault() {
    await begin();
    await enter(page, "me", "vi");
    await answerAll();
    await go("Events"); await page.click("text=Suggest for the whole year"); await closeDialog();
    await go("Projects");
    await say(() => { const S = window.book; for (const p of S.data.projects) S.book.projects[p.id] = { on: true }; });
    await go("Your words"); await page.fill("textarea >> nth=0", "Tháng Giêng.");
    await go("Look at every page");
    check("the pages are whole", !(await drawn()).length, await drawn());
    const stopped = await approveAll(), said = await makePdf();
    check("the PDF is ready", said.includes("The PDF is ready") && said.includes("all fonts inside") && !said.includes("not as it should be"), said);
    console.log("     " + said.split("\n")[0], await say(() => window.book.data.projects.length), "projects,", stopped.length, "pages that could not go in", await say(() => window.book.vault.trouble.length), "files with trouble");
  },

  // A year with many photos: 400, of the size a phone makes.
  async many() {
    await begin({ prepare() {
      const folder = path.join(vault, "Life archive", "Private", "Photos"), some = execFileSync("find", [path.join(vault, "Life archive"), "-name", "*.jpg"], { encoding: "utf8" }).trim().split("\n");
      execFileSync(process.env.PILLOW_PYTHON || PYTHON, ["-c", `import sys, os\nfrom PIL import Image\nout, src = sys.argv[1], sys.argv[2:]\nfor i, s in enumerate(src[:8]):\n    m = Image.open(s).convert("RGB").resize((4000, 3000) if i % 3 else (3000, 4000))\n    m.save(os.path.join(out, f"big {i}.jpg"), quality=88)`, folder, ...some]);
      let text = "---\ntags: [life-archive]\nkind: photos\n---\n# Photos 2026-05\n";
      for (let i = 0; i < 400; i++) { if (i > 7) fs.linkSync(path.join(folder, `big ${i % 8}.jpg`), path.join(folder, `big ${i}.jpg`)); if (i % 14 === 0) text += `\n## 2026-05-${String(1 + i / 14).padStart(2, "0")}\n\n`; text += `- ${String(6 + i % 14).padStart(2, "0")}:10 [[big ${i}.jpg]]\n  ![[big ${i}.jpg|240]]\n`; }
      fs.writeFileSync(path.join(folder, "Photos 2026-05 many.md"), text + "\n%% life-archive end %%\n");
    } });
    await enter(page, "me", "vi");
    await go("Photos"); await page.click(".months >> text=May");
    check("400 photos of May are there", (await page.locator(".months button[aria-pressed=true]").innerText()).includes("40"), await page.locator(".months").innerText());
    await answerAll();
    let t = Date.now(); await go("Look at every page"); await page.waitForSelector("#approve"); const compose = Date.now() - t;
    check(`the pages are laid out in ${compose} ms`, compose < 15000 && await say(() => window.book.pages.length) > 100);
    check("the pages are whole", !(await drawn()).length, await drawn());
    await say(() => { const S = window.book; for (const p of S.pages) S.book.approved[p.mark] = p.label; });
    t = Date.now(); const said = await makePdf();
    check(`the PDF is ready after ${Math.round((Date.now() - t) / 1000)} s`, said.includes("The PDF is ready") && !said.includes("not as it should be"), said);
    console.log("     " + said.split("\n")[0]);
  },
};

const started = Date.now();
try { await PARTS[part](); } catch (e) { check("the part ran to its end", false, e.stack); try { await page.screenshot({ path: path.join(top, "wrong.png") }); } catch { /* the window is closed */ } }
await browser?.close().catch(() => {});
if (program?.exitCode === null) program.kill("SIGINT");
if (!keep && !bad) fs.rmSync(top, { recursive: true, force: true }); else console.log("kept in", top);
console.log(`${part}: ${good} good, ${bad} bad, ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(bad ? 1 : 0);
