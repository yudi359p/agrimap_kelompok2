// ==========================================
// AGRIMAP - FITUR TAMBAHAN (dimuat setelah script.js)
// Catatan panen & biaya, kalender, cuaca, harga & mitra, panduan hama, laporan admin, PWA
// ==========================================

const CATATAN_KEY = "agrimapCatatan_v1";   // data catatan tersimpan di perangkat ini
const MITRA = dataMeta.mitra;
const HARI_PANEN = 52;                      // panen mingguan selama 12 bulan

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const toDate = iso => new Date(iso + "T00:00:00");
const addDays = (iso, n) => { const d = toDate(iso); d.setDate(d.getDate() + n); return ymd(d); };
const tglID = iso => toDate(iso).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const bulanID = iso => toDate(iso).toLocaleDateString("id-ID", { month: "short", year: "numeric" });
const hariIni = () => ymd(new Date());
const el = id => document.getElementById(id);

function loadCatatan() { try { return JSON.parse(localStorage.getItem(CATATAN_KEY)) || {}; } catch { return {}; } }
function saveCatatan(d) { localStorage.setItem(CATATAN_KEY, JSON.stringify(d)); }

function downloadFile(name, text, type = "text/csv") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: type + ";charset=utf-8" }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

// ---------- Jadwal panen (mingguan) dan tugas ----------
function jadwalPanen(f) {
    if (!f.jadwal) return [];
    const bulan = dataMeta.bulan.map(b => b.slice(0, 7));
    const tgl = Array.from({ length: HARI_PANEN }, (_, i) => addDays(f.jadwal.panen[0], i * 7));
    const hitung = {};
    tgl.forEach(t => { const k = t.slice(0, 7); hitung[k] = (hitung[k] || 0) + 1; });
    return tgl.map((t, i) => {
        const idx = bulan.indexOf(t.slice(0, 7));
        const kg = idx >= 0 ? Math.round(f.panenBulanan[idx] / hitung[t.slice(0, 7)]) : Math.round(f.jadwal.target / 4);
        return { tgl: t, jenis: "panen", ke: i + 1, kg, judul: `Panen ke-${i + 1}` };
    });
}

function tugasRutin(f) {
    if (!f.jadwal) return [];
    const out = [], tanam = f.jadwal.tanam, akhir = addDays(f.jadwal.panen[0], HARI_PANEN * 7);
    out.push({ tgl: tanam, jenis: "rawat", judul: "Tanam bibit" });
    for (let t = addDays(tanam, 30); t < akhir; t = addDays(t, 30)) out.push({ tgl: t, jenis: "rawat", judul: "Pemupukan & perawatan (ikuti anjuran penyuluh/hasil uji tanah)" });
    for (let t = addDays(tanam, 90); t < akhir; t = addDays(t, 90)) out.push({ tgl: t, jenis: "rawat", judul: "Cek pH tanah dan drainase" });
    for (let t = addDays(tanam, 14); t < akhir; t = addDays(t, 7)) out.push({ tgl: t, jenis: "pantau", judul: "Pantau hama, penyakit, dan sanitasi kebun" });
    return out;
}

const semuaAgenda = f => [...jadwalPanen(f), ...tugasRutin(f)].sort((a, b) => a.tgl.localeCompare(b.tgl));
const BADGE = { panen: "#176b3a", rawat: "#e7a52e", pantau: "#3498db" };

// ---------- Router tab petani ----------
function renderFarmerFeature(tab) {
    if (!currentFarmer) return;
    ({ catatan: renderCatatan, kalender: renderKalender, cuaca: renderCuaca, harga: renderHarga, hama: renderHama })[tab]?.();
}

