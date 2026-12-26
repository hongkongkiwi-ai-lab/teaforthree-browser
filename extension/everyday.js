// Only route explicit requests. Free-form questions still go to the conversation.
export function intent(input) {
  const s = input
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[’]/g, "'")
    .replace(/linked\s+in\b/g, "linkedin")
    .replace(/[?.!]+$/, "")
    .trim();
  if (
    /\b(?:not|never|don't|dont|without|why|what|how|explain|instead|except)\b/.test(
      s,
    )
  )
    return;
  if (
    /^(?:(?:hey|please|can you|could you|would you|help me)[, ]+)*mark (?:this|the|my|an?|and|the current|the open|the selected|this open) (?:(?:e-?)?mail|message|conversation)(?: as)? important(?: for me)?(?: please)?$/.test(
      s,
    )
  )
    return "mail";
  if (
    !/\b(?:search|look for|find|show me|go to|goto|plan|shop for|compare)\b/.test(
      s,
    )
  )
    return;
  if (
    /\b(?:jobs?|vacancies|openings|positions|roles)\b/.test(s) &&
    !/\b(?:indeed|glassdoor|apply|application|resume|interview|description)\b/.test(
      s,
    )
  )
    return "jobs";
  if (/\b(?:trip|vacation|flights?|hotels?|holiday)\b/.test(s)) return "travel";
  if (/\b(?:prices?|shopping|deals?|shop for|buy)\b/.test(s)) return "shop";
  if (/\b(?:search the web|search google|google search)\b/.test(s))
    return "web";
}
export const recipes = {
  jobs: [
    "Find jobs on LinkedIn",
    "Role or keywords",
    "Location",
    "LinkedIn",
    "Shortlist up to five matching jobs. Include role, company, location, and listed pay. Flag missing information.",
  ],
  travel: [
    "Plan a trip",
    "Destination",
    "Dates and preferences",
    "Google",
    "Compare the travel options, costs and dates. Note missing details before I book.",
  ],
  shop: [
    "Compare prices",
    "Product",
    "Budget or preferences",
    "Google Shopping",
    "Compare sellers, total cost, shipping and return terms. Flag missing prices.",
  ],
  web: [
    "Search the web",
    "Search terms",
    "Optional details",
    "Google",
    "Summarize the results and show where each claim came from.",
  ],
};
export function searchURL(kind, query, detail) {
  const url = new URL(
    kind === "jobs"
      ? "https://www.linkedin.com/jobs/search/"
      : "https://www.google.com/search",
  );
  if (kind === "jobs") {
    url.searchParams.set("keywords", query.trim());
    if (detail.trim()) url.searchParams.set("location", detail.trim());
  } else {
    url.searchParams.set(
      "q",
      [query.trim(), detail.trim()].filter(Boolean).join(" "),
    );
    if (kind === "shop") url.searchParams.set("tbm", "shop");
  }
  return url.href;
}
export function defaults(kind, text) {
  const s = text
    .replace(
      /^(?:(?:please|hey|can you|could you|would you|help me|go ?to linked\s*in and|find me|find|search the web for|search google for|search for|look for|show me|plan|shop for|compare prices for|a trip to)[, ]+)*/i,
      "",
    )
    .replace(/(?: on linked\s*in| for me| please|[?.!])+$/gi, "")
    .trim();
  if (kind !== "jobs") return [s, ""];
  const [role, place = ""] = s.split(/\s+(?:in|near)\s+/i);
  return [
    role
      .replace(
        /\b(?:jobs?|vacancies|openings|positions|roles)(?: for)?\b/gi,
        "",
      )
      .trim(),
    place,
  ];
}

// Runs in the isolated world. Scope changes to one open Gmail conversation.
export async function gmail(op, key) {
  const fail = (error) => ({ error });
  if (location.origin !== "https://mail.google.com")
    return fail("Open one conversation in Gmail first.");
  const visible = (e) =>
    e.getClientRects().length &&
    !e.closest(
      "[hidden],[aria-hidden=true],[aria-disabled=true],:disabled,.a3s,[contenteditable=true]",
    ) &&
    getComputedStyle(e).visibility === "visible";
  const find = (sel) => [...document.querySelectorAll(sel)].filter(visible);
  const subject = () =>
    find("[role=main] h2.hP, [role=main] h2[data-thread-perm-id]");
  const [heading, ...more] = subject();
  if (
    !heading ||
    more.length ||
    find("[role=main] [role=checkbox][aria-checked=true]").length
  )
    return fail("Open just one Gmail conversation, then try again.");
  const title = heading.innerText.trim();
  if (!title) return fail("I couldn’t confirm the conversation title.");
  const control = () =>
    find("[role=main] [role=button], [role=main] button, [role=main] .pH")
      .filter((e) => !e.closest("[data-message-id],tr,[role=row]"))
      .map((e) => ({
        e,
        label: (
          e.getAttribute("aria-label") ||
          e.getAttribute("data-tooltip") ||
          e.title ||
          ""
        ).trim(),
      }));
  const marked = () =>
    control().some(({ label }) =>
      /^(?:mark as (?:not important|unimportant)|important(?:[.: ]|$))/i.test(
        label,
      ),
    );
  const targets = control().filter(({ label }) =>
    /^(?:mark as important|not important(?:[.: ].*)?)$/i.test(label),
  );
  if (marked())
    return { status: "Gmail shows this conversation as important." };
  if (targets.length !== 1)
    return fail(
      "I couldn’t identify one importance marker. In Gmail, open More and choose Mark as important. Starring is a separate action.",
    );
  const e = targets[0].e;
  if (op === "preview") {
    globalThis.__teaMail = {
      key,
      e,
      heading,
      title,
      url: location.href,
      time: Date.now(),
    };
    return { title };
  }
  const saved = globalThis.__teaMail;
  delete globalThis.__teaMail;
  if (
    op !== "apply" ||
    saved?.key !== key ||
    e !== saved.e ||
    heading !== saved.heading ||
    title !== saved.title ||
    location.href !== saved.url ||
    Date.now() - saved.time > 60000
  )
    return fail("The conversation changed. Review it again.");
  e.click();
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 125));
    if (
      location.href !== saved.url ||
      subject().length !== 1 ||
      subject()[0] !== heading ||
      heading.innerText.trim() !== title
    )
      break;
    if (marked())
      return { status: "Gmail now shows this conversation as important." };
  }
  return fail(
    "I couldn’t verify the change. Check the importance marker before trying again.",
  );
}
