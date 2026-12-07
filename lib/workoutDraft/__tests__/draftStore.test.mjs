// Run: node --test lib/workoutDraft/__tests__
import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAFT_TTL_MS, createDraftStore, draftKey } from "../draftStore.ts";

const memoryStorage = () => {
  const data = new Map();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
};

test("save then load round-trips notes and completed", async () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage, () => 1000);
  assert.equal(await store.save("group", "w1", { notes: { 0: "hi" }, completed: [1] }), true);
  assert.ok(storage.data.has("workoutDraft:group:w1"));
  const d = await store.load("group", "w1");
  assert.deepEqual(d, { notes: { 0: "hi" }, completed: [1], updatedAt: 1000 });
});

test("keys are separate per type and workout", async () => {
  assert.notEqual(draftKey("group", "1"), draftKey("program", "1"));
  assert.notEqual(draftKey("group", "1"), draftKey("group", "2"));
});

test("missing draft loads empty", async () => {
  const d = await createDraftStore(memoryStorage()).load("personal", "x");
  assert.deepEqual(d, { notes: {}, completed: [], updatedAt: 0 });
});

test("drafts older than 48h are ignored and removed", async () => {
  const storage = memoryStorage();
  let now = 0;
  const store = createDraftStore(storage, () => now);
  await store.save("personal", "w", { notes: { 0: "n" }, completed: [] });
  now = DRAFT_TTL_MS; // exactly 48h is still valid
  assert.equal((await store.load("personal", "w")).notes[0], "n");
  now = DRAFT_TTL_MS + 1;
  assert.deepEqual((await store.load("personal", "w")).notes, {});
  assert.equal(storage.data.size, 0);
});

test("clear removes the draft", async () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage);
  await store.save("program", "w", { notes: {}, completed: [0] });
  await store.clear("program", "w");
  assert.equal(storage.data.size, 0);
  assert.deepEqual((await store.load("program", "w")).completed, []);
});

test("saving an empty draft removes the key", async () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage);
  await store.save("program", "w", { notes: { 0: "x" }, completed: [] });
  await store.save("program", "w", { notes: { 0: "  " }, completed: [] });
  assert.equal(storage.data.size, 0);
});

test("load failure or corrupt data falls back to empty", async () => {
  const broken = {
    getItem: async () => { throw new Error("boom"); },
    setItem: async () => { throw new Error("boom"); },
    removeItem: async () => { throw new Error("boom"); },
  };
  const store = createDraftStore(broken);
  assert.deepEqual((await store.load("personal", "w")).completed, []);
  assert.equal(await store.save("personal", "w", { notes: { 0: "x" }, completed: [] }), false);
  await store.clear("personal", "w"); // must not throw

  const storage = memoryStorage();
  storage.data.set(draftKey("personal", "w"), "{not json");
  assert.deepEqual((await createDraftStore(storage).load("personal", "w")).notes, {});
});
