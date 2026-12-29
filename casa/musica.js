// Music of the house. The song comes from the official YouTube or Spotify player, or from a file of
// the owner, which stays in this browser. Nothing is asked of those sites before the owner presses play.
const Musica = (() => {
  // "Back In Black", AC/DC, in the player of YouTube.
  const FIRST = { site: "youtube", id: "pAgnJDJN4VA" };
  const KEY = "ultron-musica-v1";
  // The song behind a pasted link, or null when it is not a song of these two sites.
  function read(text) {
    let u;
    try {
      u = new URL(String(text).trim());
    } catch {
      return null;
    }
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^(www|m|music)\./, ""),
      path = u.pathname.split("/").filter(Boolean);
    if (host === "youtube.com" || host === "youtu.be") {
      const id = host === "youtu.be" ? path[0] : u.searchParams.get("v") || (["embed", "shorts", "live"].includes(path[0]) ? path[1] : "");
      return /^[\w-]{11}$/.test(id || "") ? { site: "youtube", id } : null;
    }
    if (host === "open.spotify.com") {
      const k = path.findIndex((p) => ["track", "album", "playlist"].includes(p));
      return k >= 0 && /^[A-Za-z0-9]{22}$/.test(path[k + 1] || "") ? { site: "spotify", kind: path[k], id: path[k + 1] } : null;
    }
    return null;
  }
  const address = (s) =>
    s.site === "spotify"
      ? `https://open.spotify.com/embed/${s.kind}/${s.id}`
      : `https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&loop=1&playlist=${s.id}&enablejsapi=1`;
  const page = (s) => (s.site === "spotify" ? `https://open.spotify.com/${s.kind}/${s.id}` : `https://www.youtube.com/watch?v=${s.id}`);

  // The owner's file is kept in the browser only.
  const store = (mode, work) =>
    new Promise((done, fail) => {
      const open = indexedDB.open("ultron-musica", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("som");
      open.onerror = () => fail(open.error);
      open.onsuccess = () => {
        const t = open.result.transaction("som", mode),
          ask = work(t.objectStore("som"));
        t.oncomplete = () => (open.result.close(), done(ask.result));
        t.onerror = t.onabort = () => (open.result.close(), fail(t.error));
      };
    });

  function mount(button) {
    const make = (tag, text, cls) => {
      const e = document.createElement(tag);
      if (text) e.textContent = text;
      if (cls) e.className = cls;
      return e;
    };
    const panel = make("section", "", "music"),
      stage = make("div", "", "music-stage"),
      note = make("div", "", "small"),
      link = make("input"),
      use = make("button", "Usar link"),
      pick = make("button", "Tocar arquivo meu"),
      original = make("button", "Back In Black"),
      small = make("button", "Diminuir"),
      shut = make("button", "Parar e fechar"),
      file = make("input"),
      row = make("div", "", "music-row");
    panel.hidden = true;
    panel.setAttribute("aria-label", "Música");
    link.type = "url";
    link.placeholder = "Link do YouTube ou Spotify";
    link.setAttribute("aria-label", link.placeholder);
    file.type = "file";
    file.accept = "audio/*";
    file.hidden = true;
    note.setAttribute("role", "status");
    row.append(original, pick, small, shut);
    panel.append(make("b", "Música"), stage, note, link, use, row, file);
    document.body.append(panel);

    let blob = "";
    const clear = () => {
      stage.querySelector("audio")?.pause();
      stage.replaceChildren();
      if (blob) URL.revokeObjectURL(blob);
      blob = "";
    };
    const keep = (s) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch {}
    };
    function online(s) {
      clear();
      const f = make("iframe");
      f.src = address(s);
      f.title = "Player de música";
      f.allow = "autoplay; encrypted-media";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      f.onload = () => f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), "https://www.youtube-nocookie.com");
      stage.append(f);
      const out = make("a", s.site === "spotify" ? "Abrir no Spotify" : "Abrir no YouTube");
      out.href = page(s);
      out.target = "_blank";
      out.rel = "noopener";
      note.replaceChildren("Se o player recusar, ", out, ".");
      keep(s);
    }
    function local(f, name) {
      clear();
      const a = make("audio");
      blob = URL.createObjectURL(f);
      Object.assign(a, { src: blob, controls: true, loop: true });
      a.onerror = () => (note.textContent = "O navegador não conseguiu tocar este arquivo.");
      stage.append(a);
      note.textContent = name + " · fica só neste navegador";
      a.play().catch(() => {});
      keep({ site: "arquivo", name });
    }
    async function start() {
      let s = null;
      try {
        s = JSON.parse(localStorage.getItem(KEY) || "null");
      } catch {}
      if (s?.site === "arquivo") {
        const f = await store("readonly", (o) => o.get("faixa")).catch(() => null);
        if (f) return local(f, String(s.name || "Seu arquivo"));
      }
      // What was saved goes through the same check as a pasted link.
      online((s && s.site !== "arquivo" && read(page(s))) || FIRST);
    }
    const show = (on) => {
      panel.hidden = !on;
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("active", on);
      if (on) return start();
      clear();
    };
    button.onclick = () => show(panel.hidden);
    // While the owner talks to the house the song waits. Spotify has no such order: it is left as it is.
    // The player of YouTube says when it plays (1) or stops, so a song the owner paused stays paused.
    let waits = false,
      state = 1;
    window.addEventListener("message", (e) => {
      if (e.origin !== "https://www.youtube-nocookie.com") return;
      try {
        const n = JSON.parse(e.data).info?.playerState;
        if (typeof n === "number") state = n;
      } catch {}
    });
    const hush = (on) => {
      const a = stage.querySelector("audio"),
        f = stage.querySelector("iframe");
      if (a) {
        if (on) (waits = !a.paused), a.pause();
        else if (waits) a.play().catch(() => {});
      } else if (f && f.src.startsWith("https://www.youtube-nocookie.com/")) {
        if (on) waits = state === 1 || state === 3;
        if (waits) f.contentWindow.postMessage(JSON.stringify({ event: "command", func: on ? "pauseVideo" : "playVideo", args: [] }), "https://www.youtube-nocookie.com");
      }
    };
    shut.onclick = () => show(false);
    // Small: only the player stays on screen, and the song goes on.
    small.onclick = () => (small.textContent = panel.classList.toggle("mini") ? "Mostrar opções" : "Diminuir");
    original.onclick = () => online(FIRST);
    pick.onclick = () => file.click();
    use.onclick = () => {
      const s = read(link.value);
      if (!s) return void (note.textContent = "Cole um link de música do YouTube ou do Spotify.");
      link.value = "";
      online(s);
    };
    link.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") use.click();
    };
    file.onchange = async () => {
      const f = file.files[0];
      file.value = "";
      if (!f) return;
      local(f, f.name);
      await store("readwrite", (o) => o.put(f, "faixa")).catch(() => (note.textContent = f.name + " · toca agora, mas não coube na memória do navegador"));
    };
    return { hush };
  }
  return { read, address, page, mount };
})();
if (typeof module === "object") module.exports = Musica;