// ---------- 1. Catatan panen & biaya ----------
function renderCatatan() {
    const f = currentFarmer, box = el("catatanContent"), all = loadCatatan(), c = all[f.id] || { panen: [], biaya: [] };
    const kg = c.panen.reduce((s, x) => s + x.kg, 0), omzet = c.panen.reduce((s, x) => s + x.kg * x.harga, 0);
    const biaya = c.biaya.reduce((s, x) => s + x.nominal, 0);
    const bln = dataMeta.bulan, today = hariIni();
    const target = (f.panenBulanan || []).reduce((s, v, i) => s + (addDays(bln[i], 27) <= today ? v : 0), 0);
    box.innerHTML = `
        <div class="stats">
            <div class="stat"><h3>${numberFormat(kg)} kg</h3><p>Panen tercatat${target ? ` (target s.d. bulan lalu: ${numberFormat(target)} kg)` : ""}</p></div>
            <div class="stat"><h3>${rupiah(omzet)}</h3><p>Omzet tercatat</p></div>
            <div class="stat"><h3>${rupiah(omzet - biaya)}</h3><p>Laba (omzet - biaya ${rupiah(biaya)})</p></div>
        </div>
        <div class="form-grid">
            <form id="formPanen" class="solution"><h3>Catat panen</h3>
                <label>Tanggal</label><input type="date" id="cpTgl" value="${today}" required>
                <label>Berat (kg)</label><input type="number" id="cpKg" min="1" required>
                <label>Dijual ke</label><select id="cpMitra">${MITRA.map(m => `<option value="${m.key}">${escapeHTML(m.nama)}</option>`).join("")}</select>
                <label>Harga per kg (Rp)</label><input type="number" id="cpHarga" value="${MITRA[0].harga}" required>
                <div class="form-actions"><button class="btn-primary" type="submit">Simpan panen</button></div></form>
            <form id="formBiaya" class="solution"><h3>Catat biaya</h3>
                <label>Tanggal</label><input type="date" id="cbTgl" value="${today}" required>
                <label>Kategori</label><select id="cbKat"><option>Pupuk & perawatan</option><option>Tenaga kerja</option><option>Panen & pengemasan</option><option>Lainnya</option></select>
                <label>Jumlah (Rp)</label><input type="number" id="cbNominal" min="1" required>
                <div class="form-actions"><button class="btn-primary" type="submit">Simpan biaya</button></div></form>
        </div>
        <h3 class="subheading">Riwayat terakhir</h3>
        <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th>Nilai</th><th></th></tr></thead><tbody>
        ${[...c.panen.map((x, i) => ({ ...x, j: "panen", i })), ...c.biaya.map((x, i) => ({ ...x, j: "biaya", i }))]
            .sort((a, b) => b.tgl.localeCompare(a.tgl)).slice(0, 15).map(x => `<tr><td>${tglID(x.tgl)}</td><td>${x.j === "panen" ? "Panen" : "Biaya"}</td>
            <td>${x.j === "panen" ? `${numberFormat(x.kg)} kg - ${escapeHTML(MITRA.find(m => m.key === x.mitra)?.nama || "")}` : escapeHTML(x.kat)}</td>
            <td>${rupiah(x.j === "panen" ? x.kg * x.harga : x.nominal)}</td>
            <td><button class="btn-danger" data-del="${x.j}:${x.i}">Hapus</button></td></tr>`).join("") || `<tr><td colspan="5">Belum ada catatan.</td></tr>`}
        </tbody></table></div>
        <div class="form-actions"><button class="btn-edit" id="exportCatatan">Unduh catatan (CSV)</button></div>
        <p class="muted" style="margin-top:12px">Catatan tersimpan di perangkat ini. Untuk berbagi antarperangkat, hubungkan ke database online (lihat README).</p>`;
    const simpan = fn => e => { e.preventDefault(); const d = loadCatatan(); d[f.id] = d[f.id] || { panen: [], biaya: [] }; fn(d[f.id]); saveCatatan(d); renderCatatan(); };
    el("cpMitra").onchange = e => { el("cpHarga").value = MITRA.find(m => m.key === e.target.value).harga; };
    el("formPanen").onsubmit = simpan(x => x.panen.push({ tgl: el("cpTgl").value, kg: Number(el("cpKg").value), mitra: el("cpMitra").value, harga: Number(el("cpHarga").value) }));
    el("formBiaya").onsubmit = simpan(x => x.biaya.push({ tgl: el("cbTgl").value, kat: el("cbKat").value, nominal: Number(el("cbNominal").value) }));
    box.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const [j, i] = b.dataset.del.split(":"); const d = loadCatatan(); d[f.id][j].splice(Number(i), 1); saveCatatan(d); renderCatatan(); });
    el("exportCatatan").onclick = () => downloadFile(`catatan_${f.id}.csv`, "tanggal,jenis,keterangan,kg,harga_per_kg,nominal\n" +
        [...c.panen.map(x => `${x.tgl},panen,${MITRA.find(m => m.key === x.mitra)?.nama},${x.kg},${x.harga},${x.kg * x.harga}`), ...c.biaya.map(x => `${x.tgl},biaya,${x.kat},,,${x.nominal}`)].join("\n"));
}

