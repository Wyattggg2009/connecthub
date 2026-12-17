/* Staging-only Nhost transport. Not loaded by production pages. */
(function (root) {
  "use strict";
  const auth = "https://youlkhqgkymnkcsrvhmk.auth.us-east-1.nhost.run/v1";
  const graphql = "https://youlkhqgkymnkcsrvhmk.hasura.us-east-1.nhost.run/v1/graphql";
  function createClient(fetcher = root.fetch.bind(root)) {
    let session = null;
    async function post(url, body, token) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const headers = {"Content-Type":"application/json"};
        if (token) headers.Authorization = "Bearer " + token;
        const response = await fetcher(url, {method:"POST",headers,body:JSON.stringify(body),credentials:"omit",cache:"no-store",signal:controller.signal});
        if (!response.ok) throw new Error("Staging request failed (" + response.status + ")");
        return await response.json();
      } finally { clearTimeout(timer); }
    }
    return Object.freeze({
      async signInSynthetic(email,password) {
        if (!/^migration-test-[a-z0-9-]+@example\.com$/i.test(email)) throw new Error("Only synthetic migration accounts are permitted.");
        session = null;
        const result = await post(auth+"/signin/email-password",{email,password});
        const s = result.session;
        if (!s || !s.accessToken || !s.refreshToken || !s.user || !s.user.id || s.user.email !== email) throw new Error("Unexpected authentication response.");
        session = s;
        return {id:s.user.id};
      },
      async probe() {
        if (!session) throw new Error("Synthetic login required.");
        const result = await post(graphql,{query:"query PackAuthenticatedProbe { __typename }"},session.accessToken);
        if (result.errors || !result.data || !result.data.__typename) throw new Error("GraphQL probe rejected.");
        return true;
      },
      async signOut() {
        const old = session;
        session = null;
        if (old) await post(auth+"/signout",{refreshToken:old.refreshToken,all:true},old.accessToken);
      }
    });
  }
  root.PackNhostStaging = Object.freeze({createClient});
})(globalThis);
