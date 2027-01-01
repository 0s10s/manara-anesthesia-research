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

const $ = (sel) => document.querySelector(sel);

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function initials(name) {
  const first = String(name || "").replace(/^د\.\s*/, "").trim().split(/\s+/)[0] || "؟";
  return first.slice(0, 1);
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ar-IQ", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Baghdad" });
}

/* ===== قائمة الفريق ===== */
function renderStudents() {
  const list = $("#studentsList");
  list.innerHTML = STUDENTS.map((name, i) => {
    const num = String(i + 1).padStart(2, "0");
    return `
      <div class="student${i === 0 ? " first" : ""}">
        <span class="num">${num}</span>
        <span class="avatar" aria-hidden="true">${escapeHtml(initials(name))}</span>
        <span class="name">${escapeHtml(name)}</span>
      </div>`;
  }).join("");
}

/* ===== قائمة الملفات ===== */
let filesCache = [];

async function loadFiles() {
  const list = $("#filesList");
  try {
    const res = await fetch("files.json", { cache: "no-store" });
    if (!res.ok) throw new Error("تعذر تحميل قائمة الملفات.");
    const data = await res.json();
    filesCache = Array.isArray(data.files) ? data.files : [];
    renderFiles();
    renderLastUpdate();
  } catch (err) {
    list.innerHTML = `
      <div class="empty">
        <strong>تعذر تحميل قائمة الملفات</strong>
        <span>${escapeHtml(err.message)} حاول تحديث الصفحة.</span>
      </div>`;
    $("#lastUpdate").textContent = "—";
  }
}

function newestDate() {
  const dates = filesCache.map((f) => f.date).filter(Boolean).sort();
  return dates.length ? dates[dates.length - 1] : null;
}

function renderLastUpdate() {
  const d = newestDate();
  $("#lastUpdate").textContent = d ? formatDate(d) : "لا توجد ملفات";
}

function renderFiles() {
  const list = $("#filesList");
  if (!filesCache.length) {
    list.innerHTML = `
      <div class="empty">
        <strong>لم تُرفع ملفات بعد</strong>
        <span>ستظهر ملفات البحث هنا فور رفعها.</span>
      </div>`;
    return;
  }

  list.innerHTML = filesCache.map((f, i) => `
    <article class="file-card">
      <div class="file-icon">PDF</div>
      <div class="file-info">
        <h3>${escapeHtml(f.title || "ملف بحث")}</h3>
        <div class="file-meta">
          <span class="who">${escapeHtml(f.student || "غير محدد")}</span>
          <span>${formatDate(f.date)}</span>
        </div>
        ${f.note ? `<p class="file-note">${escapeHtml(f.note)}</p>` : ""}
      </div>
      <div class="file-actions">
        <button type="button" class="btn btn-sm btn-view" data-index="${i}">عرض</button>
        <a class="btn btn-sm btn-ghost" href="${escapeHtml(f.path)}" download>تنزيل</a>
      </div>
    </article>`).join("");
}

/* ===== عارض PDF ===== */
let lastFocus = null;

function openViewer(file) {
  lastFocus = document.activeElement;
  const modal = $("#viewerModal");
  const src = encodeURI(file.path);
  $("#viewerTitle").textContent = file.title || "ملف بحث";
  $("#viewerMeta").textContent = `${file.student || "غير محدد"} · ${formatDate(file.date)}`;
  $("#viewerFrame").src = src;
  $("#viewerOpen").href = src;
  $("#viewerDownload").href = src;
  $("#viewerDownload").setAttribute("download", "");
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

/* ===== التهيئة ===== */
function init() {
  renderStudents();
  $("#year").textContent = new Date().getFullYear();

  $("#filesList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-index]");
    if (!btn) return;
    const file = filesCache[Number(btn.dataset.index)];
    if (file) openViewer(file);
  });

  $("#viewerClose").addEventListener("click", closeViewer);
  $("#viewerModal").addEventListener("click", (e) => {
    if (e.target.matches("[data-close]")) closeViewer();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeViewer();
  });

  loadFiles();
}

document.addEventListener("DOMContentLoaded", init);