// ---------- 2. Kalender ----------
function renderKalender() {
    const f = currentFarmer, today = hariIni(), batas = addDays(today, 60), ag = semuaAgenda(f);
    if (!ag.length) { el("kalenderContent").innerHTML = "<p class='muted'>Jadwal belum tersedia untuk akun ini.</p>"; return; }
    const depan = ag.filter(a => a.tgl >= today && a.tgl <= batas), tanam = f.jadwal.tanam;
    el("kalenderContent").innerHTML = `
        <div class="status">Tanam: <b>${tglID(tanam)}</b> | Panen pertama: <b>${tglID(f.jadwal.panen[0])}</b> | Target: <b>${numberFormat(f.jadwal.target)} kg/bulan</b>
        ${today < tanam ? ` | Mulai tanam <b>${Math.ceil((toDate(tanam) - toDate(today)) / 864e5)} hari lagi</b>` : ""}</div>
        <h3 class="subheading">60 hari ke depan</h3>
        ${depan.map(a => `<div class="solution" style="border-left-color:${BADGE[a.jenis]}"><b>${tglID(a.tgl)}</b> - ${escapeHTML(a.judul)}${a.kg ? ` (target ${numberFormat(a.kg)} kg)` : ""}</div>`).join("") || "<p class='muted'>Tidak ada agenda dalam 60 hari ke depan.</p>"}
        <div class="form-actions"><button class="btn-primary" id="unduhIcs">Unduh ke kalender HP (.ics)</button></div>
        <p class="muted" style="margin-top:10px">Tugas perawatan adalah contoh jadwal rutin. Sesuaikan dengan anjuran penyuluh atau hasil uji tanah.</p>`;
    el("unduhIcs").onclick = () => {
        const ev = ag.filter(a => a.tgl >= today).map((a, i) => { const e = addDays(a.tgl, 1).replaceAll("-", "");
            return `BEGIN:VEVENT\r\nUID:${f.id}-${i}@agrimap\r\nDTSTAMP:${today.replaceAll("-", "")}T000000Z\r\nDTSTART;VALUE=DATE:${a.tgl.replaceAll("-", "")}\r\nDTEND;VALUE=DATE:${e}\r\nSUMMARY:${a.judul}${a.kg ? " (" + a.kg + " kg)" : ""}\r\nEND:VEVENT`; });
        downloadFile(`agrimap_${f.id}.ics`, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//AgriMap//ID\r\n${ev.join("\r\n")}\r\nEND:VCALENDAR`, "text/calendar");
    };
}

// ---------- 3. Cuaca (Open-Meteo, tanpa kunci API) ----------
async function koordinatLahan(f) {
    try {
        const g = await getGeoJsonData();
        const ft = g.features.find(x => findFarmerByFeature(x)?.id === f.id);
        const ring = ft.geometry.coordinates[0];
        return [ring.reduce((s, p) => s + p[1], 0) / ring.length, ring.reduce((s, p) => s + p[0], 0) / ring.length];
    } catch { return Number.isFinite(Number(f.lat)) ? [Number(f.lat), Number(f.lng)] : null; }
}

async function renderCuaca() {
    const f = currentFarmer, box = el("cuacaContent");
    box.innerHTML = "<p class='muted'>Memuat prakiraan cuaca...</p>";
    const pos = await koordinatLahan(f);
    if (!pos) { box.innerHTML = "<p class='muted'>Koordinat lahan belum tersedia.</p>"; return; }
    try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${pos[0].toFixed(5)}&longitude=${pos[1].toFixed(5)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FMakassar&forecast_days=7`;
        const d = (await (await fetch(u)).json()).daily;
        const hujan3 = d.precipitation_sum.slice(0, 3).reduce((s, v) => s + v, 0), hujan7 = d.precipitation_sum.reduce((s, v) => s + v, 0);
        const saran = hujan3 >= 50 ? "Hujan lebat diperkirakan. Pastikan parit drainase lancar dan tunda pemupukan."
            : hujan7 < 5 && Math.max(...d.temperature_2m_max) >= 33 ? "Hampir tanpa hujan dan panas. Periksa kelembapan tanah dan siram bila perlu."
            : "Cuaca relatif normal. Lanjutkan jadwal kerja seperti biasa.";
        box.innerHTML = `<div class="status"><b>Saran:</b> ${saran}</div>
            <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Suhu</th><th>Hujan (mm)</th><th>Peluang hujan</th></tr></thead><tbody>
            ${d.time.map((t, i) => `<tr><td>${tglID(t)}</td><td>${Math.round(d.temperature_2m_min[i])}-${Math.round(d.temperature_2m_max[i])} °C</td><td>${d.precipitation_sum[i]}</td><td>${d.precipitation_probability_max[i] ?? "-"}%</td></tr>`).join("")}
            </tbody></table></div><p class="muted" style="margin-top:10px">Sumber: Open-Meteo, untuk titik pusat petak lahan Anda. Saran bersifat umum.</p>`;
    } catch (e) { box.innerHTML = "<p class='muted'>Prakiraan cuaca tidak dapat dimuat. Periksa koneksi internet.</p>"; }
}

// ---------- 4. Harga, mitra, dan biaya ----------
function renderHarga() {
    const f = currentFarmer, a = f.alokasi, h = f.hppDetail, prod = Number(f.production || 0);
    if (!a) { el("hargaContent").innerHTML = "<p class='muted'>Data alokasi belum tersedia.</p>"; return; }
    const baris = MITRA.map(m => ({ ...m, pct: a[m.key], kg: prod * a[m.key] }));
    const omzet = baris.reduce((s, b) => s + b.kg * b.harga, 0), bar = (v, t) => `<div style="background:#e8f2e9;border-radius:4px"><div style="width:${Math.round(v / t * 100)}%;background:#176b3a;height:10px;border-radius:4px"></div></div>`;
    el("hargaContent").innerHTML = `
        <div class="table-wrap"><table><thead><tr><th>Saluran</th><th>Harga beli/kg</th><th>Porsi</th><th>kg/bulan</th><th>Omzet/bulan</th></tr></thead><tbody>
        ${baris.map(b => `<tr><td>${escapeHTML(b.nama)}</td><td>${rupiah(b.harga)}</td><td>${Math.round(b.pct * 100)}%</td><td>${numberFormat(b.kg)}</td><td>${rupiah(b.kg * b.harga)}</td></tr>`).join("")}
        <tr><th>Total</th><th>${rupiah(Math.round(omzet / prod))} (rata-rata)</th><th>100%</th><th>${numberFormat(prod)}</th><th>${rupiah(omzet)}</th></tr></tbody></table></div>
        <h3 class="subheading">Rincian biaya per bulan</h3>
        <div class="info-grid">${[["Pupuk & perawatan", h.pupuk], ["Tenaga kerja", h.tenaga], ["Panen & pengemasan", h.panen]].map(([n, v]) => `<div class="info-item"><small>${n}</small><h3>${rupiah(v)}</h3>${bar(v, h.total)}</div>`).join("")}</div>
        <div class="status" style="margin-top:15px">Biaya pokok: <b>${rupiah(Math.round(h.total / prod))}/kg</b>. Harga di bawah ini berarti rugi. Porsi ke Pasar Segiri (${rupiah(MITRA[2].harga)}/kg) ${MITRA[2].harga < h.total / prod ? "<b>lebih rendah dari biaya pokok</b>, jadi tekan sortiran lewat penanganan pascapanen yang baik." : "masih di atas biaya pokok."}</div>`;
}

// ---------- 5. Hama & penyakit ----------
const HAMA = [
    ["Kutu putih pepaya", "Kapas putih pada daun, buah, dan tangkai; daun keriting dan menguning.", "Pangkas dan musnahkan bagian terserang, semprot air bertekanan, jaga semut. Laporkan bila meluas ke penyuluh/POPT."],
    ["Tungau", "Bintik kuning keperakan pada daun, daun mengering terutama saat kemarau.", "Jaga kelembapan, buang daun terserang, pantau tiap minggu."],
    ["Antraknosa (busuk buah)", "Bercak cokelat cekung pada buah, makin parah saat hujan.", "Buang buah sakit, jaga sirkulasi udara, panen tepat waktu, hindari luka saat panen."],
    ["Busuk akar/pangkal batang", "Layu mendadak, pangkal batang busuk, tanah tergenang.", "Perbaiki drainase, hindari genangan, cabut dan jauhkan tanaman sakit."],
    ["Virus bercak cincin (PRSV)", "Mosaik dan bercak cincin pada buah, daun menyempit.", "Tidak ada obatnya. Cabut dan musnahkan tanaman sakit, kendalikan kutu daun, pakai bibit sehat."],
    ["Lalat buah", "Buah berlubang kecil, bagian dalam busuk dan berulat.", "Bungkus buah, kumpulkan dan kubur buah jatuh, pasang perangkap."]
];

function renderHama() {
    el("hamaContent").innerHTML = HAMA.map(([n, g, p]) => `<div class="solution"><h3>${n}</h3><p><b>Ciri:</b> ${g}</p><p><b>Tindakan awal:</b> ${p}</p></div>`).join("") +
        `<p class="muted">Panduan umum. Untuk dosis dan jenis pestisida, konsultasikan ke penyuluh pertanian atau BPTP setempat.</p>`;
}

// ---------- 6. Laporan admin ----------
let pasokanChart = null;
function pasokanBulanan() {
    return dataMeta.bulan.map((b, i) => {
        const r = { bulan: b, era: 0, hyper: 0, segiri: 0, petani: 0 };
        farmers.forEach(f => { const kg = f.panenBulanan?.[i] || 0; if (!kg || !f.alokasi) return; r.petani++; MITRA.forEach(m => r[m.key] += kg * f.alokasi[m.key]); });
        return r;
    });
}

function renderAdminReport() {
    const p = pasokanBulanan(), cv = el("pasokanChart");
    if (typeof Chart !== "undefined" && cv) {
        pasokanChart?.destroy();
        pasokanChart = new Chart(cv, { type: "bar", data: { labels: p.map(r => bulanID(r.bulan)),
            datasets: MITRA.map((m, i) => ({ label: m.nama, data: p.map(r => Math.round(r[m.key])), backgroundColor: ["#176b3a", "#3498db", "#e7a52e"][i] })) },
            options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } } });
    }
    const today = hariIni(), batas = addDays(today, 30);
    const naik = farmers.flatMap(f => jadwalPanen(f).filter(x => x.tgl >= today && x.tgl <= batas).map(x => ({ ...x, f }))).sort((a, b) => a.tgl.localeCompare(b.tgl));
    el("reportUpcoming").innerHTML = naik.length ? `<div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Petani</th><th>Panen ke-</th><th>Target (kg)</th></tr></thead><tbody>${naik.map(x => `<tr><td>${tglID(x.tgl)}</td><td>${escapeHTML(x.f.name)}</td><td>${x.ke}</td><td>${numberFormat(x.kg)}</td></tr>`).join("")}</tbody></table></div>`
        : `<p class="muted">Belum ada panen terjadwal dalam 30 hari ke depan. Panen pertama: ${tglID(farmers.map(f => f.jadwal?.panen[0]).filter(Boolean).sort()[0])}.</p>`;
    const cat = loadCatatan(), rows = farmers.filter(f => cat[f.id]?.panen.length);
    el("reportRealisasi").innerHTML = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Petani</th><th>Panen tercatat (kg)</th><th>Omzet</th><th>Biaya</th></tr></thead><tbody>${rows.map(f => { const c = cat[f.id]; return `<tr><td>${escapeHTML(f.name)}</td><td>${numberFormat(c.panen.reduce((s, x) => s + x.kg, 0))}</td><td>${rupiah(c.panen.reduce((s, x) => s + x.kg * x.harga, 0))}</td><td>${rupiah(c.biaya.reduce((s, x) => s + x.nominal, 0))}</td></tr>`; }).join("")}</tbody></table></div>`
        : `<p class="muted">Belum ada catatan di perangkat ini. Setelah ada database online, catatan semua petani akan muncul di sini.</p>`;
}

function exportPasokanCSV() {
    downloadFile("pasokan_bulanan.csv", "bulan,jumlah_petani_panen," + MITRA.map(m => m.nama.replaceAll(",", "")).join(",") + ",total_kg\n" +
        pasokanBulanan().map(r => [r.bulan.slice(0, 7), r.petani, ...MITRA.map(m => Math.round(r[m.key])), Math.round(MITRA.reduce((s, m) => s + r[m.key], 0))].join(",")).join("\n"));
}

// ---------- PWA (offline) ----------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
