/**
 * LAWATAN MURID SAMBIL BELAJAR - Status Check Module
 * JPN Pahang
 * (Frontend aligned with backend response: { ok, mode, applications[] })
 */

// ===== STATUS CHECK =====
function setupStatusCheck() {
  const btn = $('checkStatusBtn');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const input = ($('statusInput')?.value || '').trim();

    if (!input) {
      return Swal.fire({
        icon: 'warning',
        title: 'Sila masukkan Kod Sekolah atau Request ID'
      });
    }

    showLoading();
    // Reset paparan status lama (SELAMAT)
    const box = $('statusResult');
    if (box) {
      box.innerHTML = '';
      box.classList.add('hidden');
    }

    try {
      let url = CONFIG.GAS_URL + '?action=checkStatus';

        if (input.toUpperCase().startsWith('REQ-')) {
          url += '&id=' + encodeURIComponent(input);
        } else {
          url += '&schoolCode=' + encodeURIComponent(input);
        }
      const res = await fetch(url);
      const j = await res.json();
      hideLoading();

      if (!j || !j.ok) {
        await Swal.fire({
          icon: 'error',
          title: 'Tidak Dijumpai',
          text: j?.message || 'Permohonan tidak dijumpai.'
        });
        return;
      }

      // ===== BACKEND HANTAR applications[] =====
      const list = Array.isArray(j.applications) ? j.applications : [];

      if (list.length === 0) {
        await Swal.fire({
          icon: 'info',
          title: 'Status Permohonan',
          text: 'Tiada permohonan dijumpai.'
        });
        return;
      }

      // ===== KES: BANYAK PERMOHONAN (KOD SEKOLAH) – PAPAR DALAM PAGE =====
      const box = $('statusResult');
      if (!box) return;

      const ico = {
        down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>',
        doc:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 2h9l5 5v15H6z"/><path d="M9 14l2 2 4-4"/></svg>'
      };

      box.innerHTML = `
        <span class="result-title">${list.length} PERMOHONAN DITEMUI UNTUK ${input.toUpperCase()}</span>
        <div class="pass-grid">
          ${list.map((req, i) => {
            const S = String(req.status || '').toUpperCase();
            const isQuery = (S === 'QUERY' || S === 'QUERY_SENT');
            const isRejected = S.startsWith('FINAL_REJECTED');
            const isApproved = S.startsWith('FINAL_APPROVED');
            const suratKelulusan =
                Array.isArray(req.letters) ? req.letters[0] : null;

            const stampedPDFs = [
              { label: 'Kertas Kerja / Cadangan (Disemak)', url: getLastUrl(req.fileKertasKerja) },
              { label: 'Surat Litup (Disemak)', url: getLastUrl(req.fileSuratLitup) },
              { label: 'Lampiran A (Disemak)', url: getLastUrl(req.fileMaklumatAnggota) }
            ].filter(f => f.url);

            const stamp = isApproved
              ? `<div class="stamp-round"><span class="s">JPN PAHANG</span><span class="m">DILULUS</span><span class="s">★ LSBM ★</span></div>`
              : isRejected
                ? `<div class="stamp-rect">TIDAK<br>DILULUSKAN</div>`
                : `<div class="stamp-wait">DALAM<br>PROSES</div>`;

            return `
              <div class="paper pass-card">
                ${stamp}
                <span class="pass-id">${i + 1}. ${req.requestId}</span>
                <div class="pass-dest">
                  <span class="lbl">SEKOLAH</span>
                  <span class="v">${req.schoolName}</span>
                </div>
                <div class="pass-meta">
                  <div><span class="lbl">TARIKH</span>${fmtDateToDisplay(req.travelStart)} – ${fmtDateToDisplay(req.travelEnd)}</div>
                  <div><span class="lbl">STATUS</span>${req.status}</div>
                  ${req.queryId ? `<div><span class="lbl">QUERY ID</span>${req.queryId}</div>` : ''}
                </div>
                ${isQuery && req.queryNote ? `
                  <div class="note-box"><span class="lbl">CATATAN PEGAWAI</span>${req.queryNote}</div>
                ` : ''}
                ${(suratKelulusan || (isApproved && stampedPDFs.length)) ? `
                  <div class="pass-links">
                    ${suratKelulusan ? `
                      <a href="${suratKelulusan}" target="_blank" class="pass-link primary">${ico.down}Muat Turun ${isRejected ? 'Surat Keputusan' : 'Surat Kelulusan'}</a>
                    ` : ''}
                    ${isApproved ? stampedPDFs.map(f => `
                      <a href="${f.url}" target="_blank" class="pass-link">${ico.doc}${f.label}</a>
                    `).join('') : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;

      box.classList.remove('hidden');
      return;


    } catch (err) {
      hideLoading();
      console.error('Status check error:', err);
      Swal.fire({
        icon: 'error',
        title: 'Ralat sambungan',
        text: err.message || 'Ralat tidak dijangka'
      });
    }
  });
}

// ===== HELPER =====
function renderPdfLinks(label, raw) {
  if (!raw) {
    return `<p>• <b>${label}</b>: <em>Tiada fail</em></p>`;
  }

  const urls = String(raw)
    .split(/\s*;\s*/)
    .filter(Boolean);

  return `
    <div class="mt-2">
      <b>📎 ${label}:</b><br>
      ${urls.map((u, i) => `
        <a href="${u}" target="_blank"
          class="block text-green-700 underline">
          Buka PDF ${urls.length > 1 ? `(${i + 1})` : ''}
        </a>
      `).join('')}
    </div>
  `;
}
function getLastUrl(raw) {
  const urls = String(raw || '')
    .split(/\s*;\s*/)
    .filter(Boolean);
  return urls.length ? urls[urls.length - 1] : null;
}
// ===== BUTANG RESPOND QUERY =====
function goToQueryFromStatus(requestId, queryId) {
  // Tukar ke tab "Respon Query"
  document.getElementById('tabQueryRespond')?.click();

  // Tunggu DOM tab siap render
  setTimeout(() => {
    const qIdEl = $('respQueryId');
    const schEl = $('respSchoolCode');

    if (qIdEl && queryId) qIdEl.value = queryId;
    if (schEl) schEl.value = '';

    if (queryId) {
      loadQueryInfo(queryId);
    }

    $('queryRespondSection')?.scrollIntoView({ behavior: 'smooth' });
  }, 300);
}

// ===== LOAD QUERY INFO (SAFE, READ-ONLY) =====
async function loadQueryInfo(queryId) {
  if (!queryId) return;

  try {
    const url = CONFIG.GAS_URL +
      '?action=checkStatus&id=' + encodeURIComponent(queryId);

    const res = await fetch(url);
    const j = await res.json();

    if (!j || !j.ok || !Array.isArray(j.applications) || j.applications.length === 0) {
    if (infoBox && txt) {
      txt.textContent = '❌ Maklumat tidak ditemui untuk Query ID ini.';
      infoBox.classList.remove('hidden');
    }
    return;
  }


    const req = j.applications[0];
    const infoBox = document.getElementById('queryOfficerNoteBox');
    const txt = document.getElementById('queryOfficerNoteText');

    if (infoBox && txt) {
      txt.textContent =
        `Sekolah: ${req.schoolName || '-'}\n` +
        `Tarikh: ${req.travelStart || ''} - ${req.travelEnd || ''}\n` +
        `Status: ${req.status || '-'}\n\n` +
        `Catatan Pegawai:\n${req.queryNote || '-'}`;

      infoBox.classList.remove('hidden');
    }

  } catch (err) {
    console.error('loadQueryInfo error', err);
  }
}

// ===== INITIALIZE STATUS MODULE =====
function initializeStatus() {
  setupStatusCheck();
}
