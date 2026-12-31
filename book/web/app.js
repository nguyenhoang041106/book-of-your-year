// The screens. Choices live in S.book, which is saved after every change.
import { BLEED, COLOURS, SIZES, WORDS } from "./words.js";
import { AUDIENCES, answered, kept, rule } from "./rules.js";
import { compose, el, figures, list, monthOf, number } from "./pages.js";

const KEY = new URLSearchParams(location.search).get("k") || "", $ = id => document.getElementById(id);
const S = { vault: null, data: null, book: null, view: "start", pages: null, at: 0, month: "", all: new Set() };
window.book = S;

async function api(name, body = {}) {
  let answer;
  try {
    answer = await fetch("/api/" + name, { method: "POST", headers: { "X-Key": KEY }, body: body instanceof Blob ? body : JSON.stringify(body) });
  } catch {
    throw new Error("The program has stopped. Start it again and use the page that opens.");
  }
  const said = await answer.json();
  if (!answer.ok) throw new Error(said.error);
  return said;
}

// saving
let timer, busy = Promise.resolve(), unsaved = false;
function changed() {
  S.pages = null;
  unsaved = true;
  $("saved").textContent = "Saving…";
  clearTimeout(timer);
  timer = setTimeout(save, 400);
  steps();
}
function save() {
  clearTimeout(timer);
  return busy = busy.then(async () => {
    if (!unsaved || !S.book) return;
    unsaved = false;
    try {
      S.book.saves = await api("save", S.book);
      if (!unsaved) $("saved").textContent = "Saved";
    } catch (e) {
      unsaved = true;
      $("saved").textContent = "Not saved";
      tell("Not saved", e.message);
      throw e;
    }
  }).catch(() => {});
}
addEventListener("beforeunload", e => { if (unsaved) { save(); e.preventDefault(); } });

function tell(title, text) {
  const d = $("dialog");
  d.replaceChildren(el("h2", {}, title), el("p", {}, text), el("div", { class: "bar" }, el("button", { class: "main", onclick: () => d.close() }, "Close")));
  if (!d.open) d.showModal();
}
const act = f => async (...a) => { try { await f(...a); } catch (e) { tell("That did not work", e.message); } };

// small pieces
const photoAddress = s => `/photo?id=${s.id}&v=${s.stamp}&k=${encodeURIComponent(KEY)}`;
const count = (n, one, more = one + "s") => `${n.toLocaleString("en-GB")} ${n === 1 ? one : more}`;
const monthName = m => WORDS.en.months[m.slice(5) - 1];
const day = d => WORDS.en.day(d);
const text = (value, set, props = {}) => el("input", { type: "text", value, oninput: e => { set(e.target.value); changed(); }, ...props });
const area = (value, set, props = {}) => el("textarea", { value, rows: Math.min(9, Math.max(3, Math.ceil(value.length / 85) + value.split("\n").length - 1)), oninput: e => { set(e.target.value); changed(); }, ...props });
const tick = (on, set, ...label) => el("label", { class: "tick" }, el("input", { type: "checkbox", checked: on, onchange: e => { set(e.target.checked); changed(); } }), el("span", {}, ...label));
let serial = 0;
const field = (label, control, hint) => { const id = control.id ||= "f" + ++serial; return el("div", { class: "field" }, el("label", { htmlFor: id }, label), control, hint && el("small", {}, hint)); };
const pick = (name, value, options, set) => el("div", { class: "choices", role: "radiogroup", "aria-label": name }, options.map(([v, title, more]) =>
  el("label", {}, el("input", { type: "radio", name, value: v, checked: v === value, onchange: () => set(v) }), el("span", {}, title, more && el("small", {}, more)))));
const select = (value, options, set) => el("select", { onchange: e => { set(e.target.value); changed(); } }, options.map(([v, t]) => el("option", { value: v, selected: v === value }, t)));

const shotsAll = () => [...S.data.photos, ...S.data.projects.flatMap(p => p.pictures)];
const choice = id => S.book.photos[id] ||= { on: false, who: "", names: "" };
const chosen = () => shotsAll().filter(s => S.book.photos[s.id]?.on);
const open = () => chosen().filter(s => !answered(S.book.photos[s.id]));

function pages() {
  if (!S.pages) {
    $("stage").replaceChildren();
    S.pages = compose(S.book, S.data, $("stage"));
    S.at = Math.min(S.at, S.pages.length - 1);
  }
  return S.pages;
}
const stateOf = p => S.book.out[p.mark] ? "no" : p.stops.length ? "stop" : S.book.approved[p.mark] ? "yes" : "";

