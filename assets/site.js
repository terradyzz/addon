import addons from "./data/addon-index.js";
import news from "./data/news-data.js";
import socialLinks from "./data/social-links.js";
import { setupSiteShell } from "./site-shell.js";

(() => {
  let language = "en";
  const textFor = value => typeof value === "string" ? value : (value?.[language] || value?.en || "");
  const safeDate = value => value && !String(value).startsWith("EDIT ") ? value : (language === "id" ? "Tanggal belum diisi" : "Date not set");
  const el = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };

  function renderSocialLinks() {
    const root = document.getElementById("social-links");
    if (!root) return;
    root.replaceChildren();

    // Platform umum dikenali dari domain. Platform lain dapat ditambahkan
    // melalui properti `icon` pada assets/data/social-links.js.
    const platforms = {
      "youtube.com": { name: "YouTube", icon: "youtube", color: "FF0033" },
      "youtu.be": { name: "YouTube", icon: "youtube", color: "FF0033" },
      "instagram.com": { name: "Instagram", icon: "instagram", color: "E4405F" },
      "tiktok.com": { name: "TikTok", icon: "tiktok", color: "000000" },
      "x.com": { name: "X", icon: "x", color: "FFFFFF" },
      "twitter.com": { name: "X", icon: "x", color: "FFFFFF" },
      "facebook.com": { name: "Facebook", icon: "facebook", color: "0866FF" },
      "reddit.com": { name: "Reddit", icon: "reddit", color: "FF4500" },
      "discord.com": { name: "Discord", icon: "discord", color: "5865F2" },
      "discord.gg": { name: "Discord", icon: "discord", color: "5865F2" },
      "twitch.tv": { name: "Twitch", icon: "twitch", color: "9146FF" },
      "github.com": { name: "GitHub", icon: "github", color: "FFFFFF" },
      "threads.net": { name: "Threads", icon: "threads", color: "FFFFFF" },
      "bsky.app": { name: "Bluesky", icon: "bluesky", color: "1185FE" },
      "linktr.ee": { name: "Linktree", icon: "linktree", color: "43E55E" }
    };

    const findPlatform = host => {
      const entry = Object.entries(platforms).find(([domain]) => host === domain || host.endsWith(`.${domain}`));
      return entry?.[1] || null;
    };

    socialLinks.forEach(item => {
      if (!item?.url) return;
      let parsed;
      try { parsed = new URL(item.url); } catch { return; }
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return;

      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      const detected = findPlatform(host);
      const iconSlug = item.icon || detected?.icon;
      if (!iconSlug) return;

      const platformName = item.label || detected?.name || host;
      const color = String(item.color || detected?.color || "").replace(/^#/, "");
      const link = el("a", "social-link");
      link.href = parsed.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", platformName);
      link.title = platformName;

      const icon = el("img", "social-icon");
      icon.src = `https://cdn.simpleicons.org/${encodeURIComponent(iconSlug)}${color ? `/${color}` : ""}`;
      icon.alt = "";
      icon.width = 24;
      icon.height = 24;
      icon.loading = "lazy";
      icon.addEventListener("error", () => {
        link.remove();
        const section = root.closest(".social-section");
        if (section) section.hidden = root.childElementCount === 0;
      });
      link.append(icon);
      root.append(link);
    });

    const section = root.closest(".social-section");
    if (section) section.hidden = root.childElementCount === 0;
  }

  const catalogueState = {
    query: "",
    categories: [],
    tags: [],
    draftCategories: [],
    draftTags: [],
    debounce: null,
    initialized: false
  };

  const categoryOptions = [
    "Characters", "Abilities & Skills", "Technology", "Items & Equipment",
    "Blocks & Decoration", "World & Environment", "UI & Resource Packs",
    "Gameplay & Mechanics"
  ];

  const categoriesOf = addon => {
    const value = addon?.category;
    return (Array.isArray(value) ? value : value ? [value] : [])
      .filter(item => typeof item === "string" && item.trim())
      .map(item => item.trim());
  };
  const tagsOf = addon => (Array.isArray(addon?.tags) ? addon.tags : [])
    .filter(item => typeof item === "string" && item.trim())
    .map(item => item.trim());
  const uniqueSorted = values => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const categoryLabels = {
    "Characters": "Karakter",
    "Abilities & Skills": "Kemampuan & Keahlian",
    "Technology": "Teknologi",
    "Items & Equipment": "Item & Perlengkapan",
    "Blocks & Decoration": "Blok & Dekorasi",
    "World & Environment": "Dunia & Lingkungan",
    "UI & Resource Packs": "UI & Resource Pack",
    "Gameplay & Mechanics": "Gameplay & Mekanika"
  };
  const displayCategory = value => language === "id" ? (categoryLabels[value] || value) : value;
  const normalizeSearch = value => String(value || "").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  function updateFilterCount() {
    const count = catalogueState.categories.length + catalogueState.tags.length;
    const badge = document.getElementById("active-filter-count");
    if (!badge) return;
    badge.hidden = count === 0;
    badge.textContent = String(count);
    const button = document.getElementById("addon-filter-open");
    if (button) button.setAttribute("aria-label", language === "id"
      ? `Filter, ${count} pilihan aktif`
      : `Filter, ${count} active selections`);
  }

  function updateResultsCount(count, total) {
    const target = document.getElementById("addon-results-count");
    if (!target) return;
    target.textContent = language === "id"
      ? `${count} dari ${total} add-on`
      : `${count} of ${total} add-ons`;
  }

  function matchesCatalogue(addon) {
    const query = normalizeSearch(catalogueState.query);
    const searchText = normalizeSearch([
      addon.name,
      textFor(addon.description),
      addon.description?.en,
      addon.description?.id,
      ...categoriesOf(addon),
      ...tagsOf(addon)
    ].filter(Boolean).join(" "));
    const queryMatches = !query || query.split(/\s+/).every(term => searchText.includes(term));
    const addonCategories = categoriesOf(addon);
    const addonTags = tagsOf(addon);
    const categoryMatches = !catalogueState.categories.length || catalogueState.categories.some(item => addonCategories.includes(item));
    const tagMatches = !catalogueState.tags.length || catalogueState.tags.some(item => addonTags.includes(item));
    return queryMatches && categoryMatches && tagMatches;
  }

  function renderEmptyState(grid, noMatches) {
    const state = el("div", "empty-state catalogue-empty");
    const heading = el("h2", "", noMatches
      ? (language === "id" ? "Add-on tidak ditemukan" : "No add-ons found")
      : (language === "id" ? "Belum ada add-on" : "No add-ons yet"));
    const message = el("p", "", noMatches
      ? (language === "id" ? "Tidak ada add-on yang cocok dengan pencarian atau filter Anda." : "We couldn't find any add-ons matching your search or filters.")
      : (language === "id" ? "Add-on yang diterbitkan akan muncul di sini." : "Published add-ons will appear here."));
    state.append(el("div", "empty-mark", noMatches ? "⌕" : "＋"), heading, message);
    if (noMatches) {
      const clear = el("button", "empty-clear-button", language === "id" ? "Hapus pencarian & filter" : "Clear search & filters");
      clear.type = "button";
      clear.addEventListener("click", clearCatalogue);
      state.append(clear);
    }
    grid.append(state);
  }

  function renderAddons() {
    const grid = document.getElementById("addon-grid");
    if (!grid) return;
    grid.replaceChildren();
    const filtered = addons.filter(matchesCatalogue);
    updateResultsCount(filtered.length, addons.length);
    updateFilterCount();

    filtered.forEach(addon => {
      const card = el("article", "addon-card");
      const art = el("div", "card-art");
      if (addon.cover) {
        const img = el("img", "addon-cover");
        img.src = addon.cover;
        img.alt = addon.name + " cover";
        img.loading = "lazy";
        img.onerror = () => { img.remove(); art.classList.add("no-cover"); };
        art.append(img);
      } else art.classList.add("no-cover");

      const body = el("div", "card-body");
      const categories = categoriesOf(addon);
      const categoryLine = el("div", "card-categories");
      (categories.length ? categories : [language === "id" ? "Add-on" : "Add-on"]).forEach(category => {
        categoryLine.append(el("span", "tag", displayCategory(category)));
      });
      body.append(categoryLine);
      body.append(el("h2", "", addon.name));
      body.append(el("p", "addon-description", textFor(addon.description)));
      const link = el("a", "text-link", language === "id" ? "Lihat detail →" : "View details →");
      link.href = `addon-detail.html?id=${encodeURIComponent(addon.id)}`;
      body.append(link);
      card.append(art, body);
      grid.append(card);
    });

    if (!addons.length) renderEmptyState(grid, false);
    else if (!filtered.length) renderEmptyState(grid, true);
  }

  function renderFilterOptions() {
    const categoryRoot = document.getElementById("category-filter-options");
    const tagRoot = document.getElementById("tag-filter-options");
    if (!categoryRoot || !tagRoot) return;
    categoryRoot.replaceChildren();
    tagRoot.replaceChildren();

    const categories = uniqueSorted([...categoryOptions, ...addons.flatMap(categoriesOf)]);
    categories.forEach((category, index) => {
      const label = el("label", "category-option");
      const checkbox = el("input", "");
      checkbox.type = "checkbox";
      checkbox.value = category;
      checkbox.checked = catalogueState.draftCategories.includes(category);
      checkbox.id = `filter-category-${index}`;
      checkbox.addEventListener("change", () => {
        catalogueState.draftCategories = checkbox.checked
          ? [...catalogueState.draftCategories, category]
          : catalogueState.draftCategories.filter(item => item !== category);
      });
      label.append(checkbox, el("span", "", displayCategory(category)));
      categoryRoot.append(label);
    });

    const tags = uniqueSorted(addons.flatMap(tagsOf));
    if (!tags.length) {
      tagRoot.append(el("p", "filter-empty-note", language === "id" ? "Belum ada tag yang tersedia." : "No tags available yet."));
      return;
    }
    tags.forEach(tag => {
      const button = el("button", "filter-chip", tag);
      button.type = "button";
      button.setAttribute("aria-pressed", String(catalogueState.draftTags.includes(tag)));
      button.addEventListener("click", () => {
        const selected = catalogueState.draftTags.includes(tag);
        catalogueState.draftTags = selected
          ? catalogueState.draftTags.filter(item => item !== tag)
          : [...catalogueState.draftTags, tag];
        button.setAttribute("aria-pressed", String(!selected));
      });
      tagRoot.append(button);
    });
  }

  function openFilterDialog() {
    const dialog = document.getElementById("addon-filter-dialog");
    if (!dialog) return;
    catalogueState.draftCategories = [...catalogueState.categories];
    catalogueState.draftTags = [...catalogueState.tags];
    renderFilterOptions();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeFilterDialog() {
    const dialog = document.getElementById("addon-filter-dialog");
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  function clearCatalogue() {
    window.clearTimeout(catalogueState.debounce);
    catalogueState.query = "";
    catalogueState.categories = [];
    catalogueState.tags = [];
    catalogueState.draftCategories = [];
    catalogueState.draftTags = [];
    const input = document.getElementById("addon-search-input");
    if (input) input.value = "";
    closeFilterDialog();
    renderAddons();
  }

  function applyFilters() {
    catalogueState.categories = [...catalogueState.draftCategories];
    catalogueState.tags = [...catalogueState.draftTags];
    closeFilterDialog();
    renderAddons();
  }

  function setupAddonCatalogue() {
    if (catalogueState.initialized) return;
    catalogueState.initialized = true;
    const form = document.getElementById("addon-search-form");
    const input = document.getElementById("addon-search-input");
    const filterButton = document.getElementById("addon-filter-open");
    const closeButton = document.getElementById("filter-dialog-close");
    const applyButton = document.getElementById("filter-apply");
    const clearButton = document.getElementById("filter-clear-all");
    const dialog = document.getElementById("addon-filter-dialog");

    const runSearch = () => {
      catalogueState.query = input?.value || "";
      renderAddons();
    };
    if (input) {
      input.addEventListener("input", () => {
        window.clearTimeout(catalogueState.debounce);
        catalogueState.debounce = window.setTimeout(runSearch, 280);
      });
    }
    if (form) form.addEventListener("submit", event => {
      event.preventDefault();
      window.clearTimeout(catalogueState.debounce);
      runSearch();
    });
    if (filterButton) filterButton.addEventListener("click", openFilterDialog);
    if (closeButton) closeButton.addEventListener("click", closeFilterDialog);
    if (applyButton) applyButton.addEventListener("click", applyFilters);
    if (clearButton) clearButton.addEventListener("click", clearCatalogue);
    if (dialog) dialog.addEventListener("click", event => {
      if (event.target === dialog) closeFilterDialog();
    });
    if (input) {
      input.addEventListener("search", () => {
        window.clearTimeout(catalogueState.debounce);
        runSearch();
      });
    }
  }

  function renderChangelog(target, path) {
    if (!target) return;
    target.replaceChildren();
    if (!path) {
      target.append(el("p", "empty-note", language === "id" ? "Catatan perubahan belum tersedia untuk versi ini." : "No changelog is available for this version."));
      return;
    }
    fetch(path)
      .then(response => { if (!response.ok) throw new Error("Changelog not found"); return response.text(); })
      .then(raw => {
        target.replaceChildren();
        const lines = raw.replace(/\r/g, "").split("\n");
        let list = null;
        let lastMainItem = null;
        const flush = () => {
          if (list) target.append(list);
          list = null;
          lastMainItem = null;
        };
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) { flush(); continue; }

          const heading = trimmed.match(/^===\s*(.*?)\s*===$/);
          if (heading) {
            flush();
            target.append(el("h3", "changelog-heading", heading[1]));
            continue;
          }

          const nestedBullet = line.match(/^\s+-\s*(.*)$/);
          if (nestedBullet && list && lastMainItem) {
            let nestedList = lastMainItem.querySelector(".changelog-subitems");
            if (!nestedList) {
              nestedList = el("ul", "changelog-subitems");
              lastMainItem.append(nestedList);
            }
            nestedList.append(el("li", "", nestedBullet[1]));
            continue;
          }

          if (trimmed.startsWith("•")) {
            if (!list) list = el("ul", "changelog-items");
            lastMainItem = el("li", "", trimmed.slice(1).trim());
            list.append(lastMainItem);
            continue;
          }

          flush();
          target.append(el("h4", "changelog-subtitle", trimmed));
        }
        flush();
        if (!raw.trim()) target.append(el("p", "empty-note", language === "id" ? "Berkas changelog kosong." : "The changelog file is empty."));
      })
      .catch(() => target.append(el("p", "empty-note", language === "id" ? "Changelog tidak dapat dimuat." : "Changelog could not be loaded.")));
  }

  function renderDetail() {
    const root = document.getElementById("detail-content");
    if (!root) return;
    const id = new URLSearchParams(location.search).get("id") || addons[0]?.id;
    const addon = addons.find(item => item.id === id);
    const previousVersion = root.querySelector(".version-picker select")?.value;
    root.replaceChildren();
    if (!addon) {
      root.append(el("div", "empty-state", language === "id" ? "Add-on tidak ditemukan." : "Add-on not found."));
      return;
    }

    document.title = `${addon.name} — Terra Dyzz`;
    const eyebrow = el("p", "eyebrow", `${categoriesOf(addon).map(displayCategory).join(" · ") || "ADD-ON"} / TERRA DYZZ`);
    const title = el("h1", "page-title", addon.name);
    const statusLabels = {
      "Released": { en: "Released", id: "Dirilis", className: "released" },
      "Coming Soon": { en: "Coming Soon", id: "Segera Hadir", className: "coming-soon" },
      "In Development": { en: "In Development", id: "Dalam Pengembangan", className: "in-development" },
      "Beta": { en: "Beta", id: "Beta", className: "beta" },
      "On Hold": { en: "On Hold", id: "Ditangguhkan", className: "on-hold" },
      "Discontinued": { en: "Discontinued", id: "Dihentikan", className: "discontinued" }
    };
    const statusInfo = statusLabels[addon.status];
    const statusBadge = statusInfo
      ? el("span", `addon-status addon-status-${statusInfo.className}`, statusInfo[language] || statusInfo.en)
      : null;
    const banner = el("div", "detail-banner");
    if (addon.cover) {
      const img = el("img", "detail-cover");
      img.src = addon.cover;
      img.alt = addon.name + " cover";
      img.onerror = () => img.remove();
      banner.append(img);
    } else banner.append(el("span", "", "TERRA DYZZ"));

    const columns = el("div", "detail-columns");
    const section = el("section");
    section.append(el("p", "eyebrow", language === "id" ? "RINGKASAN" : "OVERVIEW"));
    section.append(el("h2", "", language === "id" ? "Tentang proyek ini" : "About this project"));
    section.append(el("p", "", textFor(addon.description)));
    const addonTags = tagsOf(addon);
    if (addonTags.length) {
      const tagSection = el("div", "detail-tags-section");
      tagSection.append(el("h3", "detail-tags-heading", language === "id" ? "TAG" : "TAGS"));
      const tagList = el("div", "detail-tags");
      addonTags.forEach(tag => tagList.append(el("span", "detail-tag", tag)));
      tagSection.append(tagList);
      section.append(tagSection);
    }

    const releaseHeading = el("div", "release-heading");
    releaseHeading.append(el("h2", "", language === "id" ? "Catatan perubahan" : "Changelog"));
    const label = el("label", "version-picker");
    label.append(el("span", "", language === "id" ? "Versi" : "Version"));
    const select = el("select", "");
    select.setAttribute("aria-label", language === "id" ? "Pilih versi add-on" : "Select add-on version");
    (addon.versions || []).forEach(version => {
      const option = el("option", "", "v" + version.version);
      option.value = version.version;
      select.append(option);
    });
    label.append(select);
    releaseHeading.append(label);
    section.append(releaseHeading);

    const date = el("p", "release-date");
    const changelog = el("div", "changelog-content");
    section.append(date, changelog);

    const aside = el("aside", "download-panel");
    aside.hidden = true;
    aside.append(el("p", "eyebrow", language === "id" ? "BERKAS TERSEDIA" : "AVAILABLE FILES"));
    aside.append(el("h2", "", language === "id" ? "Unduhan" : "Downloads"));
    aside.append(el("p", "download-intro", language === "id" ? "Pilih berkas yang sesuai dengan versi Minecraft Anda." : "Choose the file that matches your Minecraft version."));
    const downloads = el("div", "download-list");
    aside.append(downloads);

    function selectVersion() {
      const version = (addon.versions || []).find(entry => entry.version === select.value);
      if (!version) return;
      date.textContent = safeDate(version.date);
      renderChangelog(changelog, version.changelog);
      downloads.replaceChildren();
      const availableDownloads = Array.isArray(version.downloads) ? version.downloads : [];
      const hasDownloads = availableDownloads.length > 0;
      aside.hidden = !hasDownloads;
      columns.classList.toggle("without-downloads", !hasDownloads);
      availableDownloads.forEach(file => {
        const [name, type, compatibility, provider, url] = file;
        const card = el("article", "download-item");
        card.append(el("h3", "", name || type || "Download"));
        const meta = el("div", "download-meta");
        [type, compatibility].filter(Boolean).forEach(value => meta.append(el("span", "", value)));
        card.append(meta);
        if (provider) card.append(el("p", "download-provider", (language === "id" ? "Penyedia: " : "Provider: ") + provider));
        if (url && /^https?:\/\//i.test(url)) {
          const link = el("a", "download-link", language === "id" ? "Unduh berkas ↗" : "Download file ↗");
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          card.append(link);
        } else card.append(el("span", "download-unavailable", language === "id" ? "Tautan belum ditambahkan" : "Download link not added yet"));
        downloads.append(card);
      });
    }

    if (!(addon.versions || []).length) {
      aside.hidden = true;
      columns.classList.add("without-downloads");
      select.disabled = true;
      date.textContent = language === "id" ? "Belum ada versi yang diterbitkan." : "No versions published yet.";
    } else {
      const preferred = (addon.versions || []).find(version => version.version === previousVersion);
      select.value = preferred?.version || addon.versions[0].version;
      select.addEventListener("change", selectVersion);
    }

    columns.append(section, aside);
    root.append(eyebrow, title);
    if (statusBadge) root.append(statusBadge);
    root.append(banner, columns);
    if (addon.versions?.length) selectVersion();
  }

  function renderNews() {
    const grid = document.getElementById("news-grid");
    if (!grid) return;
    grid.replaceChildren();
    news.forEach(item => {
      const card = el("article", "addon-card");
      const art = el("div", "card-art");
      if (item.cover) {
        const img = el("img", "addon-cover");
        img.src = item.cover;
        img.alt = "";
        img.loading = "lazy";
        art.append(img);
      } else art.classList.add("no-cover");

      const body = el("div", "card-body");
      body.append(el("span", "tag", item.date || (language === "id" ? "Pembaruan" : "Update")));
      body.append(el("h2", "", textFor(item.title)));
      body.append(el("p", "", textFor(item.summary)));
      if (item.content) {
        const link = el("a", "text-link", language === "id" ? "Baca pembaruan →" : "Read update →");
        link.href = `news-detail.html?id=${encodeURIComponent(item.id)}`;
        body.append(link);
      }
      card.append(art, body);
      grid.append(card);
    });
    if (!news.length) {
      const empty = el("div", "empty-state");
      empty.append(el("h2", "", language === "id" ? "Belum ada pembaruan" : "No updates published yet"));
      empty.append(el("p", "", language === "id" ? "Pembaruan baru akan muncul di sini setelah diterbitkan." : "New updates will appear here when published."));
      grid.append(empty);
    }
  }

  setupAddonCatalogue();
  setupSiteShell(nextLanguage => {
    language = nextLanguage;
    const searchInput = document.getElementById("addon-search-input");
    if (searchInput) searchInput.placeholder = language === "id" ? searchInput.dataset.placeholderId : searchInput.dataset.placeholderEn;
    document.querySelectorAll("[data-aria-en][data-aria-id]").forEach(node => node.setAttribute("aria-label", language === "id" ? node.dataset.ariaId : node.dataset.ariaEn));
    renderAddons();
    renderDetail();
    renderNews();
    renderSocialLinks();
  });
})();
