/* Soạn thảo trực quan kiểu Word / Google Docs (Tiptap): gõ, kéo thả, dán ảnh ngay trên trang đã định dạng.
   Vẫn lưu ra Markdown. Nút "Mã nguồn" chuyển sang ô Markdown thô khi cần.
   Trang chủ định nghĩa: window.wysHooks = { upload(files) -> Promise<[{src, alt}]>, imgSrc(imgEl, src), dirty() } */
(() => {
const $ = s => document.querySelector(s);
const W = {ed: null, orig: "", touched: false};
const hooks = () => window.wysHooks || {};
const pref = () => { try { return localStorage.getItem("vm.editmode") === "src" ? "src" : "wys"; } catch { return "wys"; } };
const setPref = v => { try { localStorage.setItem("vm.editmode", v); } catch {} };
let ready = false;

function setup() {                                                   // thêm vùng soạn thảo và nút vào giao diện có sẵn
  if (ready) return; ready = true;
  const editor = $("#editor"), tb = $("#toolbar");
  const wrap = document.createElement("div"); wrap.className = "scroll wys-wrap"; wrap.id = "wysWrap"; wrap.innerHTML = `<article id="wys"></article>`;
  editor.appendChild(wrap);
  const tools = document.createElement("span"); tools.id = "tblTools"; tools.className = "hidden";
  tools.innerHTML = `<span class="sep"></span><button type="button" data-act="addrow" title="Thêm hàng bên dưới">＋ Hàng</button><button type="button" data-act="addcol" title="Thêm cột bên phải">＋ Cột</button><button type="button" data-act="delrow" title="Xoá hàng đang chọn">− Hàng</button><button type="button" data-act="delcol" title="Xoá cột đang chọn">− Cột</button><button type="button" data-act="deltable" title="Xoá cả bảng">Xoá bảng</button>`;
  tb.appendChild(tools);
  const mode = document.createElement("button"); mode.type = "button"; mode.id = "modeBtn"; mode.dataset.act = "mode"; mode.className = "mode-btn";
  tb.appendChild(mode);
  const hl = tb.querySelector('[data-act="highlight"]'), cb = document.createElement("button");   // màu chữ (02/12)
  cb.type = "button"; cb.dataset.act = "color"; cb.id = "colorBtn"; cb.title = "Màu chữ (bôi đen chữ rồi chọn màu)";
  cb.innerHTML = `<span class="tc-a">A</span>`; (hl || tb.querySelector('[data-act="strike"]')).after(cb);
  tb.addEventListener("click", e => {                                // bắt trước các nút soạn thảo thô của trang
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (a === "color") { e.stopImmediatePropagation(); colorPop(b); return; }
    if (a === "mode") { e.stopImmediatePropagation(); toggle(); return; }
    if (!W.ed) return;
    e.stopImmediatePropagation();
    if (a === "image") { $("#imgPick").click(); return; }
    W.ed.run(a);
  }, true);
}
const COLORS = [["#e03131", "Đỏ"], ["#f08c00", "Cam"], ["#e8b400", "Vàng đậm"], ["#2f9e44", "Xanh lá"], ["#1971c2", "Xanh dương"], ["#7048e8", "Tím"], ["#c2255c", "Hồng"], ["#868e96", "Xám"], ["#5c3b1e", "Nâu"], ["#000000", "Đen"]];
function colorPop(btn) {                                             // bảng chọn màu chữ: trực quan → mark màu; mã nguồn → bọc <span style="color: …">
  const old = document.getElementById("tcPop"); if (old) { old.remove(); return; }
  const p = document.createElement("div"); p.id = "tcPop";
  p.innerHTML = `<div class="tc-h">Màu chữ</div><div class="tc-grid">${COLORS.map(([c, t]) => `<button type="button" data-col="${c}" title="${t}" style="background:${c}"></button>`).join("")}</div>
    <label class="tc-more">Màu khác <input type="color" value="#1971c2"></label><button type="button" class="tc-none" data-col="">Bỏ màu (về màu mặc định)</button>`;
  document.body.appendChild(p);
  const r = btn.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(r.left, innerWidth - 230)) + "px"; p.style.top = r.bottom + 6 + "px";
  const close = () => { p.remove(); document.removeEventListener("mousedown", out, true); };
  const out = e => { if (!p.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); };
  document.addEventListener("mousedown", out, true);
  p.addEventListener("mousedown", e => { if (!e.target.closest("input")) e.preventDefault(); });   // giữ vùng chọn trong bài
  const apply = col => { setColor(col); close(); };
  p.onclick = e => { const b = e.target.closest("[data-col]"); if (b) apply(b.dataset.col); };
  p.querySelector("input").onchange = e => apply(e.target.value);
}
function setColor(col) {
  if (W.ed) { W.ed.setColor(col || null); W.touched = true; hooks().dirty && hooks().dirty(); return; }
  const s = $("#src"), a = s.selectionStart, b = s.selectionEnd, v = s.value; if (a === b || !col) return;
  const t = v.slice(a, b).replace(/^<span style="color: ?#[0-9a-fA-F]{3,8};?">([\s\S]*)<\/span>$/, "$1"), ins = `<span style="color: ${col}">${t}</span>`;
  s.focus(); s.setSelectionRange(a, b);
  if (!document.execCommand("insertText", false, ins)) { s.value = v.slice(0, a) + ins + v.slice(b); s.dispatchEvent(new Event("input", {bubbles: true})); }
  s.setSelectionRange(a, a + ins.length);
}
function label() { const b = $("#modeBtn"); if (b) b.textContent = W.ed ? "</> Mã nguồn" : "✎ Soạn trực quan"; if (b) b.title = W.ed ? "Chuyển sang ô Markdown thô" : "Quay lại soạn thảo trực quan"; }
function sync() {
  if (!W.ed) return; const a = W.ed.active();
  document.querySelectorAll("#toolbar button[data-act]").forEach(b => b.classList.toggle("on", !!a[b.dataset.act]));
  const cb = $("#colorBtn"); if (cb) cb.querySelector(".tc-a").style.borderColor = W.ed.color() || "currentColor";
  $("#tblTools").classList.toggle("hidden", !a.inTable);
}
function start(md) {
  const host = $("#wys"); host.innerHTML = "";
  W.ed = window.VMEditor.create(host, {
    markdown: md,
    onChange: () => { W.touched = true; hooks().dirty && hooks().dirty(); },
    onSelection: sync,
    upload: files => hooks().upload(files),
    imgSrc: (img, src) => hooks().imgSrc ? hooks().imgSrc(img, src) : (img.src = src),
  });
  label(); sync(); W.ed.focus();
}
function stop() { if (W.ed) { W.ed.destroy(); W.ed = null; } $("#wys") && ($("#wys").innerHTML = ""); }

function open(text, path) {
  setup(); W.orig = text; W.touched = false; stop();
  const wys = pref() === "wys" && !!window.VMEditor;
  $("#editor").classList.toggle("wys", wys);
  if (wys) start(text);
  else { const s = $("#src"); s.value = text; render($("#preview"), text, path, false); label(); s.focus(); }
}
function close() { stop(); const e = $("#editor"); e && e.classList.remove("wys"); }
function text() { return W.ed ? (W.touched ? W.ed.getMarkdown() : W.orig) : $("#src").value; }
function toggle() {
  const md = text();
  if (W.ed) {                                                        // → mã nguồn
    stop(); setPref("src"); $("#editor").classList.remove("wys");
    const s = $("#src"); s.value = md; render($("#preview"), md, cur.path, false); label(); s.focus();
  } else if (window.VMEditor) {                                      // → trực quan
    setPref("wys"); $("#editor").classList.add("wys"); W.touched = md !== W.orig; start(md);
  }
}

const css = document.createElement("style");
css.textContent = `
.editor .wys-wrap{display:none}.editor.wys .wys-wrap{display:block;grid-column:1/-1;background:var(--bg)}
.editor.wys textarea,.editor.wys .scroll:not(.wys-wrap){display:none}
#wys{outline:none;min-height:100%}#wys .wys-doc{outline:none;min-height:70vh;padding-bottom:30vh}
#wys p.is-editor-empty:first-child::before{content:attr(data-placeholder);float:left;height:0;color:var(--muted);pointer-events:none}
.toolbar button.on{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}
.toolbar .mode-btn{margin-left:auto}
.editor:not(.wys) .toolbar .wys-only{display:none}
.toolbar mark.hl{background:#ffe066;color:#3b2a00;padding:0 3px;border-radius:3px}
#wys mark,article mark{background:#ffe066;color:#3b2a00;border-radius:2px;padding:0 1px}
#tblTools{display:inline-flex;align-items:center;gap:4px}
.toolbar .tc-a{display:inline-block;font-weight:700;line-height:1;padding:0 2px 1px;border-bottom:3px solid currentColor}
#tcPop{position:fixed;z-index:9500;background:var(--panel,#fff);color:var(--ink,#1f2330);border:1px solid var(--line,#ddd);border-radius:12px;padding:10px;box-shadow:0 10px 30px rgba(0,0,0,.22);width:214px;font-size:13px}
#tcPop .tc-h{font-weight:600;margin-bottom:8px}#tcPop .tc-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
#tcPop .tc-grid button{width:34px;height:28px;border-radius:7px;border:1px solid rgba(0,0,0,.15);cursor:pointer;padding:0}
#tcPop .tc-grid button:hover{outline:2px solid var(--accent,#7048e8);outline-offset:1px}
#tcPop .tc-more{display:flex;align-items:center;justify-content:space-between;margin:10px 0 6px;cursor:pointer}#tcPop .tc-more input{width:44px;height:26px;border:0;padding:0;background:none;cursor:pointer}
#tcPop .tc-none{width:100%;border:1px solid var(--line,#ddd);background:none;color:inherit;border-radius:8px;padding:6px;cursor:pointer;font:inherit}
#wys ul[data-type=taskList]{list-style:none;padding-left:4px}
#wys li[data-checked]{display:flex;align-items:flex-start;gap:8px;margin:8px 0}
#wys li[data-checked]>label{flex:0 0 auto;margin-top:.35em;user-select:none}
#wys li[data-checked]>label input{width:16px;height:16px;margin:0;accent-color:var(--ok);cursor:pointer}
#wys li[data-checked]>div{flex:1;min-width:0}#wys li[data-checked]>div>p{margin:0}
#wys li[data-checked=true]>div{color:var(--muted)}
#wys li>p{margin:.2em 0}
#wys .tok{opacity:.5;font-size:.88em}
#wys .tableWrapper{overflow-x:auto;margin:14px 0}#wys table{table-layout:fixed;margin:0;width:100%}
#wys th,#wys td{position:relative;vertical-align:top;min-width:60px}#wys th p,#wys td p{margin:0}
#wys .selectedCell::after{content:"";position:absolute;inset:0;background:var(--accent-soft);opacity:.7;pointer-events:none}
#wys img{max-width:100%;border-radius:6px;cursor:default;vertical-align:bottom}#wys .ProseMirror-selectednode{outline:2px solid var(--accent);outline-offset:2px}
#wys hr.ProseMirror-selectednode{outline:2px solid var(--accent)}
#wys a{cursor:text}
@media (max-width:760px){.editor.wys .wys-wrap{display:block}.toolbar .mode-btn{margin-left:0}}`;
document.head.appendChild(css);

window.VMWys = {open, close, text, isWys: () => !!W.ed, insertImages: l => W.ed && W.ed.insertImages(l), insertLink: (t, h) => W.ed && W.ed.insertLink(t, h)};
})();