// the steps on the left
const VIEWS = {
  start: ["The year", () => S.book ? `${S.book.year}, ${AUDIENCES[S.book.audience].name.toLowerCase()}` : "Choose first"],
  look: ["Title and look", () => S.book.title || "No title yet"],
  photos: ["Photos", () => { const n = open().length; return `${chosen().length} of ${shotsAll().length} in the book` + (n ? `, ${n} unanswered` : ""); }],
  events: ["Events", () => `${Object.values(S.book.items).filter(i => i.on).length} chosen`],
  projects: ["Projects", () => `${Object.values(S.book.projects).filter(p => p.on).length} of ${S.data.projects.length}`],
  words: ["Your words", () => count(Object.values(S.book.months).filter(m => m.words?.trim()).length, "month")],
  people: ["People", () => `${Object.keys(S.book.people).length} agreed`],
  pages: ["Look at every page", () => { if (!S.pages) return "Approve or leave out"; const n = S.pages.filter(p => !stateOf(p) || stateOf(p) === "stop").length; return n ? `${n} of ${S.pages.length} to decide` : "All decided"; }],
  pdf: ["Make the PDF", () => "For the printer"],
};
function steps() {
  $("steps").replaceChildren(...Object.entries(VIEWS).filter(([v]) => v === "start" || S.book).map(([v, [name, more]]) =>
    el("button", { "aria-current": v === S.view && "page", onclick: () => go(v) }, el("span", {}, name), el("small", {}, more()))));
  $("which").textContent = S.book ? `${S.book.year} for ${AUDIENCES[S.book.audience].name.toLowerCase()}` : "";
  document.documentElement.style.setProperty("--ink", COLOURS[S.book?.colour] || COLOURS.green);
}
function go(view, keep) {
  S.view = view;
  if (["pages", "people", "pdf"].includes(view)) pages();
  $("main").replaceChildren(...[SCREENS[view]()].flat(9).filter(Boolean));
  steps();
  if (view === "pages") showPage();
  if (!keep) { scrollTo(0, 0); $("main").focus({ preventScroll: true }); }
}
const again = () => { const y = scrollY; go(S.view, true); scrollTo(0, y); };

const SCREENS = { start, look, photos, events, projects, words, people, pages: review, pdf };

// 1. vault, year, audience
const pickStart = { year: "", audience: "", language: "", other: "" };
function start() {
  if (!S.vault) {
    const box = el("input", { type: "text", id: "vault", value: S.first.vault || "", spellcheck: false });
    const use = act(async path => { S.vault = await api("open", { vault: path }); go("start"); });
    return [el("h1", {}, "Which vault?"), el("p", {}, "The folder that you open in Obsidian, with the folder that the life archive importer made. The program only reads it. Your choices are kept beside this program."),
      field("Folder", box),
      el("div", { class: "bar" }, el("button", { class: "main", onclick: () => use(box.value) }, "Open"), el("button", { onclick: act(async () => { const p = await api("choose"); if (p) box.value = p; }) }, "Choose folder…")),
      S.first.found.length > 0 && [el("h2", {}, "Vaults that Obsidian knows"), el("div", { class: "bar" }, S.first.found.map(p => el("button", { onclick: () => use(p) }, p)))],
      S.first.example && [el("h2", {}, "Try it first"), el("p", {}, "A made-up year comes with the program: ", el("button", { onclick: () => use(S.first.example) }, "Open the example"))]];
  }
  const v = S.vault, years = Object.entries(v.years), c = pickStart;
  const others = v.books.filter(b => b.year === c.year && b.audience !== c.audience), there = v.books.some(b => b.year === c.year && b.audience === c.audience);
  const set = k => x => { c[k] = x; if (k !== "other") c.other = ""; again(); };
  return [el("h1", {}, "Which year, and who will see the book?"), el("p", {}, "Nothing is chosen for you here, because these two answers decide what is left out. Each year and each audience is a book of its own."),
    v.trouble.length > 0 && el("details", { class: "warn" }, el("summary", {}, `${count(v.trouble.length, "file")} could not be read or used`), el("ul", {}, v.trouble.slice(0, 50).map(t => el("li", {}, t)))),
    el("h2", {}, "Year"), years.length ? pick("year", c.year, years.map(([y, n]) => [y, y, [count(n.photos, "photo"), count(n.chats, "chat"), count(n.posts, "post"), count(n.projects, "project")].join(", ")]), set("year")) : el("p", {}, "The archive holds nothing with a date yet. Import an export or a photo folder first."),
    el("h2", {}, "Who will see it"), pick("audience", c.audience, Object.entries(AUDIENCES).map(([k, a]) => [k, a.name, a.long]), set("audience")),
    !there && [el("h2", {}, "Language of the headings in the book"), pick("language", c.language, [["vi", "Tiếng Việt", "Tháng Một, Dự án"], ["en", "English", "January, Project"]], set("language"))],
    !there && others.length > 0 && c.audience && [el("h2", {}, "Begin with"), pick("other", c.other, [["", "An empty book"], ...others.map(o => [o.audience, `The book for ${AUDIENCES[o.audience].name.toLowerCase()}`, "Your choices and words come along. Agreements and approvals do not."])], set("other"))],
    el("div", { class: "bar" }, el("button", { class: "main", disabled: !c.year || !c.audience || !there && !c.language, onclick: act(enter) }, there ? "Go on with this book" : "Start this book"),
      el("button", { class: "quiet", onclick: act(async () => { await save(); S.vault = S.book = S.data = null; go("start"); }) }, "Another vault"))];
}
async function enter() {
  await save();
  const c = pickStart, there = await api("book", c);
  S.book = there || await api("new", { ...c, other: c.other || null });
  S.data = await api("year", { year: c.year });
  if (!there) S.vault.books.push({ year: c.year, audience: c.audience });
  S.pages = null; S.month = ""; S.at = 0; S.all.clear();
  $("saved").textContent = "";
  go("look");
}

