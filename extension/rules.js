export function ruleKey(url) {
  return "tea-site:" + new URL(url).hostname;
}
export async function siteRule(url) {
  const key = ruleKey(url);
  return (await chrome.storage.local.get(key))[key] || "review";
}
export async function allow(url, write = false) {
  const rule = await siteRule(url);
  if (rule === "blocked" || (write && rule === "read"))
    throw Error(
      "Site access restricts this action. Check Tools → Site access.",
    );
}
