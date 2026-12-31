// What may go into a book, for whom. No other file decides about that.
export const AUDIENCES = {
  me: { name: "Only me", long: "A book for my own shelf." },
  family: { name: "Family and friends", long: "People I know will read it." },
  anyone: { name: "Anyone", long: "It may be shown, lent or put online." },
};

// Suggested by itself, only offered, or never there.
const TABLE = {
  me: { chats: "suggest", posts: "suggest", projects: "suggest", own: "suggest", messages: true },
  family: { chats: "offer", posts: "suggest", projects: "suggest", own: "offer", messages: false },
  anyone: { chats: "offer", posts: "offer", projects: "suggest", own: "offer", messages: false },
};
// Topics that say something private about you. They are not in the figures of a book for others.
export const kept = (audience, topic) => audience !== "me" && ["Health", "Money"].includes(topic);
export const rule = (audience, what) => TABLE[audience][what];

// Every photo needs an answer to one question: who else is in it, or made it?
export const answered = shot => shot?.who === "none" || shot?.who === "agreed" && shot.names?.trim().length > 1;

// Text with every letter as its plain one, in the same places, so that "Lan Vi Du" is found for "Lan Ví Dụ".
const plain = s => s.replace(/[^\0-\x7f]/g, c => ({ "đ": "d", "Đ": "D" })[c] || c.normalize("NFD")[0]);
const letter = "[\\p{L}\\p{M}\\p{N}]", capital = s => /^\p{Lu}/u.test(s);
const spelled = (s, how = "gu") => new RegExp(`(?<!${letter})${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?!${letter})`, how);

// Looks for people of the archive on a page. A full name stops the page unless that person agreed. A first name, or a full
// name in small letters (Bình Minh is also the sunrise), is only a hint.
export function namesOn(text, names, people, audience) {
  let rest = text.normalize("NFC");
  const stops = [], hints = [], maybe = [], all = Object.keys(names).map(n => [n, n.normalize("NFC").trim()]);
  for (const [name, said] of all.sort((a, b) => b[1].length - a[1].length)) {
    if (!said.includes(" ")) continue;
    let sure = false, unsure = "";
    const own = said.split(/\s+/);
    for (const m of plain(rest).matchAll(spelled(plain(said), "giu"))) {
      const found = rest.slice(m.index, m.index + m[0].length), words = found.split(/\s+/);
      if (own.every((w, i) => !capital(w) || capital(words[i]))) sure = true; else unsure = found;
      rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length);
    }
    if (people[name]) continue;
    if (sure) (audience === "me" ? hints : stops).push(name);
    else if (unsure) maybe.push([unsure, name]);
  }
  for (const [name, said] of all) {
    if (people[name] || stops.includes(name) || hints.includes(name)) continue;
    const parts = said.split(/\s+/), tries = parts.length === 1 ? [said] : names[name] === "person" ? [parts[0], parts.at(-1)] : [];
    const part = tries.find(x => x.length > 1 && capital(x) && spelled(x, "u").test(rest));
    if (part) maybe.push([part, name]);
  }
  return { stops, hints, maybe };
}
