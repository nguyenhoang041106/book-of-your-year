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

const letter = "[\\p{L}\\p{M}\\p{N}]";
const spelled = s => new RegExp(`(?<!${letter})${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?!${letter})`, "u");

// Looks for people of the archive on a page. A full name stops the page unless that person agreed; a first name is only a hint.
export function namesOn(text, names, people, audience) {
  text = text.normalize("NFC");
  const stops = [], hints = [];
  let rest = text;
  for (const name of Object.keys(names).sort((a, b) => b.length - a.length)) {
    if (!name.includes(" ") || !spelled(name).test(rest)) continue;
    rest = rest.replace(new RegExp(spelled(name).source, "gu"), " ");
    if (!people[name]) (audience === "me" ? hints : stops).push(name);
  }
  const maybe = [];
  for (const name of Object.keys(names)) {
    if (names[name] !== "person" || people[name]) continue;
    const parts = name.split(/\s+/);
    for (const part of new Set([parts[0], parts.at(-1), name])) {
      if (part.length > 1 && /^\p{Lu}/u.test(part) && spelled(part).test(rest)) { maybe.push([part, name]); break; }
    }
  }
  return { stops, hints, maybe };
}
