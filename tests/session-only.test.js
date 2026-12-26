import test from "node:test";
import assert from "node:assert/strict";

test("without protected local storage, pairing only reads and writes the session", async (t) => {
  const state = {};
  globalThis.chrome = {
    storage: {
      local: {
        get: () => assert.fail("unprotected credentials must not be read"),
        set: () => assert.fail("credentials must not be persisted"),
        remove: async () => {},
      },
      session: {
        get: async () => ({ ...state }),
        set: async (values) => Object.assign(state, values),
      },
    },
  };
  t.after(() => delete globalThis.chrome);
  const { connections, storeAccount } =
    await import("../extension/accounts.js");
  assert.deepEqual(await connections(), []);
  const account = {
    id: "session",
    remember: false,
    expires: Date.now() + 60000,
  };
  await storeAccount(account);
  assert.deepEqual(await connections(), [account]);
  await assert.rejects(
    storeAccount({ ...account, remember: true }),
    /session-only/,
  );
});
