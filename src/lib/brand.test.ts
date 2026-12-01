import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND, hasGithub } from "../config/brand";

test("public repository link points at a real repository and is shown", () => {
  assert.equal(BRAND.github, "https://github.com/threvaxyz/threva");
  assert.equal(hasGithub, true);
  assert.equal(/^https:\/\/github\.com\/[^/]+\/[^/]+/.test("https://github.com/"), false);
});

test("no X handle yet: X links stay hidden", () => {
  assert.equal(BRAND.hasX, false);
  assert.equal(BRAND.x, "");
});
