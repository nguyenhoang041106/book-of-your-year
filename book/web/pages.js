// Turns the choices into pages. The same function draws what is approved and what is printed.
import { BLEED, COLOURS, SIZES, WORDS } from "./words.js";
import { answered, kept, namesOn, rule } from "./rules.js";

export function el(tag, props = {}, ...inside) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k.startsWith("on")) e[k.toLowerCase()] = v;
    else if (k in e && k !== "list" && k !== "form") e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...inside.flat(9).filter(x => x !== null && x !== undefined && x !== false));
  return e;
}

export const mark = s => {  // a short name for the exact content of a page
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
  b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};

export const monthOf = (shot, chosen) => shot.date ? shot.date.slice(0, 7) : chosen?.month || "";
const byDate = (a, b) => (a.date + (a.time || "~")).localeCompare(b.date + (b.time || "~"));

// The pictures of a page in rows, in their order, nothing cut off. Tries every way to break the rows and keeps the one that fills most.
export function rows(shots, w, h, gap, line) {
  let best = null;
  const n = shots.length;
  for (let cuts = 0; cuts < 1 << n - 1; cuts++) {
    const all = [[]];
    shots.forEach((s, i) => { all.at(-1).push(s); if (cuts >> i & 1 && i < n - 1) all.push([]); });
    if (all.some(r => r.length > 3)) continue;
    const high = all.map(r => (w - gap * (r.length - 1)) / r.reduce((sum, s) => sum + s.w / s.h, 0));
    const room = h - all.length * line - (all.length - 1) * gap, need = high.reduce((a, b) => a + b, 0);
    if (room <= 0) continue;
    const scale = Math.min(1, room / need);
    const areas = all.flatMap((r, i) => r.map(s => (high[i] * scale) ** 2 * s.w / s.h));
    const score = areas.reduce((a, b) => a + b, 0) * (.6 + .4 * Math.min(...areas) / Math.max(...areas));
    if (!best || score > best.score) best = { score, rows: all.map((r, i) => ({ shots: r, high: high[i] * scale, wide: r.map(s => high[i] * scale * s.w / s.h) })) };
  }
  return best?.rows;
}

// How many of the next photos go on one page: as many as allowed, as long as they fill more than half of it.
export function together(shots, most, w, h, gap, line) {
  let best = 1, share = 0;
  for (let n = Math.min(most, shots.length); n > 0; n--) {
    const now = rows(shots.slice(0, n), w, h, gap, line).flatMap(r => r.wide.map(x => x * r.high)).reduce((a, b) => a + b, 0) / (w * h);
    if (now > .53) return n;
    if (now > share + .02) [best, share] = [n, now];
  }
  return best;
}

export function figures(data, book) {
  const steps = data.projects.reduce((n, p) => n + p.lines.length, 0);
  const all = {
    photos: data.photos.filter(p => p.date).length, chats: data.chats.length, days: new Set(data.chats.map(c => c.date)).size, posts: data.posts.length,
    messages: rule(book.audience, "messages") ? Object.values(data.talks).reduce((a, b) => a + b, 0) : 0, projects: data.projects.length, steps,
  };
  return Object.fromEntries(Object.entries(all).filter(([, n]) => n > 0));
}

