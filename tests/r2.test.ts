import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAudioFile, presign } from "../lib/r2.ts";

// The worked example from the AWS Signature V4 documentation ("Query string authentication").
test("presign matches the AWS documentation example", () => {
  const url = presign({
    method: "GET",
    host: "examplebucket.s3.amazonaws.com",
    path: "/test.txt",
    region: "us-east-1",
    accessKeyId: "AKIAIOSFODNN7EXAMPLE",
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    expires: 86400,
    date: new Date("2013-05-24T00:00:00Z"),
  });
  assert.ok(url.endsWith("X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404"), url);
  assert.ok(url.includes("X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request"));
});

test("parseAudioFile accepts narration files only", () => {
  assert.deepEqual(parseAudioFile("atomic-habits.mp3"), { slug: "atomic-habits", lang: "en" });
  assert.deepEqual(parseAudioFile("atomic-habits.uz.mp3"), { slug: "atomic-habits", lang: "uz" });
  assert.deepEqual(parseAudioFile("the-48-laws-of-power.ru.mp3"), { slug: "the-48-laws-of-power", lang: "ru" });
  assert.equal(parseAudioFile("../secret.mp3"), null);
  assert.equal(parseAudioFile("atomic-habits.de.mp3"), null);
  assert.equal(parseAudioFile("notes.txt"), null);
});
