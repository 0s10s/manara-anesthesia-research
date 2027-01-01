const MAX_SIZE = 25 * 1024 * 1024; // 25 MB
const ALLOWED_UPLOADERS = [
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
  "د. ثائر كريم (المشرف)",
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function clean(value, max = 160) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function toRecord(obj) {
  const m = obj.customMetadata || {};
  return {
    id: obj.key.replace(/^research\//, "").replace(/\.pdf$/i, ""),
    key: obj.key,
    title: m.title || "ملف بحث",
    uploader: m.uploader || "غير محدد",
    note: m.note || "",
    createdAt: m.createdAt || (obj.uploaded ? new Date(obj.uploaded).toISOString() : ""),
    size: obj.size ?? Number(m.size || 0),
  };
}

async function listFiles(env) {
  const all = [];
  let cursor;
  do {
    const page = await env.FILES.list({ include: ["customMetadata"], limit: 1000, cursor });
    all.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return all.map(toRecord).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

async function handleUpload(request, env) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "تعذر قراءة البيانات المرسلة." }, 400);
  }
  const file = form.get("file");
  if (!file || typeof file === "string") {
    return json({ error: "الرجاء اختيار ملف PDF." }, 400);
  }
  if (file.size > MAX_SIZE) {
    return json({ error: "حجم الملف أكبر من 25 ميغابايت." }, 413);
  }
  if (file.size === 0) {
    return json({ error: "الملف فارغ." }, 400);
  }
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const magic = new TextDecoder().decode(head);
  if (!magic.startsWith("%PDF-")) {
    return json({ error: "الملف ليس ملف PDF صالح." }, 400);
  }

  const uploader = clean(form.get("uploader"), 80);
  if (!uploader) {
    return json({ error: "الرجاء اختيار اسم الطالب أو المشرف." }, 400);
  }
  if (!ALLOWED_UPLOADERS.includes(uploader)) {
    return json({ error: "الاسم غير موجود في قائمة الفريق." }, 400);
  }
  const title = clean(form.get("title"), 140) || clean(file.name.replace(/\.pdf$/i, ""), 140) || "ملف بحث";
  const note = clean(form.get("note"), 600);
  const now = new Date().toISOString();
  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const key = `research/${id}.pdf`;

  await env.FILES.put(key, file.stream(), {
    httpMetadata: {
      contentType: "application/pdf",
      contentDisposition: `inline; filename="research-${id}.pdf"`,
    },
    customMetadata: {
      title,
      uploader,
      note,
      createdAt: now,
      size: String(file.size),
      originalName: clean(file.name, 120),
    },
  });

  return json(
    {
      file: {
        id,
        key,
        title,
        uploader,
        note,
        createdAt: now,
        size: file.size,
      },
    },
    201
  );
}

async function handleDownload(request, env, id, forceDownload) {
  const key = `research/${id}.pdf`;
  const obj = await env.FILES.get(key);
  if (!obj) return json({ error: "الملف غير موجود." }, 404);

  const headers = new Headers();
  headers.set("content-type", "application/pdf");
  headers.set("cache-control", "private, max-age=60");
  if (obj.httpEtag) headers.set("etag", obj.httpEtag);
  const name = (obj.customMetadata && obj.customMetadata.originalName) || `${id}.pdf`;
  const encoded = encodeURIComponent(name);
  headers.set(
    "content-disposition",
    `${forceDownload ? "attachment" : "inline"}; filename="research-${id}.pdf"; filename*=UTF-8''${encoded}`
  );
  if (obj.size) headers.set("content-length", String(obj.size));
  return new Response(obj.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    try {
      if (!env.FILES) {
        return json({ error: "مساحة تخزين الملفات غير متاحة حالياً." }, 503);
      }

      if (url.pathname === "/api/files" && request.method === "GET") {
        return json({ files: await listFiles(env) });
      }

      if (url.pathname === "/api/files" && request.method === "POST") {
        return await handleUpload(request, env);
      }

      const match = url.pathname.match(/^\/api\/files\/([a-zA-Z0-9_-]+)$/);
      if (match && request.method === "GET") {
        const dl = url.searchParams.get("download") === "1";
        return await handleDownload(request, env, match[1], dl);
      }

      return json({ error: "المسار غير موجود." }, 404);
    } catch (err) {
      return json({ error: "حدث خطأ غير متوقع في الخادم." }, 500);
    }
  },
};