// 2. title and look
function look() {
  const b = S.book, set = k => x => { b[k] = x; };
  const names = { photos: "Photos", chats: "Conversations with an AI", days: "Days with a question", posts: "Posts", messages: "Messages with friends (only how many)", projects: "Projects", steps: "Steps written down", "chart photos": "Photos in each month", "chart chats": "Conversations in each month", topics: "What the questions were about" };
  const has = { ...figures(S.data, b), "chart photos": 1, "chart chats": S.data.chats.length, topics: S.data.chats.some(c => c.topics.length) };
  return [el("h1", {}, "Title and look"),
    field("Title", text(b.title, set("title"), { placeholder: WORDS[b.language].title })), field("Line under it", text(b.subtitle, set("subtitle"))), field("Your name", text(b.name, set("name"), { autocomplete: "off" })),
    el("div", { class: "field" }, el("span", { class: "name" }, "Cover photo"), el("div", {}, b.cover ? ["Chosen. ", el("button", { onclick: () => { b.cover = ""; changed(); again(); } }, "Take it off")] : "None yet. Click a photo on the Photos screen to use it for the cover.")),
    field("Page size", select(b.size, [["A5", "A5, 148 x 210 mm (a paperback)"], ["A4", "A4, 210 x 297 mm"], ["square", "Square, 210 x 210 mm (photo books)"]], set("size")), "Another size starts the look at every page again."),
    field("Colour", select(b.colour, [["green", "Green"], ["blue", "Blue"], ["red", "Brick red"], ["ochre", "Ochre"]], x => { b.colour = x; steps(); })),
    field("Photos on a page", select(String(b.each), [["1", "One"], ["2", "At most two"], ["3", "At most three"], ["4", "At most four"]], x => { b.each = +x; })),
    field("Language of the headings", select(b.language, [["vi", "Tiếng Việt"], ["en", "English"]], set("language"))),
    el("h2", {}, "For the printer"), tick(b.bleed, set("bleed"), `Add ${BLEED} mm on every side for cutting. Ask the print shop: some want it, some do not.`), tick(b.fours, set("fours"), "Fill up with empty pages to a multiple of 4. A stapled booklet needs that."),
    el("h2", {}, "The year in numbers"), Object.entries(names).filter(([k]) => has[k]).map(([k, n]) => tick(b.numbers[k] !== false, on => { b.numbers[k] = on; }, n))];
}

