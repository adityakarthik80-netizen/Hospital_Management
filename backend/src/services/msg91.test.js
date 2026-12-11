import assert from "node:assert/strict";
import test from "node:test";
import {
  getAccessTokenRequestId,
  sendWidgetOtp,
  verifyWidgetAccessToken
} from "./msg91.js";
import { normalizePhone } from "../utils/phone.js";

test("sends OTP through the configured MSG91 widget and returns its request ID", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalWidgetId = process.env.MSG91_WIDGET_ID;
  const originalTokenAuth = process.env.MSG91_TOKEN_AUTH;
  process.env.MSG91_WIDGET_ID = "test-widget";
  process.env.MSG91_TOKEN_AUTH = "test-token";
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://control.msg91.com/api/v5/widget/sendOtp");
    assert.equal(options.headers.tokenAuth, "test-token");
    assert.deepEqual(JSON.parse(options.body), {
      tokenAuth: "test-token",
      widgetId: "test-widget",
      identifier: "919876543210"
    });
    return {
      ok: true,
      status: 200,
      json: async () => ({ type: "success", message: "request-123" })
    };
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWidgetId === undefined) delete process.env.MSG91_WIDGET_ID;
    else process.env.MSG91_WIDGET_ID = originalWidgetId;
    if (originalTokenAuth === undefined) delete process.env.MSG91_TOKEN_AUTH;
    else process.env.MSG91_TOKEN_AUTH = originalTokenAuth;
  });

  assert.equal(await sendWidgetOtp("919876543210"), "request-123");
});

test("extracts the request ID from the MSG91 access-token claims", () => {
  const payload = Buffer.from(JSON.stringify({ requestId: "request-123" })).toString("base64url");
  assert.equal(getAccessTokenRequestId(`header.${payload}.signature`), "request-123");
});

test("verifies the provider access token with the MSG91 auth key", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalAuthKey = process.env.MSG91_AUTHKEY;
  process.env.MSG91_AUTHKEY = "test-auth-key";
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://control.msg91.com/api/v5/widget/verifyAccessToken");
    assert.deepEqual(JSON.parse(options.body), {
      authkey: "test-auth-key",
      "access-token": "provider-access-token"
    });
    return {
      ok: true,
      status: 200,
      json: async () => ({ type: "success", message: "verified" })
    };
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalAuthKey === undefined) delete process.env.MSG91_AUTHKEY;
    else process.env.MSG91_AUTHKEY = originalAuthKey;
  });

  const result = await verifyWidgetAccessToken("provider-access-token");
  assert.equal(result.type, "success");
});

test("normalizes India phone numbers with an international dialing prefix", () => {
  assert.equal(normalizePhone("0091 (98765) 43210"), "919876543210");
});
