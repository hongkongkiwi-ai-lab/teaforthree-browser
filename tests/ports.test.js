import test from "node:test";
import assert from "node:assert/strict";

for (const firefox of [true, false])
  test(
    firefox
      ? "Firefox sidebar and document checks"
      : "Safari popup and limited permissions",
    async (t) => {
      let opened = 0,
        injections = 0;
      globalThis.browser = {
        runtime: { getManifest: () => (firefox ? { sidebar_action: {} } : {}) },
        sidebarAction: { open: () => opened++ },
        action: { openPopup: () => opened++ },
        storage: { managed: { get: async () => ({ ReadOnly: true }) } },
        permissions: { contains: async () => true },
        scripting: {
          executeScript: async () => {
            injections++;
            return [{ documentId: "one" }];
          },
        },
      };
      t.after(() => delete globalThis.browser);
      const { default: api } = await import(
        "../ports/platform.js?firefox=" + firefox
      );
      api.openTeaPanel();
      assert.equal(opened, 1);
      assert.equal(
        await api.permissions.contains({ permissions: ["downloads"] }),
        firefox,
      );
      assert.equal(
        await api.permissions.contains({ permissions: ["nativeMessaging"] }),
        firefox,
      );
      assert.deepEqual(
        await api.storage.managed.get(null),
        firefox ? { ReadOnly: true } : {},
      );
      const apply = (id) =>
        api.scripting.executeScript({ target: { documentIds: [id] } });
      await assert.rejects(apply(undefined));
      assert.equal(injections, 0);
      await assert.rejects(apply("two"));
      assert.equal((await apply("one"))[0].documentId, "one");
    },
  );