// 3. photos
function monthBar(counts, extra) {
  return el("div", { class: "months" }, Object.entries(counts).sort().map(([m, n]) => el("button", { "aria-pressed": m === S.month, onclick: () => { S.month = m; again(); } }, m ? monthName(m) : "No date", " ", el("small", {}, n))), extra);
}
function setPhoto(ids, change) {
  for (const id of ids) Object.assign(choice(id), change);
  changed();
}
function tile(s) {
  const c = S.book.photos[s.id] || {}, set = change => { setPhoto([s.id], change); again(); };
  return el("div", { class: "shot" + (c.on ? " on" : ""), "data-id": s.id },
    el("button", { class: "see", title: s.name, onclick: () => s.kind && detail(s) }, s.kind ? el("img", { src: photoAddress(s), loading: "lazy", decoding: "async", alt: s.name }) : el("span", {}, s.why || "This picture cannot be shown.")),
    el("div", { class: "say" }, el("label", { class: "tick" }, el("input", { type: "checkbox", checked: !!c.on, disabled: !s.kind, onchange: e => set({ on: e.target.checked }) }), el("span", {}, s.date ? day(s.date) : "No date", s.caption && `, ${s.caption}`)),
      s.with && el("span", { class: "from" }, `${s.how === "sent" ? "Sent by you to" : "From the conversation with"} ${s.with}. ${s.how === "sent" ? "" : "Probably theirs."}`),
      c.on && [el("select", { "aria-label": "Who else is in this photo, or took it?", onchange: e => set({ who: e.target.value }) }, [["", "Who else is in it, or took it?"], ["none", "Nobody else"], ["agreed", "Others, and they agreed"]].map(([v, t]) => el("option", { value: v, selected: v === (c.who || "") }, t))),
        c.who === "agreed" && el("input", { type: "text", value: c.names || "", placeholder: "Who agreed", "aria-label": "Who agreed", oninput: e => setPhoto([s.id], { names: e.target.value }) })]));
}
function photos() {
  const d = S.data, counts = {};
  for (const s of d.photos) { const m = s.date.slice(0, 7); counts[m] = (counts[m] || 0) + 1; }
  if (!(S.month in counts)) S.month = Object.keys(counts).sort().find(Boolean) ?? "";
  const here = d.photos.filter(s => s.date.slice(0, 7) === S.month), usable = here.filter(s => s.kind && !s.with), ask = open().filter(s => !s.with);
  const names = el("input", { type: "text", placeholder: "Who agreed", "aria-label": "Who agreed" });
  return [el("h1", {}, "Photos"), el("p", {}, "Tick the photos for the book. Each one needs an answer: who else is in it, or took it? Without an answer it stays out. The names that you write here are kept with your choices and are not printed."),
    d.photos.length ? [monthBar(counts),
      el("div", { class: "bar" }, el("button", { disabled: usable.every(s => S.book.photos[s.id]?.on), onclick: () => { setPhoto(usable.map(s => s.id), { on: true }); again(); } }, S.month ? `Tick all of ${monthName(S.month)}` : "Tick all of these"),
        el("button", { disabled: !here.some(s => S.book.photos[s.id]?.on), onclick: () => { setPhoto(here.map(s => s.id), { on: false }); again(); } }, "Untick them")),
      ask.length > 1 && el("div", { class: "warn" }, el("p", {}, `${ask.length} ticked photos have no answer yet. One answer for all of them:`), el("div", { class: "bar" },
        el("button", { onclick: () => { setPhoto(ask.map(s => s.id), { who: "none" }); again(); } }, `Nobody else is in these ${ask.length}`), names,
        el("button", { onclick: () => { if (names.value.trim().length < 2) return names.focus(); setPhoto(ask.map(s => s.id), { who: "agreed", names: names.value.trim() }); again(); } }, "These people agreed to all"))),
      el("div", { class: "grid" }, here.map(tile))] : el("p", {}, "The archive holds no photos of this year. Import your photo folder with the life archive importer.")];
}
function detail(s) {
  const d = $("dialog"), c = choice(s.id), set = change => { setPhoto([s.id], change); };
  const isCover = S.book.cover === s.id;
  d.replaceChildren(...[el("h2", {}, s.name), el("img", { class: "big", src: photoAddress(s), alt: s.name }),
    field("Words under it", text(c.caption ?? s.caption, x => { choice(s.id).caption = x; })),
    !s.date && s.how !== "project" && field("Month", select(c.month || "", [["", "Not in any month"], ...WORDS.en.months.map((n, i) => [`${S.book.year}-${String(i + 1).padStart(2, "0")}`, n])], x => set({ month: x })), "This photo has no date. Without a month it can only be on the cover."),
    tick(!!c.own, x => { choice(s.id).own = x; }, "On a page of its own"),
    tick(isCover, x => { S.book.cover = x ? s.id : ""; if (x) set({ on: true }); }, "On the cover"),
    tick(c.inside !== false, x => { choice(s.id).inside = x; }, "Inside the book"),
    el("p", { class: "soft" }, `${s.w} x ${s.h} pixels. Sharp up to ${Math.floor(Math.max(s.w, s.h) / 300 * 2.54)} cm on its long side.`),
    el("div", { class: "bar" }, el("button", { class: "main", onclick: () => d.close() }, "Done"))].filter(Boolean));
  d.onclose = () => { d.onclose = null; if (!c.on && (c.own || S.book.cover === s.id)) set({ on: true }); again(); };
  d.showModal();
}

// 4. events
function allEvents(m) {
  const d = S.data, inside = x => x.date.startsWith(m);
  return {
    posts: d.posts.filter(inside).map(x => ({ ...x, kind: "Post", what: "posts", first: "" })),
    projects: d.projects.flatMap(p => p.lines.filter(inside).map(l => ({ ...l, id: "m-" + l.id, kind: p.name, what: "projects", first: p.name }))),
    chats: d.chats.filter(inside).map(x => ({ ...x, kind: `${x.from}, ${count(x.messages, "message")}`, what: "chats", first: x.title, text: x.opening })).sort((a, b) => b.messages - a.messages),
  };
}
function suggest() {
  const b = S.book;
  let n = 0;
  for (let i = 1; i <= 12; i++) {
    const e = allEvents(`${b.year}-${String(i).padStart(2, "0")}`);
    for (const x of [...(rule(b.audience, "posts") === "suggest" ? e.posts.slice(0, 2) : []), ...(rule(b.audience, "chats") === "suggest" ? e.chats.filter(c => c.messages > 2).slice(0, 2) : [])])
      if (!b.items[x.id]) { b.items[x.id] = { on: true }; n++; }
  }
  for (const p of S.data.projects) if (!b.projects[p.id]) { b.projects[p.id] = { on: true }; n++; }
  if (rule(b.audience, "own") === "suggest") for (const o of S.data.own) if (o.where === "month" && !b.months[o.month]?.words) { b.months[o.month] = { words: o.text }; n++; }
  changed();
  again();
  tell("Suggested", n ? `${count(n, "thing")} ticked: your posts, ${rule(b.audience, "chats") === "suggest" ? "your longest conversations with an AI, " : ""}your projects. Untick what you do not want.` : "There is nothing more to suggest. Things that you ticked or unticked yourself stay as they are.");
}
function events() {
  const b = S.book, counts = {};
  for (let i = 1; i <= 12; i++) { const m = `${b.year}-${String(i).padStart(2, "0")}`, n = Object.values(allEvents(m)).flat().length; if (n) counts[m] = n; }
  if (!counts[S.month]) S.month = Object.keys(counts)[0] ?? "";
  const e = S.month ? allEvents(S.month) : { posts: [], projects: [], chats: [] }, all = S.all.has(S.month), chats = all ? e.chats : e.chats.filter((c, i) => i < 12 || b.items[c.id]?.on);
  const group = (title, items, note) => items.length > 0 && [el("h2", {}, title), note && el("p", { class: "soft" }, note), el("div", { class: "events" }, items.map(row))];
  function row(x) {
    const c = b.items[x.id], on = !!c?.on;
    return el("div", { "data-id": x.id }, el("label", { class: "head" }, el("input", { type: "checkbox", checked: on, onchange: ev => { b.items[x.id] = { ...c, on: ev.target.checked }; changed(); again(); } }), el("time", {}, day(x.date)), el("span", {}, x.what === "chats" ? x.title : x.text), el("em", {}, x.kind)),
      on && el("div", { class: "edit" }, text(c.title ?? x.first, v => { b.items[x.id].title = v; }, { "aria-label": "Heading", placeholder: "Heading, if you want one" }), area(c.text ?? x.text, v => { b.items[x.id].text = v; }, { "aria-label": "Text" })));
  }
  return [el("h1", {}, "Events"), el("p", {}, "Tick what belongs in the months, and change the words as you like. Private messages with other people are not in this list and are never read for the book. Answers from an AI are not in it either."),
    el("div", { class: "bar" }, el("button", { class: "main", onclick: suggest }, "Suggest for the whole year")),
    S.month ? [monthBar(counts), group("Your posts", e.posts), group("Steps in your projects", e.projects, "They are also on the page of the project, when it has one."),
      group("Conversations with an AI", chats, (b.audience === "me" ? "" : "Not suggested by itself for these readers. ") + "The longest first. The text is what you asked."),
      e.chats.length > chats.length && el("div", { class: "bar" }, el("button", { onclick: () => { S.all.add(S.month); again(); } }, `Show all ${e.chats.length} conversations`))] : el("p", {}, "The archive holds no posts, conversations or project steps of this year.")];
}

