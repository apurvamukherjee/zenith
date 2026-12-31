import { test } from "node:test";
import assert from "node:assert/strict";
import { HAIRS, TOPS, BOTTOMS, HEADGEAR, NECKGEAR, AURAS, FRAMES, EYES, MARKS } from "./catalog";
import { drawCharacter, type Crop } from "./draw";
import { POSES, type Build, type PoseId } from "./body";
import { DEFAULT_LOOK, POOLS, STARTERS, parseLook, randomLook, type Look } from "./look";
import { SCENES, drawScene } from "./scenes";
import { buildFrom, partStats, unlocksAt } from "./progress";
import { homeLine, trainStance, type HomeMoment } from "./lines";

const levelOf = (key: keyof Look, id: string) => POOLS[key].find((i) => i.id === id)?.level;

/** Every tag opened is closed, in order, and nothing in it came out as NaN. */
function sound(svg: string, what: string) {
  assert.doesNotMatch(svg, /NaN|undefined|null|Infinity/, what);
  const open: string[] = [];
  for (const [, close, tag, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (close) assert.equal(open.pop(), tag, `${what}: </${tag}>`);
    else if (!self) open.push(tag);
  }
  assert.deepEqual(open, [], what);
}

test("a saved look comes back exactly as it was saved", () => {
  const look = randomLook(20, () => 0.7);
  assert.deepEqual(parseLook(JSON.stringify(look)), look);
});

test("anything that isn't in the catalogue falls back, so it never reaches the drawing", () => {
  assert.deepEqual(parseLook(""), DEFAULT_LOOK);
  assert.deepEqual(parseLook("not json"), DEFAULT_LOOK);
  assert.deepEqual(parseLook("null"), DEFAULT_LOOK);
  assert.deepEqual(parseLook('["gale"]'), DEFAULT_LOOK);
  const bad = parseLook(JSON.stringify({ hair: '"><script>alert(1)</script>', skin: "__proto__", top: 4, eyes: null, extra: "x" }));
  assert.deepEqual(bad, DEFAULT_LOOK);
  assert.doesNotMatch(drawCharacter(bad), /script/);
});

test("the people to start from wear only what level 0 has open", () => {
  for (const look of STARTERS) {
    assert.deepEqual(parseLook(JSON.stringify(look)), look, "every id is real");
    for (const key of Object.keys(POOLS) as (keyof Look)[]) assert.equal(levelOf(key, look[key]), 0, `${key} ${look[key]}`);
  }
});

test("shuffling never puts on something still locked", () => {
  let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let level = 0; level <= 20; level++) for (let n = 0; n < 12; n++) {
    const look = randomLook(level, rnd);
    for (const key of Object.keys(POOLS) as (keyof Look)[]) assert.ok(levelOf(key, look[key])! <= level, `level ${level}: ${key} ${look[key]}`);
  }
});

test("every hair, outfit, frame and pose draws whole", () => {
  const poses = Object.keys(POSES) as PoseId[];
  const look = (o: Partial<Record<keyof Look, string>>) => ({ ...DEFAULT_LOOK, ...o }) as Look;
  for (const pose of poses) for (const f of FRAMES) for (const t of TOPS) sound(drawCharacter(look({ frame: f.id, top: t.id }), { pose }), `${pose} ${f.id} ${t.id}`);
  for (const h of HAIRS) for (const g of HEADGEAR) sound(drawCharacter(look({ hair: h.id, head: g.id })), `${h.id} ${g.id}`);
  for (const [key, list] of Object.entries({ bottom: BOTTOMS, neck: NECKGEAR, aura: AURAS, eyes: EYES, mark: MARKS })) for (const i of list) sound(drawCharacter(look({ [key]: i.id })), `${key} ${i.id}`);
  for (const crop of ["full", "half", "bust", "face", "eyes", "torso", "legs"] as Crop[]) sound(drawCharacter(DEFAULT_LOOK, { crop }), crop);
});

test("every backdrop draws whole at every hour", () => {
  for (const s of SCENES) for (const h of [2, 6, 12, 17, 22]) sound(drawScene(s.id, h), `${s.id} ${h}`);
});

test("training a muscle grows that part and no other, and never stops short", () => {
  const before = partStats({}), after = partStats({ chest: 130, biceps: 20, triceps: 25 });
  const at = (list: typeof before, id: keyof Build) => list.find((p) => p.id === id)!;
  assert.equal(at(before, "chest").grade, "E");
  assert.equal(at(after, "chest").grade, "C");
  assert.equal(at(after, "arms").sets, 45);
  assert.equal(at(after, "arms").grade, "D");
  assert.deepEqual(at(after, "arms").next, { grade: "C", sets: 75 });
  assert.equal(at(after, "legs").size, 0);
  assert.equal(at(partStats({ chest: 1e6 }), "chest").next, null);
  const b = buildFrom(after);
  assert.ok(b.chest > b.legs && b.legs > 0);
  for (const v of Object.values(buildFrom(partStats({ chest: 1e9, abs: 1e9 })))) assert.ok(v > 0 && v <= 1);
});

test("levels keep opening things all the way to the top", () => {
  const counts = Array.from({ length: 20 }, (_, i) => unlocksAt(i + 1).length);
  assert.equal(unlocksAt(0).length, 0);
  assert.ok(counts.every((n) => n > 0), `nothing at level ${counts.indexOf(0) + 1}`);
  const locked = [TOPS, BOTTOMS, HAIRS, HEADGEAR, NECKGEAR, AURAS, SCENES, MARKS, POOLS.topColor, POOLS.eyeColor].flat().filter((i) => i.level > 0).length;
  assert.equal(counts.reduce((a, b) => a + b, 0), locked, "every locked item is on the ladder");
});

const day: HomeMoment = { hour: 10, streak: 4, score: 20, logged: false, day: "Pull B", doneSets: 0, totalSets: 17, finished: false, waterBehind: false, seed: 9 };

test("what the character says fits the moment", () => {
  assert.match(homeLine({ ...day, doneSets: 16 }).line, /^1 set to go/);
  assert.match(homeLine({ ...day, doneSets: 5 }).line, /^12 sets to go/);
  assert.match(homeLine(day).line, /Pull B/);
  assert.match(homeLine({ ...day, hour: 1 }).line, /bed/);
  assert.equal(homeLine({ ...day, score: 100 }).pose, "victory");
  assert.doesNotMatch(homeLine({ ...day, day: null }).line, /null/);
  for (let hour = 0; hour < 24; hour++) for (const d of ["Legs A", null, undefined]) for (const streak of [0, 9]) for (const finished of [true, false]) for (let seed = 0; seed < 4; seed++) {
    const say = homeLine({ ...day, hour, day: d, streak, seed, doneSets: finished ? 17 : 0, finished: finished && Boolean(d) });
    assert.doesNotMatch(say.line, /null|undefined|NaN/);
    assert.ok(say.line.length <= 64, `fits the bubble: ${say.line}`);
    assert.ok(say.pose in POSES);
  }
});

test("on Train it folds its arms, lifts, catches its breath and celebrates", () => {
  const t = { doneSets: 0, finished: false, resting: false, record: false };
  assert.equal(trainStance(t).pose, "crossed");
  assert.equal(trainStance({ ...t, doneSets: 2 }).pose, "curl");
  assert.equal(trainStance({ ...t, doneSets: 2, resting: true }).pose, "rest");
  assert.equal(trainStance({ ...t, doneSets: 3, resting: true, record: true }).pose, "power");
  assert.equal(trainStance({ ...t, finished: true }).pose, "victory");
});
