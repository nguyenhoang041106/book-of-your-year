// Makes the pictures of the guide and the sample book, on Linux.
//   BOOK_BROWSER=/path/to/chrome PLAYWRIGHT=/folder/with/node_modules/ node lab/pictures.mjs NEW_FOLDER
import { createRequire } from "module";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)("playwright");
const HERE = path.dirname(import.meta.dirname), home = path.resolve(process.argv[2]), out = path.join(HERE, "docs", "pictures");
if (fs.existsSync(home)) throw new Error("The folder has to be a new one.");
fs.mkdirSync(home, { recursive: true });
const program = spawn("python3", ["-u", "-c", "import sys; sys.path.insert(0, sys.argv[1])\nfrom book.main import serve\nserve(sys.argv[2], 0, False)", HERE, home], { stdio: ["ignore", "pipe", "inherit"] });
const address = await new Promise(r => program.stdout.on("data", d => { const m = /http\S+/.exec(d); if (m) r(m[0]); }));
const browser = await chromium.launch({ executablePath: process.env.BOOK_BROWSER, args: (process.env.BOOK_BROWSER_MORE || "").split(" ").filter(Boolean) });
const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, deviceScaleFactor: 1.4 });
page.setDefaultTimeout(8000);
const shoot = async (name, high = 800) => { await page.setViewportSize({ width: 1240, height: high }); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, name + ".jpg"), type: "jpeg", quality: 86 }); };
const go = name => page.click(`#steps >> text=${name}`);
const close = () => page.click("dialog >> text=/^(Close|Done)$/");

async function begin(audience, other) {
  await page.goto(address);
  await page.fill("#vault", path.join(HERE, "examples", "Made-up vault"));
  await page.click("main button.main");
  await page.click('input[value="2026"]'); await page.click(`input[name=audience][value=${audience}]`); await page.click("input[value=vi]");
  if (other) await page.click(`input[name=other][value=${other}]`);
}
await begin("family");
await shoot("1-year-and-readers", 860);
await page.click("main button.main"); await page.waitForSelector("text=Line under it");
await page.fill("input[type=text] >> nth=1", "Robot, núi và mười hai tháng"); await page.fill("input[type=text] >> nth=2", "An Mẫu");
await go("Photos"); await page.click(".months >> text=July"); await page.click("text=Tick all of July");
await page.locator(".shot.on select").nth(0).selectOption("none");
await page.locator(".shot.on select").nth(1).selectOption("agreed"); await page.locator(".shot.on input[type=text]").first().fill("Lan, asked on 2 January");
await page.evaluate(() => document.activeElement.blur());
await shoot("2-photos", 900);

// Everything else is chosen at once, as a person would do it month after month.
await page.evaluate(() => {
  const S = window.book, b = S.book;
  for (const s of [...S.data.photos, ...S.data.projects.flatMap(p => p.pictures)]) if (s.kind && !s.with) b.photos[s.id] = b.photos[s.id]?.who ? b.photos[s.id] : { on: true, who: "none", names: "" };
  b.cover = S.data.photos.find(p => p.date.startsWith("2026-07") && p.w > p.h && !p.with).id;
  b.closing = "Một năm ít nói hơn và làm nhiều hơn.\n\nNăm sau: học hàn mạch cho đẹp.";
});
await go("Events"); await page.click("text=Suggest for the whole year"); await close();
await page.click(".months >> text=April");
await shoot("3-events", 760);
await go("Your words"); await page.locator("textarea").nth(2).fill("Cả tháng ở phòng thí nghiệm cùng Lan Ví Dụ.");
await go("Look at every page");
const at = await page.evaluate(() => { const S = window.book; return S.pages.findIndex(p => p.names.length); });
await page.click(`#strip button >> nth=${at}`);
await shoot("4-a-page-that-waits", 800);
await go("Your words"); await page.locator("textarea").nth(2).fill("Cả tháng ở phòng thí nghiệm. Lần đầu con robot tự chạy hết vòng.");
await go("Look at every page"); await page.click("#strip button >> nth=0");
for (let i = 0; i < 11; i++) await page.keyboard.press("a");
await page.click("#strip button >> nth=" + await page.evaluate(() => window.book.pages.findIndex(p => p.section === "2026-07" && p.shots.length > 1)));
await shoot("5-every-page", 800);
for (let i = 0; i < 90 && !await page.locator("text=Every page is decided").count(); i++) {
  if (await page.locator("#approve").isDisabled()) throw new Error(await page.locator("#side").innerText());
  await page.keyboard.press("a");
}
await go("Make the PDF"); await page.click("#make"); await page.waitForSelector("text=The PDF is ready", { timeout: 60000 });
await page.evaluate(home => { for (const e of document.querySelectorAll("#made p.soft")) e.textContent = e.textContent.replace(home, "C:\\Users\\…\\Documents\\book-of-your-year").replaceAll("/", "\\"); }, home);
await shoot("6-the-pdf", 760);

// The sample is the fuller book for the own shelf. It begins with the choices of the one before.
await begin("me", "family");
await page.click("main button.main"); await page.waitForSelector("text=Line under it");
await page.evaluate(() => { const S = window.book; for (const s of [...S.data.photos, ...S.data.projects.flatMap(p => p.pictures)]) if (s.kind) S.book.photos[s.id] = { ...S.book.photos[s.id], on: true, who: "none", names: "" }; });
await go("Events"); await page.click("text=Suggest for the whole year"); await close();
await go("Look at every page");
for (let i = 0; i < 90 && !await page.locator("text=Every page is decided").count(); i++) await page.keyboard.press("a");
await go("Make the PDF"); await page.click("#make"); await page.waitForSelector("text=The PDF is ready", { timeout: 60000 });
fs.copyFileSync(path.join(home, "My books", "Book 2026 for me, print 1.pdf"), path.join(HERE, "examples", "Sample book.pdf"));
console.log(fs.readdirSync(path.join(home, "My books")).join("\n"));
await browser.close();
program.kill("SIGINT");