// 5. projects
function projects() {
  const b = S.book;
  return [el("h1", {}, "Projects"), el("p", {}, "Each ticked project gets a page with what it is and the dated lines of the year from its note."),
    !S.data.projects.length && el("p", {}, "No project note of this year was found. A project note has the property status and the tag project, or the property type: project."),
    S.data.projects.map(p => {
      const c = b.projects[p.id], on = !!c?.on;
      const set = change => { b.projects[p.id] = { ...b.projects[p.id], ...change }; };
      return el("div", { class: "panel" + (on ? "" : " off"), "data-id": p.id }, tick(on, x => { set({ on: x }); setTimeout(again); }, el("strong", {}, p.name)),
        on && [el("div", { class: "bar" }), field("Name", text(c.name ?? p.name, x => set({ name: x }))), field("What it is", area(c.text ?? p.about, x => set({ text: x }))),
          p.lines.map(l => { const has = c.lines?.[l.id] !== false; return el("div", { class: "field" }, tick(has, x => { set({ lines: { ...b.projects[p.id].lines, [l.id]: x } }); setTimeout(again); }, day(l.date)), has ? area(c.words?.[l.id] ?? l.text, x => set({ words: { ...b.projects[p.id].words, [l.id]: x } }), { rows: 2, "aria-label": `Text of ${day(l.date)}` }) : el("span", { class: "soft" }, l.text)); }),
          p.pictures.length > 0 && el("div", { class: "grid" }, p.pictures.map(tile))]);
    })];
}

// 6. own words
function words() {
  const b = S.book, use = rule(b.audience, "own");
  return [el("h1", {}, "Your words"), el("p", {}, "Write a few lines for any month. A month with no words, events or photos has no page."),
    WORDS.en.months.map((n, i) => {
      const m = `${b.year}-${String(i + 1).padStart(2, "0")}`, own = S.data.own.filter(o => o.month === m), box = area(b.months[m]?.words || "", x => { b.months[m] = { words: x }; }, { rows: 3 });
      return [field(n, box), own.length > 0 && el("div", { class: "field" }, el("span"), el("details", {}, el("summary", {}, `${count(own.length, "own note")} in the archive${use === "offer" ? ", written for yourself" : ""}`),
        own.map(o => el("div", { class: "bar" }, el("span", {}, o.title && el("strong", {}, o.title + ": "), o.text), el("button", { onclick: () => { b.months[m] = { words: [box.value.trim(), o.text].filter(Boolean).join("\n\n") }; changed(); again(); } }, "Use it")))))];
    }), el("h2", {}, "At the end"), field("Closing words", area(b.closing, x => { b.closing = x; }, { rows: 5 }))];
}

