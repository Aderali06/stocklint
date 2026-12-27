import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkBatch, checkVideoDuration } from "../src/core/check.js";
import { loadProfile } from "../src/core/profiles.js";

function durationFindings(duration, range) {
  const findings = [];
  checkVideoDuration({ name: "clip.mp4" }, duration, range, (ruleId, severity, file, message, measured) => {
    findings.push({ ruleId, severity, file, message, measured });
  });
  return findings;
}

test("warns when a clip is shorter than the profile minimum", () => {
  const findings = durationFindings(3.456, { minSeconds: 5, maxSeconds: null });
  assert.deepEqual(findings, [{
    ruleId: "video-too-short",
    severity: "warning",
    file: "clip.mp4",
    message: "Clip is 3.46s; the platform minimum is 5s.",
    measured: 3.46,
  }]);
});

test("warns when a clip is longer than the profile maximum", () => {
  const findings = durationFindings(301, { minSeconds: null, maxSeconds: 300 });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].ruleId, "video-too-long");
  assert.equal(findings[0].severity, "warning");
  assert.equal(findings[0].message, "Clip is 301s; the platform maximum is 300s.");
});

test("stays quiet inside the range and at its bounds", () => {
  const range = { minSeconds: 5, maxSeconds: 60 };
  assert.deepEqual(durationFindings(5, range), []);
  assert.deepEqual(durationFindings(30, range), []);
  assert.deepEqual(durationFindings(60, range), []);
});

test("skips profiles without a range and clips with an unknown duration", () => {
  assert.deepEqual(durationFindings(1, undefined), []);
  assert.deepEqual(durationFindings(1, { minSeconds: null, maxSeconds: null }), []);
  assert.deepEqual(durationFindings(0, { minSeconds: 5, maxSeconds: 60 }), []);
  assert.deepEqual(durationFindings(Number.NaN, { minSeconds: 5, maxSeconds: 60 }), []);
});

test("only profiles with an official duration range set one", () => {
  assert.deepEqual(loadProfile("wirestock").files.video, { maxSeconds: null, minSeconds: 5 });
  assert.deepEqual(loadProfile("storyblocks").files.video, { maxSeconds: 300, minSeconds: null });
  for (const id of ["shutterstock", "adobe-stock", "pond5"]) {
    assert.equal(loadProfile(id).files.video, undefined, id);
  }
});

function hasFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    execFileSync("ffprobe", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

test("checkBatch reports a real clip below Wirestock's 5 second minimum", { skip: !hasFfmpeg() && "ffmpeg not installed" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "stocklint-duration-"));
  for (const [name, seconds] of [["short.mp4", 2], ["long.mp4", 6]]) {
    execFileSync("ffmpeg", [
      "-v", "error", "-f", "lavfi", "-i", `testsrc=size=320x180:rate=24:duration=${seconds}`,
      "-pix_fmt", "yuv420p", "-c:v", "libx264", "-b:v", "2M", join(dir, name),
    ]);
  }
  writeFileSync(join(dir, "metadata.csv"), "Filename,Title,Description,Keywords\n");
  const findings = checkBatch({ dir, platform: "wirestock" }).findings
    .filter((f) => f.ruleId.startsWith("video-too-"));
  assert.deepEqual(findings.map((f) => [f.ruleId, f.file]), [["video-too-short", "short.mp4"]]);
});
