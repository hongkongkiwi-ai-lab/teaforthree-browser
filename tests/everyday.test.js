import test from "node:test";
import assert from "node:assert/strict";
import { intent, defaults, searchURL } from "../extension/everyday.js";
test("everyday requests work without a programming vocabulary", () => {
  for (const s of [
    "hey can you goto linked in and search for jobs for me",
    "Find me marketing jobs in London",
  ])
    assert.equal(intent(s), "jobs");
  assert.deepEqual(
    defaults("jobs", "hey can you goto linked in and search for jobs for me"),
    ["", ""],
  );
  assert.deepEqual(defaults("jobs", "Find me marketing jobs in London"), [
    "marketing",
    "London",
  ]);
  assert.equal(intent("plan a trip to Paris"), "travel");
  assert.equal(
    intent("compare prices for noise cancelling headphones"),
    "shop",
  );
  assert.equal(intent("can you mark and mail as important?"), "mail");
  assert.equal(intent("mark this email important"), "mail");
  for (const s of [
    "don't mark this email important",
    "mark every message as important",
    "how do I mark this email as important?",
    "Apply to 100 jobs",
    "explain how to find jobs",
    "mark this email important and forward it",
  ])
    assert.equal(intent(s), undefined);
});
test("URLs encode user terms without changing the destination", () => {
  const url = new URL(searchURL("jobs", "C++ & QA #1", "Hong Kong"));
  assert.equal(url.origin, "https://www.linkedin.com");
  assert.equal(url.searchParams.get("keywords"), "C++ & QA #1");
  assert.equal(url.searchParams.get("location"), "Hong Kong");
});
