// Loaded only in the Firefox and Safari packages. Keep the promise-based API
// local to each module so browser globals and injected page functions are untouched.
const api = globalThis.browser;
const manifest = api.runtime.getManifest();
const firefox = Boolean(manifest.sidebar_action);
const unsupported = new Set(
  firefox
    ? []
    : ["downloads", "history", "nativeMessaging", "notifications", "tabGroups"],
);
function permission(method, request) {
  if (request.permissions?.some((p) => unsupported.has(p)))
    return Promise.resolve(false);
  return api.permissions[method](request);
}
const menus = api.menus ?? api.contextMenus;
const managed = {
  async get(key) {
    if (!firefox) return {};
    try {
      return (await api.storage.managed.get(key)) ?? {};
    } catch (e) {
      if (
        /managed storage manifest not found|no managed storage manifest/i.test(
          e.message,
        )
      )
        return {};
      throw e;
    }
  },
};
const overrides = {
  storage: {
    session: api.storage.session,
    local: api.storage.local,
    onChanged: api.storage.onChanged,
    managed,
  },
  permissions: {
    contains: (req) => permission("contains", req),
    request: (req) => permission("request", req),
    getAll: () => api.permissions.getAll(),
    remove: (req) => api.permissions.remove(req),
  },
  scripting: {
    async executeScript(options) {
      const ids = options.target.documentIds;
      if (ids && (ids.length !== 1 || !ids[0]))
        throw Error("Page identity unavailable. Open the original page again.");
      const results = await api.scripting.executeScript(options);
      if (
        !results?.[0]?.documentId ||
        (ids && results[0].documentId !== ids[0])
      )
        throw Error(
          "This browser cannot verify the page. Update it before using page actions.",
        );
      return results;
    },
  },
  contextMenus: menus && {
    onClicked: menus.onClicked,
    create: (item) => menus.create(item),
    removeAll: (done) => menus.removeAll().then(done),
  },
  openTeaPanel: () =>
    firefox ? api.sidebarAction.open() : api.action.openPopup(),
};
export default new Proxy(
  {},
  {
    get: (_, key) =>
      Object.hasOwn(overrides, key) ? overrides[key] : api[key],
  },
);
