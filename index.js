function initTheme() {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const toggle = document.querySelector("#theme");

  function apply(dark) {
    const theme = dark ? "dark" : "light";
    if (dark === system.matches) delete root.dataset.theme;
    else root.dataset.theme = theme;
    root.style.colorScheme = theme;
    toggle.setAttribute("aria-pressed", dark);
    try {
      if (root.dataset.theme) localStorage.setItem("theme", theme);
      else localStorage.removeItem("theme");
    } catch {}
  }

  let saved;
  try { saved = localStorage.getItem("theme"); } catch {}
  apply(saved ? saved === "dark" : system.matches);
  system.onchange = () => apply(system.matches);
  toggle.onclick = () => apply(root.style.colorScheme !== "dark");
  toggle.hidden = false;
}

initTheme();

const { parse, test } = await import("https://esm.sh/liqe@3.8.12?bundle");

const filters = document.querySelector("#filters");
const query = filters.querySelector("input");
const status = filters.querySelector("#status");
const tabs = filters.querySelectorAll("button");
const defaultQuery = tabs[0].value;
const entries = [...document.querySelectorAll("article")].map(element => ({
  element,
  type: element.dataset.type,
  year: Number(element.dataset.year) || null,
  text: [...element.querySelectorAll("h3, p, li, [data-meta] > *, [data-date]")]
    .map(part => part.textContent).join(" ").toLowerCase()
}));

function compile(node) {
  const { type, expression, field } = node;
  if (type === "ParenthesizedExpression") return compile(expression);
  if (type === "UnaryOperator") {
    const matches = compile(node.operand);
    return entry => !matches(entry);
  }
  if (type === "LogicalExpression") {
    const left = compile(node.left);
    const right = compile(node.right);
    return node.operator.operator === "OR"
      ? entry => left(entry) || right(entry)
      : entry => left(entry) && right(entry);
  }

  if (field.name === "year" && (expression.range || typeof expression.value === "number")) {
    return entry => entry.year !== null && test(node, { year: entry.year });
  }
  if (expression.type !== "LiteralExpression") throw new Error("Unsupported expression");
  const term = String(expression.value).toLowerCase();
  if (field.name === "type") return entry => entry.type === term;
  if (field.type === "ImplicitField") return entry => entry.text.includes(term);
  throw new Error("Unknown field");
}

function render(historyMode) {
  const text = query.value.trim();
  for (const tab of tabs) tab.setAttribute("aria-pressed", tab.value === text);

  try {
    if (text.length > query.maxLength) throw new Error("Too long");
    const matches = text ? compile(parse(text)) : () => true;
    const visible = entries.map(matches);
    entries.forEach(({ element }, i) => { element.hidden = !visible[i]; });
    status.textContent = visible.some(Boolean) ? "" : "No matches.";
    delete status.dataset.error;
  } catch {
    status.dataset.error = "true";
    status.textContent = "Incomplete or unsupported filter.";
    return;
  }

  if (!historyMode) return;
  const url = new URL(location.href);
  if (text === defaultQuery) url.searchParams.delete("q");
  else url.searchParams.set("q", text);
  if (url.href !== location.href) history[historyMode](null, "", url);
}

let typing = false;
for (const tab of tabs) {
  tab.onclick = () => {
    query.value = tab.value;
    render("pushState");
  };
}
query.oninput = () => {
  render(typing ? "replaceState" : "pushState");
  typing = true;
};
query.onblur = () => { typing = false; };

function restore() {
  query.value = new URL(location.href).searchParams.get("q") ?? defaultQuery;
  typing = false;
  render();
}

window.addEventListener("popstate", restore);
restore();
filters.hidden = false;