// 7. people
function people() {
  const b = S.book, on = {};
  for (const p of S.pages) for (const n of p.names) (on[n] ||= []).push(p.label);
  const names = Object.keys(S.data.names).sort((a, c) => !!on[c] - !!on[a] || a.localeCompare(c));
  const shots = chosen().filter(s => answered(b.photos[s.id]) && b.photos[s.id].who === "agreed");
  return [el("h1", {}, "People"), el("p", {}, b.audience === "me" ? "This book is only for you, so a name on a page is only pointed out. For other readers a full name stops the page until that person has agreed." : "A page with the full name of somebody from your conversations cannot be approved until that person has agreed. Ask them first, then tick the name. Otherwise change the words on the page."),
    el("p", { class: "soft" }, "The program knows the names in your archive. It cannot know a nickname, or somebody who is only in a photo. Look for those yourself."),
    names.length ? el("div", { class: "events" }, names.map(n => el("div", {}, tick(!!b.people[n], x => { if (x) b.people[n] = true; else delete b.people[n]; setTimeout(() => go("people", true)); }, el("strong", {}, n), S.data.names[n] === "group" ? " (group)" : "", " agreed to be named in this book", on[n] && el("small", { class: "from" }, ` · now on: ${[...new Set(on[n])].join(", ")}`))))) : el("p", {}, "The archive holds no conversations with people."),
    el("h2", {}, "Photos with others"), shots.length ? el("ul", {}, shots.map(s => el("li", {}, `${s.date ? day(s.date) : "No date"}, ${s.name}: ${b.photos[s.id].names}`))) : el("p", { class: "soft" }, "None of the chosen photos is marked as showing others.")];
}

