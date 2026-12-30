import navigation from "./data/navigation.js";

// Menangani navigasi, bahasa, dan elemen bersama di seluruh halaman.
export function setupSiteShell(onLanguageChange = () => {}) {
  let language = localStorage.getItem("terra-language") === "id" ? "id" : "en";
  const button = document.getElementById("language-toggle");
  const nav = document.getElementById("site-navigation");

  function renderNavigation() {
    if (!nav) return;
    nav.replaceChildren();
    nav.setAttribute("aria-label", language === "id" ? "Navigasi utama" : "Main navigation");

    const currentPage = document.body.dataset.page;
    navigation.forEach(item => {
      const link = document.createElement("a");
      link.href = item.href;
      link.textContent = item.label[language] || item.label.en;
      if (item.id === currentPage) {
        link.classList.add("active");
        link.setAttribute("aria-current", "page");
      }
      nav.append(link);
    });
  }

  function applyLanguage() {
    document.documentElement.lang = language;
    document.querySelectorAll("[data-en][data-id]").forEach(node => {
      node.innerHTML = node.dataset[language];
    });
    if (button) {
      button.textContent = language === "en" ? "ID" : "EN";
      button.setAttribute("aria-label", language === "en" ? "Switch to Indonesian" : "Ganti ke bahasa Inggris");
    }
    renderNavigation();
    const year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();
    onLanguageChange(language);
  }

  if (button) {
    button.addEventListener("click", () => {
      language = language === "en" ? "id" : "en";
      localStorage.setItem("terra-language", language);
      applyLanguage();
    });
  }

  applyLanguage();
  return { getLanguage: () => language };
}
