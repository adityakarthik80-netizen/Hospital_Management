const MSG91_WIDGET_API = "https://api.msg91.com/api/v5/widget";

async function postWidgetRequest(endpoint, body, authKey) {
  const response = await fetch(`${MSG91_WIDGET_API}/${endpoint}`, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      authkey: authKey
    },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || result?.type !== "success") {
    const providerMessage = [result?.message, result?.error, result?.detail]
      .find((value) => typeof value === "string" && value.trim());
    throw new Error(
      `MSG91 ${endpoint} failed: ${providerMessage || `HTTP ${response.status}`}`
    );
  }
  return result;
}

export async function sendWidgetOtp(phone) {
  const { widgetId, authKey } = getWidgetConfig();
  const result = await postWidgetRequest("sendOtp", {
    widgetId,
    identifier: phone
  }, authKey);
  const data = result.data || result;
  const requestId = [
    result.message,
    data.request_id,
    data.requestId,
    data.reqId
  ].find((value) => typeof value === "string" && value.trim());

  if (!requestId) throw new Error("MSG91 did not return an OTP request ID");
  return requestId.trim();
}

export async function verifyWidgetOtp(requestId, otp) {
  const { widgetId, authKey } = getWidgetConfig();
  const result = await postWidgetRequest("verifyOtp", {
    widgetId,
    reqId: requestId,
    otp
  }, authKey);
  const data = result.data || result;
  const accessToken = [
    result.accessToken,
    result.access_token,
    result["access-token"],
    result.token,
    data.accessToken,
    data.access_token,
    data["access-token"],
    data.token,
    typeof result.data === "string" && result.data.startsWith("eyJ")
      ? result.data
      : null,
    typeof result.message === "string" && result.message.startsWith("eyJ")
      ? result.message
      : null,
    typeof data.message === "string" && data.message.startsWith("eyJ")
      ? data.message
      : null
  ].find((value) => typeof value === "string" && value.trim());

  if (!accessToken) throw new Error("MSG91 did not return a verification access token");
  return accessToken.trim();
}

export async function verifyWidgetAccessToken(accessToken) {
  const authKey = process.env.MSG91_AUTHKEY;
  if (!authKey) throw new Error("MSG91_AUTHKEY is not configured");

  const response = await fetch(`${MSG91_WIDGET_API}/verifyAccessToken`, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      authkey: authKey
    },
    body: JSON.stringify({ "access-token": accessToken })
  });
  const result = await response.json();
  if (!response.ok || result?.type !== "success") {
    throw new Error(`MSG91 token verification failed with status ${response.status}`);
  }
  return result;
}

function decodeAccessToken(accessToken) {
  const parts = accessToken.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function getAccessTokenRequestId(accessToken) {
  const claims = decodeAccessToken(accessToken);
  const requestId = claims?.requestId ?? claims?.request_id ?? claims?.reqId;
  return typeof requestId === "string" && requestId.trim()
    ? requestId.trim()
    : null;
}

export function getWidgetConfig() {
  const widgetId = process.env.MSG91_WIDGET_ID;
  const authKey = process.env.MSG91_AUTHKEY;
  if (!widgetId || !authKey) throw new Error("MSG91 widget configuration is incomplete");
  return { widgetId, authKey };
}
