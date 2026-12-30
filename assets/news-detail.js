import news from "./data/news-data.js";
import { setupSiteShell } from "./site-shell.js";

const item = news.find(entry => entry.id === new URLSearchParams(location.search).get("id"));
const root = document.getElementById("news-article");
const make = (tag, className, value) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
};
const textFor = (value, language) => typeof value === "string" ? value : (value?.[language] || value?.en || "");

function renderArticle(language) {
  if (!root) return;
  root.replaceChildren();
  if (!item) {
    document.title = language === "id" ? "Pembaruan — Terra Dyzz" : "Updates — Terra Dyzz";
    root.append(make("p", "empty-state", language === "id" ? "Pembaruan tidak ditemukan." : "Update not found."));
    return;
  }

  const title = textFor(item.title, language);
  document.title = `${title} — Terra Dyzz`;
  root.append(make("p", "eyebrow", item.date || (language === "id" ? "PEMBARUAN" : "UPDATE")));
  root.append(make("h1", "page-title", title));

  if (item.cover) {
    const image = make("img", "news-cover");
    image.src = item.cover;
    image.alt = "";
    root.append(image);
  }

  const content = textFor(item.content, language);
  if (content) {
    const body = make("div", "news-content");
    content.split(/\n{2,}/).forEach(paragraph => body.append(make("p", "", paragraph)));
    root.append(body);
  }
}

setupSiteShell(renderArticle);
