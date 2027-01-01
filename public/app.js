/* بحث التخرج — قسم التخدير | جامعة المنارة */
const STUDENTS = [
  "مقتدى علي حاتم",
  "علي مناف رحيم",
  "علي محسن رزاق",
  "مقتدى محمد ناصر",
  "نرجس فلاح حسوني",
  "فاطمه ماجد حميد",
  "وسن سامر خز عل",
  "نرجس كاظم صالح",
  "منار كاظم كاطع",
  "منتهى عدنان جفات",
  "غفران رياض سبتي",
  "عذراء رسن مزهر",
  "فاطمة صبري حسين",
  "عقيل كريم حسين",
  "مقتدى جاسم كاظم",
];
const SUPERVISOR = "د. ثائر كريم";
const UPLOADERS = [...STUDENTS, `${SUPERVISOR} (المشرف)`];

const $ = (sel) => document.querySelector(sel);
const state = { files: [], query: "" };

/* ===== الساعة ===== */
function tickClock() {
  const el = $("#clock");
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Baghdad" });
}
setInterval(tickClock, 1000);
tickClock();

/* ===== التاريخ ===== */
function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ar-IQ", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Baghdad" }) +
    " · " + d.toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Baghdad" });
}
function timeAgo(iso) {
  if (!iso) return "—";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "الآن";
  if (diff < 3600) return `قبل ${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86400) return `قبل ${Math.floor(diff / 3600)} ساعة`;
  if (diff < 2592000) return `قبل ${Math.floor(diff / 86400)} يوم`;
  return formatDate(iso).split(" · ")[0];
}
function formatSize(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function initials(name) {
  const first = String(name || "").replace(/^د\.\s*/, "").trim().split(/\s+/)[0] || "؟";
  return first.slice(0, 1);
}

/* ===== بناء قسم الفريق ===== */
function renderStudents() {
  const grid = $("#studentsGrid");
  grid.innerHTML = STUDENTS.map((name, i) => {
    const num = String(i + 1).padStart(2, "0");
    return `
      <article class="student-card">
        <span class="student-num">${num}</span>
        <span class="avatar" aria-hidden="true">${escapeHtml(initials(name))}</span>
        <span class="student-name">${escapeHtml(name)}<span class="student-role" data-uploader="${escapeHtml(name)}"></span></span>
      </article>`;
  }).join("");
  $("#statStudents").textContent = STUDENTS.length;
}

/* ===== قائمة الرفع ===== */
function fillUploaders() {
  const select = $("#uploaderInput");
  select.innerHTML = '<option value="" disabled selected>اختر الاسم من القائمة</option>' +
    UPLOADERS.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
}

/* ===== جلب الملفات ===== */
async function loadFiles(showError = true) {
  try {
    const res = await fetch("/api/files", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "تعذر تحميل الملفات.");
    state.files = data.files || [];
    renderFiles();
    updateVitals();
    updateMemberCounts();
  } catch (err) {
    if (showError) renderFilesError(err.message);
    $("#vitalUpdated").textContent = "غير متصل";
  }
}

function updateVitals() {
  const count = state.files.length;
  $("#statFiles").textContent = count;
  $("#vitalProgress").textContent = count ? String(count) : "0";
  if (count) {
    const latest = state.files.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
    $("#vitalUpdated").textContent = timeAgo(latest.createdAt);
  } else {
    $("#vitalUpdated").textContent = "بانتظار أول ملف";
  }
}

function renderFilesError(message) {
  $("#filesList").innerHTML = `
    <div class="empty-state">
      <strong>تعذر الوصول إلى قائمة الملفات</strong>
      <span>${escapeHtml(message)} — حاول تحديث الصفحة.</span>
    </div>`;
}

function updateMemberCounts() {
  const counts = {};
  state.files.forEach((f) => {
    counts[f.uploader] = (counts[f.uploader] || 0) + 1;
  });
  document.querySelectorAll(".student-role[data-uploader]").forEach((el) => {
    const n = counts[el.dataset.uploader] || 0;
    if (n > 0) {
      el.textContent = n === 1 ? "رفع ملفاً واحداً" : `رفع ${n} ملفات`;
    } else {
      el.textContent = "";
    }
  });
}

function renderFiles() {
  const list = $("#filesList");
  const newestId = state.files.length ? state.files.reduce((a, b) => (a.createdAt > b.createdAt ? a : b)).id : null;
  const q = state.query.trim();
  const files = state.files.filter((f) => {
    if (!q) return true;
    return (f.title + " " + f.uploader + " " + f.note).toLowerCase().includes(q.toLowerCase());
  });

  if (!files.length) {
    list.innerHTML = state.files.length
      ? `<div class="empty-state"><strong>لا توجد نتائج مطابقة</strong><span>جرّب كلمة بحث أخرى.</span></div>`
      : `<div class="empty-state">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M9 13h6M9 17h4"/></svg>
          <strong>لا توجد ملفات بعد</strong><span>ارفع أول نسخة من البحث وسوف تظهر هنا فوراً.</span>
        </div>`;
    return;
  }

  list.innerHTML = files.map((f) => `
    <article class="file-card" data-id="${escapeHtml(f.id)}">
      <div class="file-icon">PDF</div>
      <div class="file-info">
        <h4 title="${escapeHtml(f.title)}">${escapeHtml(f.title)}${f.id === newestId ? ' <span class="tag">أحدث نسخة</span>' : ""}</h4>
        <div class="file-meta">
          <span class="who">${escapeHtml(f.uploader)}</span>
          <span>${formatDate(f.createdAt)}</span>
          <span>${timeAgo(f.createdAt)}</span>
          <span>${formatSize(f.size)}</span>
        </div>
        ${f.note ? `<p class="file-note">${escapeHtml(f.note)}</p>` : ""}
      </div>
      <div class="file-actions">
        <button type="button" class="icon-btn" data-action="view">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          عرض
        </button>
        <a class="icon-btn ghost" href="/api/files/${encodeURIComponent(f.id)}?download=1" download>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12m0 0 5-5m-5 5-5-5"/><path d="M4 20h16"/></svg>
          تنزيل
        </a>
      </div>
    </article>`).join("");
}

/* ===== عارض PDF ===== */
let lastFocus = null;
function openViewer(file) {
  lastFocus = document.activeElement;
  const modal = $("#viewerModal");
  const src = `/api/files/${encodeURIComponent(file.id)}`;
  $("#viewerTitle").textContent = file.title;
  $("#viewerMeta").textContent = `${file.uploader} · ${formatDate(file.createdAt)} · ${formatSize(file.size)}`;
  $("#viewerFrame").src = src;
  $("#viewerOpen").href = src;
  $("#viewerDownload").href = `${src}?download=1`;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  $("#viewerClose").focus();
}
function closeViewer() {
  const modal = $("#viewerModal");
  if (modal.hidden) return;
  modal.hidden = true;
  $("#viewerFrame").src = "about:blank";
  document.body.classList.remove("modal-open");
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

/* ===== الرفع ===== */
const MAX_SIZE = 25 * 1024 * 1024;
let selectedFile = null;

function setFile(file) {
  const msg = $("#formMsg");
  msg.textContent = "";
  msg.className = "form-msg";
  if (!file) return;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) {
    selectedFile = null;
    setDropUI();
    msg.textContent = "الرجاء اختيار ملف بصيغة PDF فقط.";
    msg.className = "form-msg err";
    return;
  }
  if (file.size > MAX_SIZE) {
    selectedFile = null;
    setDropUI();
    msg.textContent = "حجم الملف أكبر من 25 ميغابايت.";
    msg.className = "form-msg err";
    return;
  }
  selectedFile = file;
  setDropUI();
  if (!$("#titleInput").value.trim()) {
    $("#titleInput").value = file.name.replace(/\.pdf$/i, "");
  }
}
function setDropUI() {
  const dz = $("#dropzone");
  if (selectedFile) {
    dz.classList.add("has-file");
    $("#dropTitle").textContent = selectedFile.name;
    $("#dropHint").textContent = `${formatSize(selectedFile.size)} — اضغط لتغيير الملف`;
  } else {
    dz.classList.remove("has-file");
    $("#dropTitle").textContent = "اسحب ملف PDF وأفلته هنا";
    $("#dropHint").textContent = "أو اضغط للاختيار من جهازك";
  }
}

function setUploading(on) {
  $("#submitBtn").disabled = on;
  $("#submitBtn").textContent = on ? "جاري الرفع..." : "رفع الملف";
  $("#progressWrap").hidden = !on;
  if (!on) $("#progressBar").style.width = "0%";
}

function uploadFile(file, uploader, title, note) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        $("#progressBar").style.width = `${Math.round((e.loaded / e.total) * 100)}%`;
      }
    };
    xhr.onload = () => {
      const data = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data.error || "فشل رفع الملف."));
    };
    xhr.onerror = () => reject(new Error("تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت."));
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("uploader", uploader);
    form.append("title", title);
    form.append("note", note);
    xhr.send(form);
  });
}

async function onSubmit(e) {
  e.preventDefault();
  const msg = $("#formMsg");
  const uploader = $("#uploaderInput").value;
  const title = $("#titleInput").value.trim();
  const note = $("#noteInput").value.trim();

  if (!selectedFile) {
    msg.textContent = "الرجاء اختيار ملف PDF أولاً.";
    msg.className = "form-msg err";
    return;
  }
  if (!uploader) {
    msg.textContent = "الرجاء اختيار اسم صاحب الملف.";
    msg.className = "form-msg err";
    $("#uploaderInput").focus();
    return;
  }

  setUploading(true);
  msg.textContent = "جاري رفع الملف...";
  msg.className = "form-msg";
  try {
    const data = await uploadFile(selectedFile, uploader, title, note);
    msg.textContent = "تم رفع الملف بنجاح وأصبح متاحاً للفريق.";
    msg.className = "form-msg ok";
    selectedFile = null;
    setDropUI();
    $("#uploadForm").reset();
    $("#fileInput").value = "";
    await loadFiles();
    if (data && data.file) {
      const card = document.querySelector(`.file-card[data-id="${data.file.id}"]`);
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  } catch (err) {
    msg.textContent = err.message || "فشل رفع الملف.";
    msg.className = "form-msg err";
  } finally {
    setUploading(false);
  }
}

/* ===== التهيئة والأحداث ===== */
function init() {
  renderStudents();
  fillUploaders();
  $("#year").textContent = new Date().getFullYear();

  $("#uploadForm").addEventListener("submit", onSubmit);

  const dz = $("#dropzone");
  const input = $("#fileInput");
  dz.addEventListener("click", () => input.click());
  dz.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
  });
  input.addEventListener("change", () => setFile(input.files[0]));

  ["dragenter", "dragover"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); })
  );
  dz.addEventListener("drop", (e) => setFile(e.dataTransfer.files[0]));

  $("#filesList").addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="view"]');
    if (!btn) return;
    const card = btn.closest(".file-card");
    const file = state.files.find((f) => f.id === card?.dataset.id);
    if (file) openViewer(file);
  });

  $("#viewerClose").addEventListener("click", closeViewer);
  $("#viewerModal").addEventListener("click", (e) => {
    if (e.target.matches("[data-close]")) closeViewer();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeViewer();
  });

  $("#searchInput").addEventListener("input", (e) => {
    state.query = e.target.value;
    renderFiles();
  });
  $("#refreshBtn").addEventListener("click", () => loadFiles());

  loadFiles();
}

document.addEventListener("DOMContentLoaded", init);
