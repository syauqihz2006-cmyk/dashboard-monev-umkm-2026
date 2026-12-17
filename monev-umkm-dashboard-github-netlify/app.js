/* ==========================================================================
   Dashboard Monev UMKM Naik Kelas 2026 — Interactive App Logic
   Zero framework build step; compatible with GitHub + Netlify static hosting
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.MONEV_DATA || { meta: {}, records: [] };
  const META = DATA.meta;
  const ALL_RECORDS = DATA.records;

  const COLORS = {
    forest: "#1B4332",
    sage: "#2D6A4F",
    moss: "#52796F",
    ochre: "#B7791F",
    mint: "#74C69D",
    slate: "#64748B",
    grid: "#E2E8F0",
  };

  const state = {
    view: "overview",
    kec: "ALL",
    kategori: "ALL",
    unggulan: "ALL",
    tahun: "ALL",
    search: "",
    sortKey: "o25",
    sortDir: "desc",
    page: 1,
    pageSize: 15,
  };

  const charts = {};

  /* ---------- Helpers ---------- */
  const fmtInt = (n) => Math.round(n).toLocaleString("id-ID");
  const fmtDec = (n, d = 1) => Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtPct = (ratio, d = 1) => fmtDec(ratio * 100, d) + "%";
  const fmtRpShort = (val) => {
    const abs = Math.abs(val);
    if (abs >= 1e9) return "Rp " + fmtDec(val / 1e9, 1) + " M";
    if (abs >= 1e6) return "Rp " + fmtDec(val / 1e6, 1) + " Jt";
    if (abs >= 1e3) return "Rp " + fmtDec(val / 1e3, 0) + " Rb";
    return "Rp " + fmtInt(val);
  };
  const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  function median(arr) {
    if (!arr.length) return 0;
    const sorted = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    return ALL_RECORDS.filter((r) => {
      if (state.kec !== "ALL" && r.kec !== state.kec) return false;
      if (state.kategori !== "ALL" && r.kategori !== state.kategori) return false;
      if (state.unggulan !== "ALL" && String(r.unggulan) !== state.unggulan) return false;
      if (state.tahun !== "ALL" && r.tahun !== state.tahun) return false;
      if (q) {
        const hay = `${r.usaha} ${r.kel} ${r.kec} ${r.kategori} ${r.petugas}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getFilterOnlyDropdowns() {
    return ALL_RECORDS.filter((r) => {
      if (state.kec !== "ALL" && r.kec !== state.kec) return false;
      if (state.kategori !== "ALL" && r.kategori !== state.kategori) return false;
      if (state.unggulan !== "ALL" && String(r.unggulan) !== state.unggulan) return false;
      if (state.tahun !== "ALL" && r.tahun !== state.tahun) return false;
      return true;
    });
  }

  /* ---------- Init Filters ---------- */
  function initFilters() {
    const kecList = [...new Set(ALL_RECORDS.map((r) => r.kec))].sort();
    const katList = [...new Set(ALL_RECORDS.map((r) => r.kategori))].sort();
    const thnList = [...new Set(ALL_RECORDS.map((r) => r.tahun).filter(Boolean))].sort();

    const selKec = document.getElementById("filter-kec");
    kecList.forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      selKec.appendChild(opt);
    });

    const selKat = document.getElementById("filter-kat");
    katList.forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      selKat.appendChild(opt);
    });

    const selThn = document.getElementById("filter-tahun");
    thnList.forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t;
      selThn.appendChild(opt);
    });

    selKec.addEventListener("change", (e) => { state.kec = e.target.value; state.page = 1; renderAll(); });
    selKat.addEventListener("change", (e) => { state.kategori = e.target.value; state.page = 1; renderAll(); });
    document.getElementById("filter-unggulan").addEventListener("change", (e) => { state.unggulan = e.target.value; state.page = 1; renderAll(); });
    selThn.addEventListener("change", (e) => { state.tahun = e.target.value; state.page = 1; renderAll(); });

    document.getElementById("btn-reset").addEventListener("click", () => {
      state.kec = "ALL";
      state.kategori = "ALL";
      state.unggulan = "ALL";
      state.tahun = "ALL";
      state.search = "";
      state.page = 1;
      selKec.value = "ALL";
      selKat.value = "ALL";
      document.getElementById("filter-unggulan").value = "ALL";
      selThn.value = "ALL";
      document.getElementById("search-input").value = "";
      renderAll();
      showToast("Semua filter telah direset.");
    });
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-view");
        state.view = target;
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".view-panel").forEach((p) => p.classList.toggle("active", p.id === "view-" + target));
        renderAll();
      });
    });
  }

  /* ---------- Chart Factory ---------- */
  function upsertChart(id, config) {
    if (typeof window.Chart === "undefined") return;
    const canvas = document.getElementById(id);
    if (!canvas) return;
    if (charts[id]) {
      charts[id].destroy();
    }
    charts[id] = new window.Chart(canvas.getContext("2d"), config);
  }

  /* ---------- Render Overview ---------- */
  function renderOverview(rows) {
    const n = rows.length;
    const naik = rows.reduce((s, r) => s + r.naik, 0);
    const unggulan = rows.reduce((s, r) => s + r.unggulan, 0);
    const ktp = rows.reduce((s, r) => s + r.ktp, 0);
    const tk23 = rows.reduce((s, r) => s + r.tk23, 0);
    const tk24 = rows.reduce((s, r) => s + r.tk24, 0);
    const tk25 = rows.reduce((s, r) => s + r.tk25, 0);
    const tk26 = rows.reduce((s, r) => s + r.tk26, 0);
    const o23 = rows.reduce((s, r) => s + r.o23, 0);
    const o24 = rows.reduce((s, r) => s + r.o24, 0);
    const o25 = rows.reduce((s, r) => s + r.o25, 0);
    const a23 = rows.reduce((s, r) => s + r.a23, 0);
    const a24 = rows.reduce((s, r) => s + r.a24, 0);
    const a25 = rows.reduce((s, r) => s + r.a25, 0);
    const med23 = median(rows.map((r) => r.o23));
    const med24 = median(rows.map((r) => r.o24));
    const med25 = median(rows.map((r) => r.o25));
    const medA25 = median(rows.map((r) => r.a25));
    const nib = rows.reduce((s, r) => s + r.izin[0], 0);
    const latih = rows.reduce((s, r) => s + r.pelatihan, 0);
    const kecCount = new Set(rows.map((r) => r.kec)).size;

    const kpis = [
      { label: "Total UMKM Termonev", value: fmtInt(n), sub: `${kecCount} Kec. \u2022 ${n ? fmtPct(ktp / n) : "0%"} KTP Depok`, accent: "" },
      { label: "Omzet Meningkat / Tahun", value: n ? fmtPct(naik / n) : "0%", sub: `${fmtInt(naik)} dari ${fmtInt(n)} UMKM`, accent: "accent-sage" },
      { label: "Produk Unggulan Depok", value: fmtInt(unggulan), sub: `${n ? fmtPct(unggulan / n) : "0%"} memenuhi kriteria`, accent: "accent-ochre" },
      { label: "Total Tenaga Kerja 2026", value: fmtInt(tk26), sub: `Naik dari ${fmtInt(tk23)} org (2023)`, accent: "accent-moss" },
      { label: "Total Omzet 2025", value: fmtRpShort(o25), sub: `Median: ${fmtRpShort(med25)}`, accent: "" },
      { label: "Total Aset 2025", value: fmtRpShort(a25), sub: `Median: ${fmtRpShort(medA25)}`, accent: "accent-sage" },
      { label: "Kepemilikan NIB", value: n ? fmtPct(nib / n) : "0%", sub: `${fmtInt(nib)} UMKM legalitas NIB`, accent: "accent-moss" },
      { label: "Pernah Ikut Pelatihan", value: n ? fmtPct(latih / n) : "0%", sub: `${fmtInt(latih)} UMKM terlatih`, accent: "accent-ochre" },
    ];

    document.getElementById("kpi-grid").innerHTML = kpis.map((k) => `
      <div class="kpi-card ${k.accent}">
        <span class="kpi-label">${escapeHtml(k.label)}</span>
        <span class="kpi-value tabular">${escapeHtml(k.value)}</span>
        <span class="kpi-sub">${escapeHtml(k.sub)}</span>
      </div>
    `).join("");

    // Trend Table
    const gO = o24 > 0 ? (o25 - o24) / o24 : 0;
    const gA = a24 > 0 ? (a25 - a24) / a24 : 0;
    const gM = med24 > 0 ? (med25 - med24) / med24 : 0;
    const gT = tk24 > 0 ? (tk25 - tk24) / tk24 : 0;
    const signPct = (v) => (v > 0 ? "+" : "") + fmtPct(v);
    const badgeCls = (v) => v >= 0 ? "badge-pos" : "badge-neg";

    document.getElementById("tbody-trend").innerHTML = `
      <tr>
        <td>Tahun 2023</td>
        <td class="num">${fmtDec(o23 / 1e9, 1)}</td>
        <td class="num">${fmtDec(a23 / 1e9, 1)}</td>
        <td class="num">${fmtDec(med23 / 1e6, 1)}</td>
        <td class="num">${fmtInt(tk23)}</td>
      </tr>
      <tr>
        <td>Tahun 2024</td>
        <td class="num">${fmtDec(o24 / 1e9, 1)}</td>
        <td class="num">${fmtDec(a24 / 1e9, 1)}</td>
        <td class="num">${fmtDec(med24 / 1e6, 1)}</td>
        <td class="num">${fmtInt(tk24)}</td>
      </tr>
      <tr>
        <td>Tahun 2025</td>
        <td class="num">${fmtDec(o25 / 1e9, 1)}</td>
        <td class="num">${fmtDec(a25 / 1e9, 1)}</td>
        <td class="num">${fmtDec(med25 / 1e6, 1)}</td>
        <td class="num">${fmtInt(tk25)}</td>
      </tr>
      <tr class="total-row">
        <td>Pertumbuhan 2024&rarr;2025</td>
        <td class="num"><span class="badge ${badgeCls(gO)}">${signPct(gO)}</span></td>
        <td class="num"><span class="badge ${badgeCls(gA)}">${signPct(gA)}</span></td>
        <td class="num"><span class="badge ${badgeCls(gM)}">${signPct(gM)}</span></td>
        <td class="num"><span class="badge ${badgeCls(gT)}">${signPct(gT)}</span></td>
      </tr>
    `;

    document.getElementById("insight-callout").innerHTML = `
      <strong>Catatan Utama</strong>
      <ul>
        <li>Median omzet tahunan bergerak dari <strong>${fmtRpShort(med23)}</strong> (2023) &rarr; <strong>${fmtRpShort(med24)}</strong> (2024) &rarr; <strong>${fmtRpShort(med25)}</strong> (2025), lebih representatif terhadap UMKM tipikal dibandingkan total agregat yang dipengaruhi usaha berskala besar.</li>
        <li>Aset tahunan tumbuh <strong>${signPct(gA)}</strong> dan penyerapan tenaga kerja berubah <strong>${signPct(gT)}</strong> pada periode 2024&ndash;2025 untuk cakupan filter saat ini (${fmtInt(n)} UMKM).</li>
      </ul>
    `;

    // Trend Chart
    upsertChart("chart-trend", {
      type: "bar",
      data: {
        labels: ["Tahun 2023", "Tahun 2024", "Tahun 2025"],
        datasets: [
          {
            label: "Omzet (Miliar Rp)",
            data: [o23 / 1e9, o24 / 1e9, o25 / 1e9].map((v) => Number(v.toFixed(2))),
            backgroundColor: COLORS.forest,
            borderRadius: 4,
          },
          {
            label: "Aset (Miliar Rp)",
            data: [a23 / 1e9, a24 / 1e9, a25 / 1e9].map((v) => Number(v.toFixed(2))),
            backgroundColor: COLORS.ochre,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 12 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: Rp ${fmtDec(ctx.parsed.y, 2)} M`,
            },
          },
        },
        scales: {
          y: { beginAtZero: true, grid: { color: COLORS.grid }, title: { display: true, text: "Miliar Rp", font: { size: 11 } } },
          x: { grid: { display: false } },
        },
      },
    });

    // Kecamatan Aggregation
    const kecMap = {};
    rows.forEach((r) => {
      if (!kecMap[r.kec]) kecMap[r.kec] = { kec: r.kec, n: 0, naik: 0, unggulan: 0, o25: 0 };
      kecMap[r.kec].n += 1;
      kecMap[r.kec].naik += r.naik;
      kecMap[r.kec].unggulan += r.unggulan;
      kecMap[r.kec].o25 += r.o25;
    });
    const kecStats = Object.values(kecMap).sort((a, b) => b.n - a.n);

    document.getElementById("tbody-kec").innerHTML = kecStats.length ? (
      kecStats.map((k) => `
        <tr class="clickable-row" data-filter-kec="${escapeHtml(k.kec)}">
          <td><strong>${escapeHtml(k.kec)}</strong></td>
          <td class="num">${fmtInt(k.n)}</td>
          <td class="num">${k.n ? fmtPct(k.naik / k.n) : "0%"}</td>
          <td class="num">${fmtInt(k.unggulan)}</td>
          <td class="num">${fmtDec(k.o25 / 1e6, 1)}</td>
        </tr>
      `).join("") + `
        <tr class="total-row">
          <td>Total / Rata-rata</td>
          <td class="num">${fmtInt(n)}</td>
          <td class="num">${n ? fmtPct(naik / n) : "0%"}</td>
          <td class="num">${fmtInt(unggulan)}</td>
          <td class="num">${fmtDec(o25 / 1e6, 1)}</td>
        </tr>
      `
    ) : `<tr><td colspan="5" class="empty-state">Tidak ada data yang cocok dengan filter.</td></tr>`;

    document.querySelectorAll("#tbody-kec tr[data-filter-kec]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const picked = tr.getAttribute("data-filter-kec");
        state.kec = state.kec === picked ? "ALL" : picked;
        document.getElementById("filter-kec").value = state.kec;
        state.page = 1;
        renderAll();
      });
    });

    const kecChartRows = kecStats.slice().reverse();
    upsertChart("chart-kec", {
      type: "bar",
      data: {
        labels: kecChartRows.map((k) => k.kec),
        datasets: [{
          label: "Jumlah UMKM",
          data: kecChartRows.map((k) => k.n),
          backgroundColor: kecChartRows.map((k) => (state.kec === k.kec ? COLORS.ochre : COLORS.sage)),
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elems) => {
          if (!elems.length) return;
          const picked = kecChartRows[elems[0].index].kec;
          state.kec = state.kec === picked ? "ALL" : picked;
          document.getElementById("filter-kec").value = state.kec;
          state.page = 1;
          renderAll();
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `${fmtInt(ctx.parsed.x)} UMKM` } },
        },
        scales: {
          x: { beginAtZero: true, grid: { color: COLORS.grid } },
          y: { grid: { display: false } },
        },
      },
    });

    // Legalitas Chart
    const izinCounts = META.izinLabels.map((lbl, i) => ({
      label: lbl,
      count: rows.reduce((s, r) => s + r.izin[i], 0),
    }));
    upsertChart("chart-izin", {
      type: "bar",
      data: {
        labels: izinCounts.map((x) => x.label),
        datasets: [{
          label: "UMKM Memiliki",
          data: izinCounts.map((x) => x.count),
          backgroundColor: COLORS.forest,
          borderRadius: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${fmtInt(ctx.parsed.y)} UMKM (${n ? fmtPct(ctx.parsed.y / n) : "0%"})`,
            },
          },
        },
        scales: {
          y: { beginAtZero: true, grid: { color: COLORS.grid } },
          x: { grid: { display: false } },
        },
      },
    });

    // Saluran Jual Chart
    const jualCounts = META.jualLabels.map((lbl, i) => ({
      label: lbl,
      count: rows.reduce((s, r) => s + r.jual[i], 0),
    })).sort((a, b) => a.count - b.count);
    upsertChart("chart-jual", {
      type: "bar",
      data: {
        labels: jualCounts.map((x) => x.label),
        datasets: [{
          label: "UMKM",
          data: jualCounts.map((x) => x.count),
          backgroundColor: COLORS.moss,
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${fmtInt(ctx.parsed.x)} UMKM (${n ? fmtPct(ctx.parsed.x / n) : "0%"})`,
            },
          },
        },
        scales: {
          x: { beginAtZero: true, grid: { color: COLORS.grid } },
          y: { grid: { display: false } },
        },
      },
    });
  }

  /* ---------- Render Analytics ---------- */
  function renderAnalytics(rows) {
    const n = rows.length;
    const o25Total = rows.reduce((s, r) => s + r.o25, 0);
    const unggulanTotal = rows.reduce((s, r) => s + r.unggulan, 0);

    // Kategori Table
    const katMap = {};
    rows.forEach((r) => {
      if (!katMap[r.kategori]) katMap[r.kategori] = { k: r.kategori, n: 0, o25: 0, u: 0 };
      katMap[r.kategori].n += 1;
      katMap[r.kategori].o25 += r.o25;
      katMap[r.kategori].u += r.unggulan;
    });
    const katStats = Object.values(katMap).sort((a, b) => b.n - a.n);

    document.getElementById("tbody-kat").innerHTML = katStats.length ? (
      katStats.map((k) => `
        <tr>
          <td><strong>${escapeHtml(k.k)}</strong></td>
          <td class="num">${fmtInt(k.n)}</td>
          <td class="num">${n ? fmtPct(k.n / n) : "0%"}</td>
          <td class="num">${fmtDec(k.o25 / 1e6, 1)}</td>
          <td class="num">${fmtInt(k.u)}</td>
        </tr>
      `).join("") + `
        <tr class="total-row">
          <td>Total</td>
          <td class="num">${fmtInt(n)}</td>
          <td class="num">100,0%</td>
          <td class="num">${fmtDec(o25Total / 1e6, 1)}</td>
          <td class="num">${fmtInt(unggulanTotal)}</td>
        </tr>
      `
    ) : `<tr><td colspan="5" class="empty-state">Tidak ada data.</td></tr>`;

    // Pembinaan Chart
    const binaCounts = META.binaLabels.map((lbl, i) => ({
      label: lbl,
      count: rows.reduce((s, r) => s + r.bina[i], 0),
    })).sort((a, b) => a.count - b.count);
    upsertChart("chart-bina", {
      type: "bar",
      data: {
        labels: binaCounts.map((x) => x.label),
        datasets: [{ label: "Responden", data: binaCounts.map((x) => x.count), backgroundColor: COLORS.sage, borderRadius: 4 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${fmtInt(ctx.parsed.x)} UMKM (${n ? fmtPct(ctx.parsed.x / n) : "0%"})` } } },
        scales: { x: { beginAtZero: true, grid: { color: COLORS.grid } }, y: { grid: { display: false } } },
      },
    });

    // Sumber Modal Chart
    const modalCounts = META.modalLabels.map((lbl, i) => ({
      label: lbl,
      count: rows.reduce((s, r) => s + r.modal[i], 0),
    })).sort((a, b) => a.count - b.count);
    upsertChart("chart-modal", {
      type: "bar",
      data: {
        labels: modalCounts.map((x) => x.label),
        datasets: [{ label: "UMKM", data: modalCounts.map((x) => x.count), backgroundColor: COLORS.forest, borderRadius: 4 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${fmtInt(ctx.parsed.x)} UMKM (${n ? fmtPct(ctx.parsed.x / n) : "0%"})` } } },
        scales: { x: { beginAtZero: true, grid: { color: COLORS.grid } }, y: { grid: { display: false } } },
      },
    });

    // Penggunaan Modal Chart
    const gunaCounts = META.gunaLabels.map((lbl, i) => ({
      label: lbl,
      count: rows.reduce((s, r) => s + r.guna[i], 0),
    })).sort((a, b) => a.count - b.count);
    upsertChart("chart-guna", {
      type: "bar",
      data: {
        labels: gunaCounts.map((x) => x.label),
        datasets: [{ label: "UMKM", data: gunaCounts.map((x) => x.count), backgroundColor: COLORS.ochre, borderRadius: 4 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${fmtInt(ctx.parsed.x)} UMKM (${n ? fmtPct(ctx.parsed.x / n) : "0%"})` } } },
        scales: { x: { beginAtZero: true, grid: { color: COLORS.grid } }, y: { grid: { display: false } } },
      },
    });

    // Legalitas Table
    document.getElementById("tbody-izin").innerHTML = META.izinLabels.map((lbl, i) => {
      const has = rows.reduce((s, r) => s + r.izin[i], 0);
      const pct = n ? has / n : 0;
      const belum = n - has;
      let status = "Perlu Dorongan";
      let cls = "badge-warn";
      if (pct >= 0.65) { status = "Tinggi"; cls = "badge-pos"; }
      else if (pct >= 0.28) { status = "Menengah"; cls = "badge-forest"; }
      return `
        <tr>
          <td><strong>${escapeHtml(lbl)}</strong></td>
          <td class="num">${fmtInt(has)}</td>
          <td class="num">${fmtPct(pct)}</td>
          <td class="num">${fmtInt(belum)}</td>
          <td class="center"><span class="badge ${cls}">${status}</span></td>
        </tr>
      `;
    }).join("");

    // Petugas Monev Table
    const pMap = {};
    rows.forEach((r) => {
      if (!pMap[r.petugas]) pMap[r.petugas] = { name: r.petugas, n: 0, fp: 0, fm: 0, u: 0 };
      pMap[r.petugas].n += 1;
      pMap[r.petugas].fp += r.fotoProd;
      pMap[r.petugas].fm += r.fotoMonev;
      pMap[r.petugas].u += r.unggulan;
    });
    const pStats = Object.values(pMap).sort((a, b) => b.n - a.n);

    document.getElementById("tbody-petugas").innerHTML = pStats.length ? pStats.map((p) => {
      const pctFoto = p.n ? p.fm / p.n : 0;
      return `
        <tr>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td class="num">${fmtInt(p.n)}</td>
          <td class="num">${fmtInt(p.fp)}</td>
          <td class="num">${fmtInt(p.fm)}</td>
          <td class="num">${fmtInt(p.u)}</td>
          <td>
            <div class="progress-cell">
              <div class="progress-track"><div class="progress-fill" style="width:${Math.round(pctFoto * 100)}%"></div></div>
              <span class="tabular" style="font-size:0.76rem;min-width:42px;text-align:right;">${fmtPct(pctFoto)}</span>
            </div>
          </td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="6" class="empty-state">Tidak ada data.</td></tr>`;
  }

  /* ---------- Render Explorer ---------- */
  function renderExplorer() {
    const rows = getFiltered();
    const key = state.sortKey;
    const dir = state.sortDir === "asc" ? 1 : -1;

    rows.sort((a, b) => {
      const va = a[key];
      const vb = b[key];
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va ?? "").localeCompare(String(vb ?? ""), "id") * dir;
    });

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = rows.slice(start, start + state.pageSize);

    document.getElementById("tbody-explorer").innerHTML = slice.length ? slice.map((r) => `
      <tr class="clickable-row" data-id="${r.id}">
        <td class="num">${r.id}</td>
        <td><strong>${escapeHtml(r.usaha || "(Tanpa Nama)")}</strong><div style="font-size:0.72rem;color:#64748B;">${escapeHtml(r.kel || "-")}</div></td>
        <td>${escapeHtml(r.kategori)}</td>
        <td>${escapeHtml(r.kec)}</td>
        <td class="num">${fmtRpShort(r.o25)}</td>
        <td class="num">${fmtRpShort(r.a25)}</td>
        <td class="num">${fmtInt(r.tk26)}</td>
        <td class="center"><span class="badge ${r.unggulan ? "badge-pos" : "badge-neutral"}">${r.unggulan ? "Ya" : "Tidak"}</span></td>
        <td class="center"><span class="badge ${r.izin[0] ? "badge-forest" : "badge-warn"}">${r.izin[0] ? "Ada" : "Belum"}</span></td>
      </tr>
    `).join("") : `<tr><td colspan="9" class="empty-state">Tidak ditemukan UMKM yang sesuai pencarian/filter.</td></tr>`;

    document.querySelectorAll("#tbody-explorer tr[data-id]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const id = Number(tr.getAttribute("data-id"));
        const rec = ALL_RECORDS.find((x) => x.id === id);
        if (rec) openModal(rec);
      });
    });

    document.getElementById("page-info").textContent = total
      ? `Menampilkan ${start + 1}\u2013${Math.min(start + state.pageSize, total)} dari ${fmtInt(total)} UMKM`
      : "0 UMKM";
    document.getElementById("page-num").textContent = `Hal ${state.page} / ${totalPages}`;
    document.getElementById("btn-prev").disabled = state.page <= 1;
    document.getElementById("btn-next").disabled = state.page >= totalPages;
  }

  /* ---------- Modal ---------- */
  function openModal(r) {
    document.getElementById("modal-title").textContent = r.usaha || `UMKM #${r.id}`;
    document.getElementById("modal-sub").textContent = `${r.kategori} \u2022 Kel. ${r.kel || "-"}, Kec. ${r.kec} \u2022 Program ${r.tahun || "-"}`;

    const izinList = META.izinLabels.filter((_, i) => r.izin[i]);
    const jualList = META.jualLabels.filter((_, i) => r.jual[i]);
    const modalList = META.modalLabels.filter((_, i) => r.modal[i]);

    document.getElementById("modal-body").innerHTML = `
      <div class="modal-stats">
        <div class="modal-stat">
          <div class="modal-stat-label">Omzet 2025</div>
          <div class="modal-stat-val tabular">${fmtRpShort(r.o25)}</div>
        </div>
        <div class="modal-stat">
          <div class="modal-stat-label">Aset 2025</div>
          <div class="modal-stat-val tabular">${fmtRpShort(r.a25)}</div>
        </div>
        <div class="modal-stat">
          <div class="modal-stat-label">Tenaga Kerja 2026</div>
          <div class="modal-stat-val tabular">${fmtInt(r.tk26)} orang</div>
        </div>
      </div>

      <div class="modal-section">
        <h4>Riwayat Omzet &amp; Aset (2023&ndash;2025)</h4>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Indikator</th><th class="num">2023</th><th class="num">2024</th><th class="num">2025</th></tr>
            </thead>
            <tbody>
              <tr><td>Omzet Tahunan</td><td class="num">${fmtRpShort(r.o23)}</td><td class="num">${fmtRpShort(r.o24)}</td><td class="num">${fmtRpShort(r.o25)}</td></tr>
              <tr><td>Total Aset</td><td class="num">${fmtRpShort(r.a23)}</td><td class="num">${fmtRpShort(r.a24)}</td><td class="num">${fmtRpShort(r.a25)}</td></tr>
              <tr><td>Tenaga Kerja</td><td class="num">${fmtInt(r.tk23)}</td><td class="num">${fmtInt(r.tk24)}</td><td class="num">${fmtInt(r.tk25)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="modal-section">
        <h4>Legalitas Aktif (${izinList.length})</h4>
        <div class="chip-list">
          ${izinList.length ? izinList.map((x) => `<span class="badge badge-forest">${escapeHtml(x)}</span>`).join("") : `<span class="badge badge-neutral">Belum tercatat</span>`}
        </div>
      </div>

      <div class="modal-section">
        <h4>Saluran Akses Penjualan</h4>
        <div class="chip-list">
          ${jualList.length ? jualList.map((x) => `<span class="badge badge-neutral">${escapeHtml(x)}</span>`).join("") : `<span class="badge badge-neutral">Belum tercatat</span>`}
        </div>
      </div>

      <div class="modal-section">
        <h4>Sumber Modal</h4>
        <div class="chip-list">
          ${modalList.length ? modalList.map((x) => `<span class="badge badge-warn">${escapeHtml(x)}</span>`).join("") : `<span class="badge badge-neutral">Belum tercatat</span>`}
        </div>
      </div>

      <div class="modal-section" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid #E2E8F0;font-size:0.78rem;color:#64748B;">
        <span>Petugas Monev: <strong style="color:#1E293B;">${escapeHtml(r.petugas)}</strong></span>
        <span>Foto Produk: <strong style="color:#1E293B;">${r.fotoProd ? "Ada" : "Belum"}</strong> &bull; Foto Monev: <strong style="color:#1E293B;">${r.fotoMonev ? "Ada" : "Belum"}</strong></span>
      </div>
    `;

    document.getElementById("detail-modal").classList.add("open");
  }

  function closeModal() {
    document.getElementById("detail-modal").classList.remove("open");
  }

  /* ---------- CSV Export ---------- */
  function exportCSV() {
    const rows = getFiltered();
    if (!rows.length) {
      showToast("Tidak ada data untuk diekspor.");
      return;
    }
    const headers = ["No", "Nama Usaha", "Kategori", "Kecamatan", "Kelurahan", "Tahun Program", "Omzet 2023", "Omzet 2024", "Omzet 2025", "Aset 2025", "TK 2026", "Produk Unggulan", "NIB", "Halal", "Petugas Monev"];
    const esc = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(",")];
    rows.forEach((r) => {
      lines.push([
        r.id, r.usaha, r.kategori, r.kec, r.kel, r.tahun,
        r.o23, r.o24, r.o25, r.a25, r.tk26,
        r.unggulan ? "Ya" : "Tidak",
        r.izin[0] ? "Ya" : "Tidak",
        r.izin[1] ? "Ya" : "Tidak",
        r.petugas,
      ].map(esc).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data_monev_umkm_2026_terfilter.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`${fmtInt(rows.length)} baris berhasil diekspor ke CSV.`);
  }

  /* ---------- Explorer Controls ---------- */
  function initExplorer() {
    document.getElementById("search-input").addEventListener("input", (e) => {
      state.search = e.target.value;
      state.page = 1;
      renderExplorer();
    });
    document.querySelectorAll("thead th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.getAttribute("data-sort");
        if (state.sortKey === key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else { state.sortKey = key; state.sortDir = typeof ALL_RECORDS[0]?.[key] === "number" ? "desc" : "asc"; }
        renderExplorer();
      });
    });
    document.getElementById("btn-prev").addEventListener("click", () => { if (state.page > 1) { state.page -= 1; renderExplorer(); } });
    document.getElementById("btn-next").addEventListener("click", () => { state.page += 1; renderExplorer(); });
    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);

    document.getElementById("modal-close").addEventListener("click", closeModal);
    document.getElementById("detail-modal").addEventListener("click", (e) => {
      if (e.target.id === "detail-modal") closeModal();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  }

  /* ---------- Master Render ---------- */
  function renderAll() {
    const filteredDropdown = getFilterOnlyDropdowns();
    document.getElementById("sample-pill").textContent = `${fmtInt(filteredDropdown.length)} dari ${fmtInt(ALL_RECORDS.length)} UMKM`;

    if (state.view === "overview") renderOverview(filteredDropdown);
    else if (state.view === "analytics") renderAnalytics(filteredDropdown);
    else renderExplorer();
  }

  /* ---------- Boot ---------- */
  function init() {
    initFilters();
    initNav();
    initExplorer();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