export function compose(book, data, where) {
  const words = WORDS[book.language], [pw, ph, scale] = SIZES[book.size], b = book.bleed ? BLEED : 0;
  const u = scale, W = pw - 31 * u, H = ph - 36 * u;
  const pages = [], shotsById = new Map([...data.photos, ...data.projects.flatMap(p => p.pictures)].map(s => [s.id, s]));
  const ready = id => {
    const s = shotsById.get(id), c = book.photos[id];
    return s?.kind && c?.on && answered(c) ? { ...s, caption: c.caption ?? s.caption, own: c.own } : null;
  };

  function page(kind, label, section, foot = "") {
    const box = el("div", { class: "box" });
    const root = el("section", { class: `page ${kind} ${book.size}`, style: { "--u": `${u}mm`, "--w": `${pw}mm`, "--h": `${ph}mm`, "--b": `${b}mm`, "--ink": COLOURS[book.colour] } },
      box, el("footer", { class: "foot" }, el("span", { class: "running" }, foot), el("span", { class: "no" })));
    where.append(root);
    const p = { kind, label, section, el: root, box, stops: [], hints: [], soft: [], shots: [] };
    pages.push(p);
    return p;
  }
  const fits = p => p.box.scrollHeight <= p.box.clientHeight + 1;
  const used = p => p.box.lastElementChild ? (p.box.lastElementChild.getBoundingClientRect().bottom - p.box.getBoundingClientRect().top) / (p.box.getBoundingClientRect().height || 1) * H : 0;

  // Puts blocks on pages one after the other. A long text runs on over the page, everything else moves to the next one.
  function flow(p, blocks, next) {
    for (const block of blocks) {
      let e = block.make(block.text), first = true, text = block.text;
      p.box.append(e);
      while (!fits(p)) {
        const alone = p.box.children.length === 1;
        const pieces = text ? text.split(/(?<=\s)/) : [];
        let low = 0, high = pieces.length - 1;
        while (low < high) {
          const mid = low + high + 1 >> 1;
          const probe = block.make(pieces.slice(0, mid).join(""), !first);
          e.replaceWith(probe);
          e = probe;
          if (fits(p)) low = mid; else high = mid - 1;
        }
        if (low > 0 && (alone || pieces.slice(0, low).join("").length > 160 && pieces.slice(low).join("").length > 60)) {
          const kept = block.make(pieces.slice(0, low).join("").trimEnd(), !first);
          e.replaceWith(kept);
          text = pieces.slice(low).join("");
          first = false;
        } else if (alone) {
          const whole = block.make(text, !first);
          e.replaceWith(whole);
          if (!fits(p)) p.stops.push("The text does not fit on the page. Make it shorter.");
          break;
        } else {
          e.remove();
        }
        p = next();
        e = block.make(text, !first);
        p.box.append(e);
      }
    }
    return p;
  }

  function picture(p, shot, w, h, full = false) {
    const x = Math.round(w * 100) / 100, y = Math.round(h * 100) / 100;
    const dots = Math.min(shot.w / w, shot.h / h) * 25.4;
    p.shots.push({ id: shot.id, w: full ? Math.max(w, h * shot.w / shot.h) : w, natural: shot.w });
    if (dots < 150) p.soft.push(`${shot.name} is small and will look soft in print (${Math.round(dots)} dots per inch, 300 is sharp, 150 is fair).`);
    return el("img", { class: full ? "full" : "", "data-p": shot.id, "data-v": shot.stamp, alt: "", ...(full ? {} : { style: { width: `${x}mm`, height: `${y}mm` } }) });
  }
  const under = (shot, small) => {
    const say = [shot.date ? words.day(shot.date) : "", shot.caption].filter(Boolean);
    return el("figcaption", { class: small ? "small" : "" }, say.length > 1 ? [el("b", {}, say[0]), " " + say[1]] : say);
  };

  const row = (p, r) => el("div", { class: "row" }, r.shots.map((s, i) => el("figure", { style: { width: `${r.wide[i]}mm` } }, picture(p, s, r.wide[i], r.high), under(s, r.shots.length > 2))));

  function photoPages(shots, label, section, foot) {
    let group = [];
    const groups = [];
    for (const s of shots) {
      if (!s.own) { group.push(s); continue; }
      if (group.length) groups.push(group);
      groups.push(s);
      group = [];
    }
    if (group.length) groups.push(group);
    for (const g of groups) {
      if (!Array.isArray(g)) {
        const p = page("photo", label, section, foot), like = g.w / g.h / (pw / ph);
        if (like > .72 && like < 1.4) {  // close to the shape of the page: up to the edge
          p.el.classList.add("edge");
          p.el.prepend(picture(p, g, pw + 2 * b, ph + 2 * b, true));
          if (g.caption) p.box.append(el("figure", {}, under(g)));
          continue;
        }
        const [r] = rows([g], W, H, 0, 9 * u);
        p.box.classList.add("middle");
        p.box.append(el("figure", { style: { width: `${r.wide[0]}mm` } }, picture(p, g, r.wide[0], r.high), under(g)));
        continue;
      }
      for (let at = 0, n; at < g.length; at += n) {
        n = together(g.slice(at), book.each, W, H, 4 * u, 9 * u);
        const p = page("photo", label, section, foot);
        p.box.classList.add("middle");
        for (const r of rows(g.slice(at, at + n), W, H, 4 * u, 9 * u)) {
          p.box.append(row(p, r));
        }
      }
    }
  }

  // Photos in the free space under the last text, when they do not get too small there.
  function fill(p, shots) {
    const room = H - used(p) - 7 * u, free = shots.filter(s => !s.own);
    for (let n = Math.min(book.each, free.length); n > 0; n--) {
      const take = free.slice(0, n), all = rows(take, W, room, 4 * u, 9 * u);
      if (!all || all.some(r => r.wide.some(w => w * r.high < .13 * W * H))) continue;
      p.box.append(el("div", { class: "after" }, all.map(r => row(p, r))));
      return shots.filter(s => !take.includes(s));
    }
    return shots;
  }

  const paragraphs = (text, kind) => text.trim().split(/\n\s*\n/).filter(Boolean).map(t => ({ text: t.trim(), make: x => el("p", { class: kind }, x) }));
  const event = (date, title, text) => ({ text, make: (x, on) => el("div", { class: "event" }, el("time", {}, on ? "" : words.day(date)), el("div", {}, title && !on && el("h3", {}, title), x && el("p", {}, x))) });

  // cover
  {
    const s = book.cover && ready(book.cover), p = page("cover", "Cover", "cover");
    const title = el("div", { class: "title" }, el("div", { class: "big" }, book.title.trim() || words.title), el("div", { class: "year" }, book.year),
      book.subtitle.trim() && el("p", {}, book.subtitle.trim()), book.name.trim() && el("p", { class: "name" }, book.name.trim()));
    p.box.append(title);
    if (s) { p.el.classList.add("pictured"); p.el.prepend(picture(p, s, pw + 2 * b, ph + 2 * b, true), el("div", { class: "shade" })); }
    if ([...title.children].some(e => e.scrollWidth > e.clientWidth + 2) || title.offsetHeight > p.box.clientHeight) p.stops.push("The title is too long for the cover.");
  }

  // numbers
  const all = figures(data, book), on = k => book.numbers[k] !== false;
  const tiles = Object.entries(all).filter(([k]) => on(k));
  const month = (list, m) => list.filter(x => x.date.slice(5, 7) === String(m + 1).padStart(2, "0")).length;
  const blocks = [];
  if (tiles.length) blocks.push({ make: () => el("div", { class: "tiles" }, tiles.map(([k, n]) => el("div", {}, el("b", {}, n.toLocaleString(book.language === "vi" ? "vi-VN" : "en-GB")), el("span", {}, words.tiles[k][n === 1 ? 0 : 1])))) });
  for (const [k, list] of [["photos", data.photos.filter(p => p.date)], ["chats", data.chats]]) {
    const n = words.months.map((_, m) => month(list, m)), top = Math.max(...n);
    if (top && on("chart " + k)) blocks.push({ make: () => el("div", { class: "chart" }, el("h3", {}, words.charts[k]), el("div", { class: "bars" }, n.map((x, m) =>
      el("div", {}, el("i", {}, x === top || x && x === Math.min(...n.filter(Boolean)) ? String(x) : ""), el("u", { style: { height: `${Math.round(x / top * 220) / 10 * u}mm` } }), el("em", {}, words.letter[m]))))) });
  }
  const topics = {};
  for (const c of data.chats) for (const t of c.topics) if (!kept(book.audience, t)) topics[t] = (topics[t] || 0) + 1;
  const most = Object.entries(topics).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6);
  if (most.length > 1 && on("topics")) blocks.push({ make: () => el("div", { class: "chart topics" }, el("h3", {}, words.charts.topics), most.map(([t, n]) =>
    el("div", {}, el("span", {}, words.topics?.[t] || t), el("u", { style: { width: `${Math.round(n / most[0][1] * 620) / 10 * u}mm` } }), el("i", {}, String(n))))) });
  if (blocks.length) {
    const next = () => page("numbers", words.numbers, "numbers", words.numbers);
    const p = next();
    p.box.append(el("h1", {}, words.numbers));
    flow(p, blocks, next);
  }

  // months
  const chosen = {};
  const put = (m, x) => (chosen[m] ||= []).push(x);
  for (const x of [...data.chats, ...data.posts, ...data.projects.flatMap(p => p.lines.map(l => ({ ...l, id: "m-" + l.id, title: p.name })))]) {
    const c = book.items[x.id];
    if (c?.on) put(x.date.slice(0, 7), { ...x, title: c.title ?? x.title ?? "", text: c.text ?? x.text ?? x.opening ?? "" });
  }
  const shots = {};
  const inProjects = new Set(data.projects.flatMap(p => p.pictures.map(s => s.id)));
  for (const s of data.photos) {
    const r = !inProjects.has(s.id) && ready(s.id), m = r && monthOf(s, book.photos[s.id]);
    if (r && book.photos[s.id].inside !== false) (shots[m] ||= []).push(r);
  }
  for (let n = 0; n < 12; n++) {
    const m = `${book.year}-${String(n + 1).padStart(2, "0")}`, say = book.months[m]?.words || "", list = (chosen[m] || []).sort(byDate);
    let mine = (shots[m] || []).sort(byDate);
    if (!say.trim() && !list.length && !mine.length) continue;
    const next = () => page("month", words.months[n], m, words.months[n]);
    let p = next();
    p.box.append(el("h1", {}, words.months[n]));
    p = flow(p, [...paragraphs(say, "say"), ...list.map(x => event(x.date, x.title.trim(), x.text.trim()))], next);
    mine = fill(p, mine);
    photoPages(mine, words.months[n], m, words.months[n]);
  }

  // projects
  for (const x of data.projects) {
    const c = book.projects[x.id];
    if (!c?.on) continue;
    const name = (c.name ?? x.name).trim() || x.name, next = () => page("project", name, "projects", name);
    let p = next();
    const state = words.state[x.status.toLowerCase()];
    const facts = [state, x.created.startsWith(book.year) && `${words.started} ${words.day(x.created)}`].filter(Boolean).join(" · ");
    p.box.append(el("div", { class: "kind" }, words.project), el("h1", {}, name), facts && el("div", { class: "facts" }, facts));
    p = flow(p, [...paragraphs(c.text ?? x.about, "say"), ...x.lines.filter(l => c.lines?.[l.id] !== false).map(l => event(l.date, "", (c.words?.[l.id] ?? l.text).trim()))], next);
    photoPages(fill(p, x.pictures.map(s => ready(s.id)).filter(Boolean)), name, "projects", name);
  }

  // the end
  {
    const next = () => page("closing", words.closing, "closing");
    const p = flow((p => (p.box.append(el("h1", {}, words.closing)), p))(next()), paragraphs(book.closing, "say"), next);
    const made = el("p", { class: "made" }, words.made(0, book.year));
    p.box.append(made);
    if (!fits(p)) { made.remove(); next().box.append(made); }
    page("back", "Back", "cover").box.append(el("div", { class: "year" }, book.year));
  }

  for (const p of pages) {
    const names = namesOn(p.el.innerText, data.names, book.people, book.audience);
    p.names = names.stops;
    if (names.stops.length) p.stops.push(`${list(names.stops)} ${names.stops.length > 1 ? "are" : "is"} named here and has not agreed yet.`);
    if (names.hints.length) p.hints.push(`This page names ${list(names.hints)}.`);
    for (const [part, name] of names.maybe) p.hints.push(`"${part}" could be ${name}.`);
    p.hints.push(...p.soft);
    p.mark = mark([book.audience, book.year, book.size, book.bleed, p.el.outerHTML].join("\n"));
  }
  return pages;
}
export const list = names => names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0];

// Page numbers and sides. Left pages have even numbers; the wide margin is where the book is bound.
export function number(pages) {
  pages.forEach((p, i) => {
    const e = p.el || p;
    e.classList.toggle("left", i % 2 === 1);
    const no = e.querySelector(".no");
    if (no) no.textContent = String(i + 1);
  });
}
