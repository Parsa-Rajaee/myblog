// Without JavaScript each topic links to its section in the full guide.
(() => {
  const links = Array.from(document.querySelectorAll(".guide-topics a"));
  const paths = document.querySelectorAll(".guide-path");

  function showTopic() {
    const active = links.find(link => link.hash === location.hash) || links[0];
    for (const link of links) {
      if (link === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    for (const path of paths) {
      path.hidden = "#" + path.id !== active.hash;
    }
  }

  for (const link of links) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState(history.state, "", link.hash);
      showTopic();
    });
  }
  window.addEventListener("hashchange", showTopic);
  showTopic();
})();