// 8. look at every page
function review() {
  return [el("h1", {}, "Look at every page"), el("div", { class: "strip", id: "strip" }), el("div", { class: "review" }, el("div", { id: "sheet" }), el("div", { class: "side", id: "side" }))];
}
function strip() {
  $("strip").replaceChildren(...S.pages.map((p, i) => {
    const s = stateOf(p), mark = { yes: "✓", no: "–", stop: "!", "": "" }[s], word = { yes: "approved", no: "left out", stop: "cannot go in yet", "": "to decide" }[s];
    return el("button", { class: s, "aria-current": i === S.at && "true", title: `${p.label}: ${word}`, "aria-label": `Page ${i + 1}, ${p.label}, ${word}`, onclick: () => { S.at = i; showPage(); } }, el("i", {}, mark), String(i + 1));
  }));
}
function showPage() {
  const all = S.pages, p = all[S.at], b = S.book, state = stateOf(p), [pw, ph] = SIZES[b.size], more = b.bleed ? 2 * BLEED : 0, mm = 96 / 25.4;
  strip();
  steps();
  const copy = p.el.cloneNode(true), high = Math.max(420, innerHeight - $("sheet").getBoundingClientRect().top - scrollY - 18), scale = Math.min(high / ((ph + more) * mm), ($("sheet").clientWidth - 4) / ((pw + more) * mm));
  number(all.map(x => x === p ? copy : x));
  for (const img of copy.querySelectorAll("img")) { const s = p.shots.find(x => x.id === img.dataset.p); img.src = photoAddress({ id: s.id, stamp: img.dataset.v }); }
  copy.style.transform = `scale(${scale})`;
  const px = x => x * mm * scale + "px";
  $("sheet").replaceChildren(el("div", { class: "sheet", style: { width: px(pw + more), height: px(ph + more) } }, copy, b.bleed && el("div", { class: "trim", title: "Cut here", style: { left: px(BLEED), top: px(BLEED), width: px(pw), height: px(ph) } })));
  const left = all.filter(x => ["", "stop"].includes(stateOf(x))).length;
  const change = { cover: "look", numbers: "look", projects: "projects", closing: "words" }[p.section];
  $("side").replaceChildren(...[
    el("p", { class: "state", role: "status" }, `Page ${S.at + 1} of ${all.length}, ${p.label}: ${{ yes: "approved", no: "left out", stop: "cannot go in yet", "": "yours to decide" }[state]}`),
    p.stops.length > 0 && el("div", { class: "warn" }, el("ul", {}, p.stops.map(t => el("li", {}, t))), p.names.length > 0 && el("button", { onclick: () => go("people") }, "Open People")),
    p.hints.length > 0 && el("ul", { class: "soft" }, p.hints.map(t => el("li", {}, t))),
    el("div", { class: "decide" }, el("button", { class: "main", id: "approve", disabled: p.stops.length > 0, onclick: () => decide("yes") }, state === "yes" ? "Approved ✓" : "Approve"), el("button", { id: "leave", onclick: () => decide("no") }, state === "no" ? "Take it back in" : "Leave out")),
    el("div", { class: "bar" }, el("button", { onclick: () => turn(-1), disabled: S.at === 0 }, "Back"), el("button", { onclick: () => turn(1), disabled: S.at === all.length - 1 }, "Next"),
      left > 0 && el("button", { onclick: () => { S.at = undecided(S.at); showPage(); } }, "Next to decide")),
    el("div", { class: "bar" }, change ? el("button", { onclick: () => go(change) }, "Change this page") : p.section.startsWith(b.year) && [["photos", "Photos"], ["events", "Events"], ["words", "Words"]].map(([v, t]) => el("button", { onclick: () => { S.month = p.section; go(v); } }, `${t} of this month`))),
    el("p", { class: "soft" }, left ? `${count(left, "page")} to decide. A page that changes afterwards has to be approved again.` : "Every page is decided."),
    !left && el("button", { class: "main", onclick: () => go("pdf") }, "Go on to the PDF"),
    el("p", { class: "soft" }, el("small", {}, "Keys: A approves, L leaves out, the arrows turn the page."))].flat().filter(Boolean));
}
const undecided = from => { const n = S.pages.length; for (let i = 1; i <= n; i++) if (["", "stop"].includes(stateOf(S.pages[(from + i) % n]))) return (from + i) % n; return from; };
function turn(by) { S.at = Math.max(0, Math.min(S.pages.length - 1, S.at + by)); showPage(); }
function decide(what) {
  const p = S.pages[S.at], b = S.book, had = stateOf(p);
  if (what === "yes") {
    if (p.stops.length) return;
    delete b.out[p.mark];
    if (had === "yes") delete b.approved[p.mark]; else b.approved[p.mark] = p.label;
  } else {
    delete b.approved[p.mark];
    if (had === "no") delete b.out[p.mark]; else b.out[p.mark] = p.label;
  }
  const keep = S.pages;
  changed();
  S.pages = keep;  // the pages are the same, only the answer is new
  if (stateOf(p)) S.at = undecided(S.at);
  showPage();
}
addEventListener("keydown", e => {
  if (S.view !== "pages" || $("dialog").open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches("input, textarea, select")) return;
  const f = { a: () => decide("yes"), l: () => decide("no"), ArrowRight: () => turn(1), ArrowLeft: () => turn(-1) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (f && !(e.repeat && e.key.length === 1)) { e.preventDefault(); f(); }
});
addEventListener("resize", () => { if (S.view === "pages") showPage(); });

// 9. the PDF
export function leftOut() {
  const b = S.book, d = S.data, all = shotsAll(), off = all.filter(s => s.kind && !b.photos[s.id]?.on), out = S.pages.filter(p => stateOf(p) === "no");
  const messages = Object.values(d.talks).reduce((x, y) => x + y, 0), chats = d.chats.filter(c => !b.items[c.id]?.on).length, posts = d.posts.filter(p => !b.items[p.id]?.on).length;
  const lines = [], add = (yes, t) => yes && lines.push(t);
  add(true, messages ? `The words of all ${messages.toLocaleString("en-GB")} private messages of the year. They were not read for the book.${rule(b.audience, "messages") && figures(d, b).messages && b.numbers.messages !== false ? " Only their number is in it." : " Their number is not in it either."}` : "Private messages: the archive holds none of this year.");
  add(d.chats.length, "Every answer of an AI. Only your own questions can be in the book.");
  add(off.length, `${count(off.length, "photo")} that you did not tick.`);
  add(open().length, `${count(open().length, "ticked photo")} without an answer to who else is in it: ${open().map(s => s.name).join(", ")}.`);
  const lost = chosen().filter(s => answered(b.photos[s.id]) && !s.date && !b.photos[s.id].month && s.how !== "project" && b.cover !== s.id);
  add(lost.length, `${count(lost.length, "ticked photo")} without a date and without a month: ${lost.map(s => s.name).join(", ")}.`);
  const cannot = all.filter(s => !s.kind);
  add(cannot.length, `${count(cannot.length, "picture")} that cannot be shown: ${cannot.slice(0, 20).map(s => `${s.name} (${s.why})`).join(", ")}${cannot.length > 20 ? " and more" : ""}.`);
  add(d.videos, `${count(d.videos, "video")}.`);
  add(chats, `${count(chats, "conversation")} with an AI that you did not tick.`);
  add(posts, `${count(posts, "post")} that you did not tick.`);
  const quiet = [...new Set(d.chats.flatMap(c => c.topics).filter(t => kept(b.audience, t)))];
  add(quiet.length, `${list(quiet)} as a topic in the figures, because others will see the book.`);
  const no = d.projects.filter(p => !b.projects[p.id]?.on);
  add(no.length, `The ${no.length === 1 ? "project" : "projects"} ${list(no.map(p => p.name)) || ""}.`);
  add(out.length, `${count(out.length, "page")} that you left out: ${out.map(p => p.label).join(", ")}.`);
  const empty = WORDS.en.months.filter((_, i) => !S.pages.some(p => p.section === `${b.year}-${String(i + 1).padStart(2, "0")}`));
  add(empty.length, `${count(empty.length, "month")} with nothing chosen: ${empty.join(", ")}.`);
  return lines;
}
function pdf() {
  const all = S.pages, waiting = all.filter(p => ["", "stop"].includes(stateOf(p))), go1 = all.filter(p => stateOf(p) === "yes");
  const agreed = Object.keys(S.book.people), others = chosen().filter(s => answered(S.book.photos[s.id]) && S.book.photos[s.id].who === "agreed").length;
  return [el("h1", {}, "Make the PDF"),
    waiting.length ? el("div", { class: "warn" }, el("p", {}, `${count(waiting.length, "page")} still ${waiting.length === 1 ? "needs" : "need"} your answer. Only pages that you approved go into the book.`), el("button", { onclick: () => { S.at = all.indexOf(waiting[0]); go("pages"); } }, "Show the next one"))
      : el("p", {}, `${count(go1.length, "approved page")}. ${S.book.fours ? "Empty pages are added before the back page until the number can be divided by 4." : ""}`),
    el("div", { class: "bar" }, el("button", { class: "main", id: "make", disabled: waiting.length > 0 || !go1.length, onclick: make }, "Make the PDF")), el("div", { id: "made" }),
    el("h2", {}, "What stays out"), el("p", { class: "soft" }, "The same list is saved as a text file beside the PDF."), el("ul", { class: "out" }, leftOut().map(t => el("li", {}, t))),
    el("h2", {}, "Other people in it"), el("p", {}, `${agreed.length ? `Named: ${list(agreed)}.` : "Nobody is marked as agreed to be named."} ${others ? `${count(others, "photo")} with others who agreed.` : "No photo is marked as showing others."}`)];
}

async function smaller(shot, px) {
  const answer = await fetch(photoAddress(shot)), whole = answer.ok && await createImageBitmap(await answer.blob()).catch(() => null);
  if (!whole) throw new Error(`${shot.name} can no longer be read. Go to the Photos screen, untick it, and look at its page again.`);
  const c = el("canvas", { width: px, height: Math.max(1, Math.round(px * whole.height / whole.width)) }), g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(whole, 0, 0, c.width, c.height);
  whole.close();  // a big photo takes 50 MB while it is open
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error(`${shot.name} could not be prepared.`)), "image/jpeg", .9));
}
async function make() {
  const box = $("made"), bar = el("progress", { max: 1, value: 0 }), say = el("p", { role: "status" }, "Preparing the photos…");
  $("make").disabled = true;
  box.replaceChildren(say, bar);
  let address = "";
  try {
    await save();
    const b = S.book, use = S.pages.filter(p => stateOf(p) === "yes").map(p => ({ ...p, el: p.el.cloneNode(true) })), byId = new Map(shotsAll().map(s => [s.id, s]));
    if (b.fours) {
      const back = use.at(-1).kind === "back" ? 1 : 0;
      while (use.length % 4) { const e = use[0].el.cloneNode(false); e.className = `page blank ${b.size}`; use.splice(use.length - back, 0, { el: e, shots: [] }); }
    }
    number(use);
    const need = new Map(), html = use.map(p => {
      let i = 0;
      return p.el.outerHTML.replace(/(<img [^>]*?)data-p="([a-z0-9-]+)" data-v="[^"]*"/g, (_, before, id) => {
        const s = p.shots[i++], px = Math.min(s.natural, Math.ceil(s.w / 25.4 * 300)), name = `${id}-${px}`;
        need.set(name, [byId.get(id), px]);
        return `${before}src="made:${name}"`;
      });
    });
    address = await api("begin", { book: { year: b.year, audience: b.audience, language: b.language, size: b.size, bleed: b.bleed }, pages: html, title: `${b.title.trim() || WORDS[b.language].title} ${b.year}` });
    let n = 0;
    const waiting = [...need], work = async () => {
      for (let one; one = waiting.shift();) {
        const [name, [shot, px]] = one;
        try { await api(`picture?id=${name}`, await smaller(shot, px)); } catch (e) { waiting.length = 0; throw e; }
        bar.value = ++n / (need.size + 1);
        say.textContent = `Preparing the photos: ${n} of ${need.size}`;
      }
    };
    await Promise.all([work(), work(), work()]);  // three at a time
    say.textContent = "The browser is making the PDF…";
    bar.removeAttribute("value");
    const left = [`What was left out of the book ${b.year} for ${AUDIENCES[b.audience].name.toLowerCase()}`, "", ...leftOut().map(t => "- " + t), ""].join("\n");
    const r = await api("print", { left });
    box.replaceChildren(...[r.wrong.length > 0 && el("div", { class: "warn" }, el("p", {}, "The PDF is there, but something is not as it should be:"), el("ul", {}, r.wrong.map(t => el("li", {}, t)))),
      el("p", {}, el("strong", {}, "The PDF is ready. "), `${count(r.pages, "page")}, ${r.sizes.map(s => s.join(" x ")).join(", ")} mm, ${(r.bytes / 1e6).toFixed(1)} MB, ${r.inside ? "all fonts inside" : "fonts missing"}.`), el("p", { class: "soft" }, r.file),
      el("div", { class: "bar" }, el("button", { class: "main", onclick: act(() => api("show", { file: r.file })) }, "Open the PDF"), el("button", { onclick: act(() => api("show", { file: r.file, folder: true })) }, "Show it in its folder"))].filter(Boolean));
  } catch (e) {
    box.replaceChildren(el("div", { class: "warn" }, el("p", {}, e.message), address && el("p", {}, "You can also do it by hand: ", el("a", { href: address, target: "_blank" }, "open the pages"), ", press Ctrl+P, choose Save as PDF, margins None, background graphics on.")));
  }
  $("make").disabled = false;
}

$("stop").onclick = act(async () => { await save(); await api("stop"); unsaved = false; document.body.replaceChildren(el("main", {}, el("h1", {}, "Stopped"), el("p", {}, "You can close this page."))); });
(async () => {
  try {
    await Promise.all(["400 12px Literata", "600 12px Literata", "italic 12px Literata", "12px 'Literata Display'", "400 12px 'Be Vietnam Pro'", "600 12px 'Be Vietnam Pro'"].map(f => document.fonts.load(f, "aạ")));
    S.first = await api("start");
    go("start");
  } catch (e) {
    $("main").replaceChildren(el("h1", {}, "The page cannot reach the program"), el("p", {}, e.message));
  }
})();
