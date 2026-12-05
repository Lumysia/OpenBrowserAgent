import assert from "node:assert/strict";
import { test } from "node:test";
import { sameSite } from "../src/shared/url-site";

test("pages of one site match across subdomains, and unrelated hosts, addresses and schemes do not", () => {
  assert.equal(
    sameSite("https://item.shop.example/a", "https://www.shop.example/"),
    true,
  );
  assert.equal(
    sameSite("https://shop.example", "http://shop.example:8080/x"),
    true,
  );
  assert.equal(
    sameSite("https://a.example.org", "https://b.example.net"),
    false,
  );
  assert.equal(
    sameSite("https://localhost:3000", "https://localhost:4000"),
    true,
  );
  assert.equal(sameSite("http://192.168.1.5/", "http://10.0.1.5/"), false);
  assert.equal(sameSite("http://192.168.1.5/", "http://192.168.1.5:81/"), true);
  assert.equal(sameSite("http://[::1]/", "http://[::2]/"), false);
  assert.equal(
    sameSite("chrome://extensions", "https://extensions.com"),
    false,
  );
  assert.equal(sameSite("not a url", "https://example.com"), false);
});
