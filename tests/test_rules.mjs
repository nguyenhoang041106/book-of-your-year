// node --test tests/   The rules and the layout, without a browser.
import assert from "node:assert/strict";
import test from "node:test";
import { answered, kept, namesOn, rule } from "../book/web/rules.js";
import { list, mark, rows, together } from "../book/web/pages.js";
import { WORDS } from "../book/web/words.js";

const NAMES = { "Lan Ví Dụ": "person", "Bình Minh": "person", "Nhóm đồ án robot": "group", Bi: "person", "nguyen van mau": "person", "Lan": "person" };
const look = (text, audience = "family", people = {}) => namesOn(text, NAMES, people, audience);

test("a full name stops the page, however it is written", () => {
  for (const t of ["Đi với Lan Ví Dụ.", "LAN VÍ DỤ", "Lan Vi Du nói", "Lan\nVí Dụ", "(Lan Ví Dụ)", "Lan Ví Dụ".normalize("NFD")]) assert.deepEqual(look(t).stops, ["Lan Ví Dụ"], t);
  assert.deepEqual(look("nhóm đồ án robot họp").stops, []);
  assert.deepEqual(look("Nhóm đồ án robot họp").stops, ["Nhóm đồ án robot"]);
  assert.deepEqual(look("với Nguyen Van Mau").stops, ["nguyen van mau"]);
});
test("other words do not", () => {
  for (const t of ["Lanh Ví Dụng", "ngắm bình minh", "Ví dụ: lan rừng", "Bi ơi"]) assert.deepEqual(look(t).stops, [], t);
  assert.deepEqual(look("ngắm bình minh").maybe, [["bình minh", "Bình Minh"]]);
  assert.deepEqual(look("Bi ơi").maybe, [["Bi", "Bi"]]);
});
test("only the agreement of that person helps", () => {
  assert.deepEqual(look("Lan Ví Dụ và Bình Minh", "family", { "Bình Minh": true }).stops, ["Lan Ví Dụ"]);
  assert.deepEqual(look("Lan Ví Dụ", "anyone", { "Lan Ví Dụ": true }).stops, []);
  const me = look("Lan Ví Dụ", "me");
  assert.deepEqual([me.stops, me.hints], [[], ["Lan Ví Dụ"]]);
});
test("a photo needs a whole answer", () => {
  assert.deepEqual([undefined, {}, { who: "" }, { who: "agreed", names: " " }, { who: "agreed" }].map(x => !!answered(x)), [false, false, false, false, false]);
  assert.ok(answered({ who: "none" }) && answered({ who: "agreed", names: "Lan" }));
});
test("what each reader may see", () => {
  assert.deepEqual(["me", "family", "anyone"].map(a => rule(a, "messages")), [true, false, false]);
  assert.deepEqual(["me", "family", "anyone"].map(a => kept(a, "Health") || kept(a, "Money")), [false, true, true]);
  for (const a of ["me", "family", "anyone"]) for (const w of ["chats", "posts", "projects", "own"]) assert.ok(["suggest", "offer"].includes(rule(a, w)));
});
test("rows keep every photo, its shape and the space", () => {
  const shapes = [[3, 2], [2, 3], [1, 1], [16, 9], [9, 16], [4, 3]].map(([w, h]) => ({ w: w * 100, h: h * 100 }));
  for (let seed = 1; seed < 400; seed++) {
    const shots = Array.from({ length: 1 + seed % 4 }, (_, i) => shapes[(seed * (i + 3) + (seed >> 3)) % 6]), W = 117 + seed % 60, H = 100 + seed % 170, r = rows(shots, W, H, 4, 9);
    assert.deepEqual(r.flatMap(x => x.shots), shots);
    assert.ok(r.reduce((n, x) => n + x.high + 9, 4 * (r.length - 1)) <= H + .01);
    for (const x of r) { assert.ok(x.wide.reduce((a, b) => a + b, 4 * (x.shots.length - 1)) <= W + .01); x.shots.forEach((s, i) => assert.ok(Math.abs(x.wide[i] / x.high - s.w / s.h) < 1e-9)); }
    assert.ok(together(shots, 3, W, H, 4, 9) >= 1);
  }
});
test("the mark of a page changes with its content", () => {
  assert.notEqual(mark("a"), mark("b"));
  assert.equal(new Set(Array.from({ length: 20000 }, (_, i) => mark("page " + i))).size, 20000);
});
test("both languages say everything", () => {
  assert.deepEqual(Object.keys(WORDS.vi).filter(k => k !== "topics").sort(), Object.keys(WORDS.en).sort());
  assert.deepEqual(Object.keys(WORDS.vi.tiles).sort(), Object.keys(WORDS.en.tiles).sort());
  assert.equal(WORDS.vi.day("2026-07-05"), "5/7");
  assert.equal(list(["a", "b", "c"]), "a, b and c");
});
