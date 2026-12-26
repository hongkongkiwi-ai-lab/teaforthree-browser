export function ruleKey(url) {
  return "tea-site:" + new URL(url).hostname;
}
export async function siteRule(url) {
  const key = ruleKey(url);
  return (await chrome.storage.local.get(key))[key] || "review";
}
export async function allow(url, write = false, feature) {
  await policyCheck(url, write, feature);
  const rule = await siteRule(url);
  if (rule === "blocked" || (write && rule === "read"))
    throw Error(
      "Site access restricts this action. Check Tools → Site access.",
    );
}
export function restrict(policy, url, write, feature) {
  if (
    (url && policy.BlockedOrigins?.includes(new URL(url).origin)) ||
    (write && policy.ReadOnly) ||
    (feature && policy["Disable" + feature])
  )
    throw Error("Restricted by your administrator.");
}
export async function policyCheck(url, write = false, feature) {
  restrict(await chrome.storage.managed.get(null), url, write, feature);
}
