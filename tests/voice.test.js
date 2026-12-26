import test from "node:test";
import assert from "node:assert/strict";
import { speechBody, segments } from "../extension/voice-api.js";
test("T3 voice packets carry a PCM16 flag, settings and clipped mono samples", () => {
  const body = Buffer.from(speechBody([-2, 0, 1, 2], "zh", true));
  const n = body.readUInt32LE() - 0x80000000;
  const options = JSON.parse(body.subarray(4, 4 + n));
  assert.equal(options.speechLanguage, "zh");
  assert.equal(options.speechTranslateToEnglish, true);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => body.readInt16LE(4 + n + i * 2)),
    [-32768, 0, 32767, 32767],
  );
});
test("speech navigation skips blank lines and bounds long phrases", () => {
  assert.deepEqual(segments("A. B?\n\nC"), ["A.", "B?", "C"]);
  assert.ok(segments("字".repeat(900)).every((x) => x.length <= 210));
});
