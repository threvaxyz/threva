import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND, hasGithub } from "../config/brand";

test("public repository link points at a real repository and is shown", () => {
  assert.equal(BRAND.github, "https://github.com/threvaxyz/threva");
  assert.equal(hasGithub, true);
  assert.equal(/^https:\/\/github\.com\/[^/]+\/[^/]+/.test("https://github.com/"), false);
});

test("X account is set and linked", () => {
  assert.equal(BRAND.hasX, true);
  assert.equal(BRAND.x, "https://x.com/threva_xyz");
  assert.equal(BRAND.xHandle, "@threva_xyz");
});
