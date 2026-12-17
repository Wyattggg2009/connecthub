"use strict";
const endpoint = "https://youlkhqgkymnkcsrvhmk.hasura.us-east-1.nhost.run/v1/graphql";
const button = document.getElementById("check");
const status = document.getElementById("status");
button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Checking staging endpoint…";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(endpoint, {
      method: "POST", credentials: "omit", cache: "no-store",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({query: "query PackStagingProbe { __typename }"}),
      signal: controller.signal
    });
    const result = await response.json();
    status.textContent = response.ok && result.data && result.data.__typename
      ? "GraphQL endpoint responded. Authentication and permissions are not yet verified."
      : "Endpoint responded but did not permit the probe. Staging remains locked.";
  } catch (_) {
    status.textContent = "Connection could not be verified. Production is unaffected.";
  } finally { clearTimeout(timer); button.disabled = false; }
});
