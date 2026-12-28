(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  $(".theme").onclick = () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark"; try { localStorage.theme = root.dataset.theme } catch (e) {}
  };
  $(".menu").onclick = () => document.body.classList.toggle("nav");
  document.addEventListener("click", e => { if (document.body.classList.contains("nav") && !e.target.closest(".side,.menu")) document.body.classList.remove("nav") });

  // slots with several possible items take turns, all on the same beat
  const cyc = $$("[data-cycle]"); let beat = 0, still = null;
  if (cyc.length) setInterval(() => { beat++; for (const s of cyc) { if (s.matches(":hover")) continue; const c = s.children; for (let i = 0; i < c.length; i++) c[i].hidden = i !== beat % c.length } }, 1500);

  // build guides: scene buttons, and the captions follow the film
  for (const g of $$(".guide")) {
    const scenes = $$(".scene", g), tabs = $$("nav button", g);
    const show = n => { scenes.forEach((s, i) => { s.hidden = i !== n; if (i !== n) $("video", s).pause() }); tabs.forEach((t, i) => t.classList.toggle("on", i === n)) };
    tabs.forEach((t, i) => t.onclick = () => { show(i); $("video", scenes[i]).play() });
    scenes.forEach(s => {
      const v = $("video", s), li = $$("li", s);
      v.ontimeupdate = () => { let last = -1; li.forEach((l, i) => { if (v.currentTime >= +l.dataset.a - .05) last = i }); li.forEach((l, i) => l.classList.toggle("on", i === last)) };
      li.forEach(l => l.onclick = () => { v.currentTime = +l.dataset.a + .3; v.play() });
    });
  }

  // click a table head to sort
  for (const t of $$("table.sort")) $$("th", t).forEach((th, i) => {
    th.tabIndex = 0; let up = false;
    const go = () => {
      const b = t.tBodies[0], v = r => { const c = r.cells[i]; return c.dataset.v !== undefined ? +c.dataset.v : c.textContent.trim() };
      up = !up; $$("th", t).forEach(x => x.removeAttribute("aria-sort")); th.setAttribute("aria-sort", up ? "descending" : "ascending");
      [...b.rows].sort((x, y) => { const a = v(x), c = v(y); return (typeof a === "number" ? c - a : a.localeCompare(c)) * (up === (typeof a === "number") || typeof a !== "number" && up ? 1 : -1) }).forEach(r => b.append(r));
    };
    th.onclick = go; th.onkeydown = e => { if (e.key === "Enter") go() };
  });
  const f = $(".filter");
  if (f) f.oninput = () => { const q = f.value.toLowerCase(); $$(".icons a").forEach(a => a.hidden = !a.title.toLowerCase().includes(q)) };
  const openTo = () => { const d = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView() } };
  addEventListener("hashchange", openTo); openTo();

  // search
  let index, texts; const box = $(".search input"), hits = $(".hits"); let at = -1;
  const load = async () => index ||= await (await fetch("search.json")).json();
  const find = (q, deep) => {
    q = q.trim().toLowerCase(); if (!q) return []; const words = q.split(/\s+/), out = [];
    for (const r of index) {
      const n = r[0].toLowerCase(), more = (n + " " + r[4] + " " + r[5]).toLowerCase(); let s = 0;
      if (n === q) s = 100; else if (n.startsWith(q)) s = 60 - n.length / 4; else if ((" " + n).includes(" " + q)) s = 45 - n.length / 4;
      else if (words.every(w => n.includes(w))) s = 35 - n.length / 4; else if (words.every(w => more.includes(w))) s = 12;
      else if (deep && texts && texts[r[1]] && words.every(w => texts[r[1]].toLowerCase().includes(w))) s = 6;
      if (s) out.push([s + r[6] * 3, r]);
    }
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  };
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const row = (r, text) => `<a href="${r[1]}.html">${r[2] ? `<img src="${r[2]}" alt="">` : "<i></i>"}<span><b>${esc(r[0])}</b>${text ? `<em>${esc(text)}</em>` : ""}</span><small>${esc(r[3])}</small></a>`;
  box.oninput = async () => { await load(); const r = find(box.value).slice(0, 9); at = -1; hits.innerHTML = r.map(x => row(x)).join("") || (box.value.trim() ? "<p>Press Enter to search the text of every page</p>" : ""); hits.hidden = !box.value.trim() };
  box.onfocus = () => { load(); if (box.value.trim()) hits.hidden = false };
  box.onkeydown = e => {
    const a = $$("a", hits); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : -1) + a.length) % a.length; a.forEach((x, i) => x.classList.toggle("on", i === at)) }
    if (e.key === "Enter" && at >= 0) { e.preventDefault(); location.href = a[at].href } if (e.key === "Escape") { hits.hidden = true; box.blur() }
  };
  document.addEventListener("click", e => { if (!e.target.closest(".search")) hits.hidden = true });
  document.addEventListener("keydown", e => { if (e.key === "/" && !/input|textarea/i.test(e.target.tagName)) { e.preventDefault(); box.focus() } });
  const res = $("#results");
  if (res) (async () => {
    const q = new URLSearchParams(location.search).get("q") || ""; box.value = q; if (!q) return;
    await load(); texts = await (await fetch("text.json")).json(); const r = find(q, true);
    res.innerHTML = `<p>${r.length} page${r.length === 1 ? "" : "s"} for “${esc(q)}”</p><div class="list">` + r.slice(0, 80).map(x => {
      let t = x[5]; const full = texts[x[1]], i = full ? full.toLowerCase().indexOf(q.toLowerCase()) : -1; if (i > 60) t = "…" + full.slice(i - 60, i + 100) + "…"; return row(x, t) }).join("") + "</div>";
  })();
})();

/* a click on a photo shows it as large as the window allows */
document.addEventListener("click", e => {
  const a = e.target.closest(".photo a"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !window.HTMLDialogElement) return;
  e.preventDefault();
  const d = document.createElement("dialog"), i = document.createElement("img"), c = a.parentNode.querySelector("figcaption");
  d.className = "big"; i.src = a.href; i.alt = a.firstElementChild.alt; d.append(i);
  if (c) { const p = document.createElement("p"); p.textContent = c.textContent; d.append(p); }
  d.addEventListener("click", () => d.close()); d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal();
});
