(() => {
  const finder = document.querySelector(".finder");
  const openButton = document.querySelector(".jump");
  const menu = document.querySelector(".mobile-menu");
  const search = finder.querySelector("input");
  const results = Array.from(finder.querySelectorAll("nav a"));
  const noResults = finder.querySelector(".no-results");
  if (typeof finder.showModal !== "function") return;
  openButton.hidden = false;
  openButton.querySelector("kbd").textContent = /Mac|iPhone|iPad/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";

  function filterResults() {
    const query = search.value.trim().toLowerCase();
    for (const link of results) link.hidden = !link.textContent.toLowerCase().includes(query);
    noResults.hidden = results.some(link => !link.hidden);
  }
  function openFinder() {
    menu.open = false;
    search.value = "";
    filterResults();
    finder.showModal();
    search.focus();
  }
  openButton.addEventListener("click", openFinder);
  finder.querySelector(".finder-close").addEventListener("click", () => finder.close());
  finder.addEventListener("click", event => {
    if (event.target.closest("a")) finder.close();
    if (event.target === finder) {
      const box = finder.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) finder.close();
    }
  });
  search.addEventListener("input", filterResults);
  search.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "Enter") {
      const first = results.find(link => !link.hidden);
      if (first) {
        event.preventDefault();
        if (event.key === "Enter") first.click();
        else first.focus();
      }
    }
  });
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (finder.open) finder.close(); else openFinder();
    }
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  document.addEventListener("click", event => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest("a"))) menu.open = false;
  });
})();
