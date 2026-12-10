/**
 * LAWATAN MURID SAMBIL BELAJAR - Officer Module
 * JPN Pahang
 */

// ===== GET LATEST LETTER INFO (MAX JILID, THEN MAX BIL) =====
function getLatestLetterInfo(data) {
  let maxJilid = 0;
  let maxBil = 0;
  
  data.forEach(req => {
    const jilid = parseInt(req['LetterJilid'] || '0', 10);
    const bil = parseInt(req['LetterNo'] || '0', 10);
    
    if (jilid > maxJilid) {
      maxJilid = jilid;
      maxBil = bil;
    } else if (jilid === maxJilid && bil > maxBil) {
      maxBil = bil;
    }
  });
  
  return {
    jilid: maxJilid || '-',
    bil: maxBil || '-'
  };
}

// ===== LOAD REQUESTS =====
async function loadRequests(){
  if (!officerSecret) {
    if (requestsCache && requestsCache.length) { renderTablesFromCache(); return; }
    return Swal.fire({icon:'warning',title:'Sila log masuk dahulu.'});
  }
  try {
    showLoading();
    const res = await fetch(CONFIG.GAS_URL + '?action=listRequests&secret=' + encodeURIComponent(officerSecret));
    const j = await res.json();
    hideLoading();
    if (!j.ok) return Swal.fire({icon:'error',title:'Gagal',text:j.message||''});
    const requests = j.requests || [];
    requestsCache = requests;
    renderTablesFromCache();
  } catch (err) { 
    hideLoading(); 
    Swal.fire({icon:'error',title:'Ralat',text:err.message||''}); 
  }
}

// ===== LAJUR PAPAN PEGAWAI =====
const OFFICER_BOARD_COLS = [
  { key: 'sekolah',  label: 'SEKOLAH',   w: 'minmax(0, 1.3fr)' },
  { key: 'ketua',    label: 'KETUA',     w: 'minmax(0, 1fr)' },
  { key: 'destinasi',label: 'DESTINASI', w: 'minmax(0, 1fr)' },
  { key: 'tarikh',   label: 'TARIKH',    w: '108px' },
  { key: 'status',   label: 'STATUS',    w: '112px' },
  { key: 'tindakan', label: '',          w: '236px' }
];

// ===== RENDER TABLES =====
function renderTablesFromCache(){
  const requests = requestsCache || [];

  const selCategory = $('filterCategory')?.value || '';
  const selStatus = $('filterStatus')?.value || '';
  const search = ($('searchBox')?.value || '').toLowerCase();
  const selYear = $('filterYear')?.value || '';

  const newRows = [];
  const rejectedRows = [];
  const approvedRows = [];

  requests
    .slice()
    .sort((a, b) => {
      const da = new Date(a['Submission Time'] || 0);
      const db = new Date(b['Submission Time'] || 0);
      return db - da; // TERKINI MASUK DI ATAS
    })

    .forEach(req=>{
      const status = String(req['Status']||'').toUpperCase();
      const category = req['Category'] || '';
      const school = String(req['School Name']||'').toLowerCase();
      const code = String(req['School Code']||'').toLowerCase();
      const submissionTime = req['Submission Time'] || '';
      const travelStart = req['Travel Start'] || '';

      const year = submissionTime
        ? new Date(submissionTime).getFullYear().toString()
        : '';


      // FILTER
      if (selCategory && category !== selCategory) return;
      if (selStatus && !status.includes(selStatus)) return;
      if (selYear && year !== selYear) return;
      if (search && !school.includes(search) && !code.includes(search)) return;

// ===== DYNAMIC TINDAKAN BUTTONS & SURAT LINK BASED ON STATUS =====
      let tindakanButtons = '';
      let suratLink = '';
      const infoBtn = `<button data-id="${req['Request ID']}" class="view-files bbtn bbtn-out">INFO</button>`;
      
      if (status.includes('FINAL_APPROVED') || status.includes('FINAL_REJECTED')) {
        // FINAL_APPROVED / FINAL_REJECTED: Show letter link + INFO
        const isRejected = status.includes('FINAL_REJECTED');
        const letters = req['Letters'] || req['letters'] || '';
        
        if (letters) {
          const letterUrls = String(letters).split(/\s*;\s*/).filter(Boolean);
          
          if (letterUrls.length > 0) {
            suratLink = letterUrls.map((url, idx) => {
              const label = letterUrls.length > 1 ? `Surat ${idx + 1}` : (isRejected ? 'Surat Gagal' : 'Surat');
              return `<a href="${url}" target="_blank" class="bbtn bbtn-gold">${label}</a>`;
            }).join('');
          }
        }
        
        tindakanButtons = infoBtn + suratLink;
        
      } else if (status.includes('REVIEWED_FOR_TP')) {
        // REVIEWED_FOR_TP: INFO only (waiting TP approval)
        tindakanButtons = infoBtn;
        
      } else {
        // NEW: Pegawai pilih LULUS atau GAGAL
        tindakanButtons = infoBtn + `
          <button data-id="${req['Request ID']}" class="btn-preapprove bbtn bbtn-green">LULUS</button>
          <button data-id="${req['Request ID']}" class="btn-gagal bbtn bbtn-red">GAGAL</button>
        `;
      }

      const ketuaNama = String(req['LeaderNames'] || '').replace(/[\[\]"]/g,'');
      const ketuaTel = String(req['LeaderPhones'] || '').replace(/[\[\]"]/g,'');
      const keputusanNota = (status.includes('REVIEWED_FOR_TP') && req['Keputusan'])
        ? `<span class="b-sub">Keputusan: ${req['Keputusan']}</span>` : '';

      const row = {
        sekolah:   `<span class="b-main" title="${req['School Name'] || ''}">${req['School Name'] || '-'}</span><span class="b-sub">${req['School Code'] || ''} · ${category}</span>`,
        ketua:     `<span class="b-text" title="${ketuaNama}">${ketuaNama || '-'}</span><span class="b-sub">${ketuaTel}</span>`,
        destinasi: `<span class="b-text" title="${String(req['PlaceVisit'] || '').replace(/"/g, '&quot;')}">${req['PlaceVisit'] || '-'}</span>`,
        tarikh:    `<span class="b-date">${fmtDateToDisplay(travelStart)}</span><span class="b-sub">Mohon ${fmtDateToDisplay(submissionTime)}</span>`,
        status:    statusFlap(status) + keputusanNota,
        tindakan:  `<div class="b-actions">${tindakanButtons}</div>`
      };

      // ===== PUSH TO CORRECT TABLE =====
      if (status.includes('FINAL_REJECTED')) {
        rejectedRows.push(row);
        
      } else if (
        status === 'QUERY_RESPONDED' ||
        status === 'NEW'
      ) {
        newRows.push(row);
        
      } else if (
        status.includes('FINAL_APPROVED') ||
        status.includes('REVIEWED_FOR_TP')
      ) {
        approvedRows.push(row);
        
      } else {
        newRows.push(row);
      }

    });

  $('tableNew').innerHTML = '';
  $('tableRejected').innerHTML = '';
  $('tableApproved').innerHTML = '';
  
  $('tableNew').appendChild(makeBoard(newRows, OFFICER_BOARD_COLS));
  $('tableRejected').appendChild(makeBoard(rejectedRows, OFFICER_BOARD_COLS));
  $('tableApproved').appendChild(makeBoard(approvedRows, OFFICER_BOARD_COLS));

// MAKLUMAN FOOTER
  const latest = getLatestLetterInfo((requestsCache || []).filter(r => {
    const s = String(r['Status'] || '');
    return s.includes('FINAL_APPROVED') || s.includes('FINAL_REJECTED');
  }));
  const oldFooter = document.getElementById('maklumanFooter');
  if (oldFooter) oldFooter.remove();
  
  const footer = document.createElement('div');
  footer.id = 'maklumanFooter';
  footer.className = 'makluman-footer';
  footer.innerHTML = `<span class="t">MAKLUMAN</span> Surat Kelulusan Terkini <strong>JILID ${latest.jilid}</strong> &amp; <strong>BIL ${latest.bil}</strong>`;
  
  const tableApproved = $('tableApproved');
  if (tableApproved && tableApproved.parentElement) {
    tableApproved.parentElement.appendChild(footer);
  }
  
  // ===== UPDATE COUNTER =====
  $('countNew').textContent = newRows.length;
  $('countRejected').textContent = rejectedRows.length;
  $('countApproved').textContent = approvedRows.length;

  attachOfficerEventHandlers();
}
// ===== ATTACH EVENT HANDLERS =====
function attachOfficerEventHandlers() {
        document.querySelectorAll('.view-files').forEach(btn=>{
        btn.addEventListener('click', async (ev)=>{
          const id = ev.currentTarget.dataset.id;
          const req = (requestsCache || []).find(r => String(r['Request ID']) === String(id));
          if (!req) {
            return Swal.fire({ icon:'error', title:'Rekod tidak ditemui' });
          }

          // ===== RINGKASAN PERMOHONAN =====
          const infoHtml = buildInfoHtml(req, [
            ['Request ID', req['Request ID']],
            ['Kod Sekolah', req['School Code']],
            ['Nama Sekolah', req['School Name']],
            ['Daerah', req['Daerah']],
            ['Tarikh Lawatan', `${fmtDateToDisplay(req['Travel Start'])} – ${fmtDateToDisplay(req['Travel End'])}`],
            ['Status', req['Status']],
            ['Bil Murid', req['BM']],
            ['Bil Pengiring', req['BP']],
            ['Keputusan Pegawai', req['Keputusan']]
          ], { history: req['QueryHistory'] || '' });

          await Swal.fire({
            title: 'Butiran Permohonan',
            html: infoHtml,
            width: 900,
            showCloseButton: true,
            confirmButtonText: 'Tutup'
          });
        });
      });


  // ===== SENARAI JUSTIFIKASI GAGAL (tambah/ubah di sini) =====
  const JUSTIFIKASI_LIST = [
    'Senarai peserta tidak lengkap',
    'Nisbah / kelayakan peserta',
    'Kewangan / kutipan',
    'Kertas kerja tidak lengkap',
    'Lampiran A tidak lengkap',
    'Surat litup tiada / salah',
    'Tiada tandatangan / cop',
    'Permit bas / lesen pemandu',
    'Dokumen tidak lengkap / tidak selaras',
    'Tarikh / lokasi tidak dibenarkan',
    'Salah saluran / permohonan pendua'
  ];

  document.querySelectorAll('.btn-gagal').forEach(btn=>{
    btn.addEventListener('click', async ev=>{
      const id = ev.currentTarget.dataset.id;
      const targetBtn = ev.currentTarget;
      targetBtn.disabled = true;
      const origText = targetBtn.textContent;
      targetBtn.textContent = 'Processing...';

      try {
        const optionsHtml = JUSTIFIKASI_LIST.map(j => `<option value="${j}">${j}</option>`).join('');

        const { value: formValues } = await Swal.fire({
          title: 'GAGAL — Hantar kepada Timbalan',
          html: `
            <div style="text-align:left">
              <label for="swal_g_noJilid" class="swal-label">No Jilid (contoh: 24)</label>
              <input id="swal_g_noJilid" class="swal2-input" placeholder="No Jilid (contoh: 24)">

              <label for="swal_g_bilSurat" class="swal-label">Bil Surat (contoh: 25)</label>
              <input id="swal_g_bilSurat" class="swal2-input" placeholder="Bil Surat (contoh: 25)">

              <label for="swal_g_tarikhSurat" class="swal-label">Tarikh Surat</label>
              <input id="swal_g_tarikhSurat" type="date" class="swal2-input" value="${new Date().toISOString().slice(0,10)}">

              <label for="swal_g_justifikasi" class="swal-label">Justifikasi <span class="req">*</span></label>
              <select id="swal_g_justifikasi" class="swal2-select" style="width:100%;margin:0">
                <option value="">— Sila pilih —</option>
                ${optionsHtml}
                <option value="__LAIN__">Lain-lain</option>
              </select>
              <textarea id="swal_g_lain" class="swal2-textarea" placeholder="Nyatakan justifikasi..." style="display:none;width:100%;margin:8px 0 0 0;box-sizing:border-box"></textarea>
            </div>
          `,
          focusConfirm: false,
          showCancelButton: true,
          confirmButtonText: 'Hantar ke Timbalan',
          cancelButtonText: 'Batal',
          didOpen: () => {
            const sel = document.getElementById('swal_g_justifikasi');
            const lain = document.getElementById('swal_g_lain');
            sel.addEventListener('change', () => {
              lain.style.display = sel.value === '__LAIN__' ? 'block' : 'none';
            });
          },
          preConfirm: () => {
            const noJ = (document.getElementById('swal_g_noJilid')||{}).value.trim();
            const bil = (document.getElementById('swal_g_bilSurat')||{}).value.trim();
            const tar = (document.getElementById('swal_g_tarikhSurat')||{}).value;
            const sel = (document.getElementById('swal_g_justifikasi')||{}).value;
            const lain = (document.getElementById('swal_g_lain')||{}).value.trim();

            if (!noJ || !bil) {
              Swal.showValidationMessage('Sila isi sekurang-kurangnya No Jilid dan Bil Surat');
              return false;
            }
            if (!sel) {
              Swal.showValidationMessage('Sila pilih justifikasi');
              return false;
            }
            if (sel === '__LAIN__' && !lain) {
              Swal.showValidationMessage('Sila nyatakan justifikasi');
              return false;
            }
            return {
              noJilid: noJ,
              bilSurat: bil,
              tarikhSurat: tar,
              justifikasi: sel === '__LAIN__' ? lain : sel
            };
          }
        });

        if (!formValues) return;

        const composedNote = `No Jilid: ${formValues.noJilid}, Bil: ${formValues.bilSurat}, Tarikh: ${formValues.tarikhSurat || '-'}`;

        showLoading();
        const ok = await sendOfficerAction(id, 'preapprove', composedNote, 'TP', {
          keputusan: 'GAGAL',
          justifikasi: formValues.justifikasi,
          letterJilid: formValues.noJilid,
          letterNo: formValues.bilSurat,
          letterDate: formValues.tarikhSurat || ''
        });
        hideLoading();

        if (!ok) return;

        await Swal.fire({
          icon: 'success',
          title: 'Maklumat disimpan',
          text: 'Keputusan GAGAL telah dihantar ke Timbalan untuk pengesahan.',
          timer: 1400,
          showConfirmButton: false
        });

        if (officerSecret) await loadRequests();
        else renderTablesFromCache();

      } catch (err) {
        hideLoading();
        console.error('Gagal action error:', err);
        await Swal.fire({ icon: 'error', title: 'Ralat', text: err.message || String(err) });
      } finally {
        targetBtn.disabled = false;
        targetBtn.textContent = origText;
      }
    });
  });

  document.querySelectorAll('.btn-preapprove').forEach(btn=>{
    btn.addEventListener('click', async ev=>{
      const id = ev.currentTarget.dataset.id;
      const req = (requestsCache || []).find(r => String(r['Request ID']) === String(id));
      if (!req) return Swal.fire({ icon:'error', title:'Tidak jumpa rekod' });
      
      const targetBtn = ev.currentTarget;
      targetBtn.disabled = true;
      const origText = targetBtn.textContent;
      targetBtn.textContent = 'Processing...';
      
      try {
        const { value: formValues } = await Swal.fire({
          title: 'Semak & Hantar kepada Timbalan',
          html: `
            <div style="text-align:left">
              <label for="swal_noJilid" class="swal-label">No Jilid (contoh: 24)</label>
              <input id="swal_noJilid" class="swal2-input" placeholder="No Jilid (contoh: 24)">

              <label for="swal_bilSurat" class="swal-label">Bil Surat (contoh: 25)</label>
              <input id="swal_bilSurat" class="swal2-input" placeholder="Bil Surat (contoh: 25)">

              <label for="swal_tarikhSurat" class="swal-label">Tarikh Surat</label>
              <input id="swal_tarikhSurat" type="date" class="swal2-input" value="${new Date().toISOString().slice(0,10)}">

              <label for="swal_note" class="swal-label">Catatan pendek untuk Timbalan (pilihan)</label>
              <textarea id="swal_note" class="swal2-textarea" placeholder="Catatan pendek untuk Timbalan (pilihan)..."></textarea>
            </div>
          `,
          focusConfirm: false,
          showCancelButton: true,
          confirmButtonText: 'Seterusnya →',
          cancelButtonText: 'Batal',
          preConfirm: () => {
            const noJ = (document.getElementById('swal_noJilid')||{}).value.trim();
            const bil = (document.getElementById('swal_bilSurat')||{}).value.trim();
            const tar = (document.getElementById('swal_tarikhSurat')||{}).value;
            const note = (document.getElementById('swal_note')||{}).value.trim();

            if (!noJ || !bil) {
              Swal.showValidationMessage('Sila isi sekurang-kurangnya No Jilid dan Bil Surat');
              return false;
            }
            return { noJilid: noJ, bilSurat: bil, tarikhSurat: tar, note };
          }
        });

        if (!formValues) {
          targetBtn.disabled = false;
          targetBtn.textContent = origText;
          return;
        }

        const { value: wantStamp } = await Swal.fire({
          title: 'Tambah Cop Pada PDF?',
          html: `
            <p>Adakah anda mahu menambah cop rasmi pada PDF sebelum hantar ke Timbalan?</p>
            <p style="font-size:0.9em;color:#666;margin-top:8px">
              <strong>Cop akan ditambah pada:</strong><br/>
              • KERTAS KERJA / CADANGAN<br/>
              • SURAT LITUP<br/>
              • LAMPIRAN A<br/>
              • Semua mukasurat dalam setiap PDF
            </p>
          `,
          icon: 'question',
          showCancelButton: true,
          showDenyButton: true,
          confirmButtonText: 'Ya, Tambah Cop',
          denyButtonText: 'Tidak, Terus Hantar',
          cancelButtonText: 'Batal'
        });

        if (wantStamp === undefined) {
          targetBtn.disabled = false;
          targetBtn.textContent = origText;
          return;
        }

        const composedNote = `No Jilid: ${formValues.noJilid}, Bil: ${formValues.bilSurat}, Tarikh: ${formValues.tarikhSurat || '-'}, ${formValues.note ? ' | Catatan: ' + formValues.note : ''}`;

        function toIsoDateIfNeeded(s) {
          if (!s) return '';
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
          const cleaned = s.replace(/\//g, '-');
          const parts = cleaned.split('-');
          if (parts.length === 3) {
            const dd = parts[0].padStart(2,'0'), mm = parts[1].padStart(2,'0'), yyyy = parts[2];
            return `${yyyy}-${mm}-${dd}`;
          }
          return s;
        }

        const backendOptions = {
          letterJilid: formValues.noJilid || '',
          letterNo: formValues.bilSurat || '',
          letterDate: toIsoDateIfNeeded(formValues.tarikhSurat || '')
        };

        if (wantStamp === true) {
          showLoading();
          
          try {
            const filesToStamp = [
              { label: 'KERTAS KERJA/CADANGAN', url: req['File_KERTAS_KERJA'] || req['kertasKerjaUrl'] || '' },
              { label: 'File_SURAT_LITUP', url: req['File_SURAT_LITUP'] || '' },
              { label: 'LAMPIRAN A', url: req['File_MAKLUMAT_ANGGOTA'] || req['maklumatAnggotaUrl'] || '' }
            ].filter(f => f.url);

            if (filesToStamp.length === 0) {
              hideLoading();
              await Swal.fire({
                icon: 'warning',
                title: 'Tiada PDF',
                text: 'Tiada PDF untuk dicop. Sistem akan teruskan tanpa cop.'
              });
            } else {
              let stampImageFile = null;
              try {
                const stampUrl = 'https://sps-jpnpahang.github.io/LSBMuridPahang/images/cop_jpnpahang.png';
                const stampResp = await fetch(stampUrl);
                const stampBlob = await stampResp.blob();
                stampImageFile = new File([stampBlob], 'cop_jpnpahang.png', { type: 'image/png' });
              } catch (e) {
                console.log('Failed to load stamp, using text only:', e);
              }

              for (const fileInfo of filesToStamp) {
                try {
                  const urls = fileInfo.url.split(/\s*;\s*/).filter(Boolean);
                  if (urls.length === 0) continue;
                  const firstUrl = urls[0];

                  const driveFile = await fetchDriveFileAsFile(firstUrl);
                  
                  const res = await annotatePdfAndUpload({
                    requestId: id,
                    fileBlobOrFile: driveFile,
                    stampText: '',
                    stampImageFile: stampImageFile,
                    sourceLabel: fileInfo.label
                  });

                  if (!res || !res.ok) {
                    console.error('Failed to stamp:', fileInfo.label, res);
                  }
                } catch (err) {
                  console.error('Error stamping:', fileInfo.label, err);
                }
              }

              hideLoading();
              await Swal.fire({
                icon: 'success',
                title: 'Cop Berjaya Ditambah',
                text: `${filesToStamp.length} PDF telah dicop dan disimpan.`,
                timer: 1500,
                showConfirmButton: false
              });
            }
          } catch (err) {
            hideLoading();
            console.error('Stamping error:', err);
            await Swal.fire({
              icon: 'error',
              title: 'Ralat Cop',
              text: 'Gagal tambah cop. Sistem akan teruskan tanpa cop.'
            });
          }
        }

        showLoading();
        const ok = await sendOfficerAction(id, 'preapprove', composedNote, 'TP', Object.assign({ keputusan: 'LULUS' }, backendOptions));
        hideLoading();

        if (!ok) {
          targetBtn.disabled = false;
          targetBtn.textContent = origText;
          return;
        }

        await Swal.fire({
          icon: 'success',
          title: 'Maklumat disimpan',
          text: 'Permohonan telah dihantar ke Timbalan untuk tindakan.',
          timer: 1400,
          showConfirmButton: false
        });

        if (officerSecret) await loadRequests();
        else renderTablesFromCache();

      } catch (err) {
        hideLoading();
        console.error('Preapprove error:', err);
        await Swal.fire({
          icon: 'error',
          title: 'Ralat',
          text: err.message || String(err)
        });
      } finally {
        targetBtn.disabled = false;
        targetBtn.textContent = origText;
      }
    });
  });
}

// ===== SEND OFFICER ACTION =====
async function sendOfficerAction(id, type, note = '', pic = 'Menengah', options = {}) {
  if (!officerSecret) {
    return Swal.fire({ icon: 'warning', title: 'Sila log masuk sebagai Pegawai untuk tindakan ini.' });
  }
  showLoading();

  let url = CONFIG.GAS_URL + '?action=officerAction' +
            '&id=' + encodeURIComponent(id) +
            '&type=' + encodeURIComponent(type) +
            '&note=' + encodeURIComponent(note) +
            '&pic=' + encodeURIComponent(pic) +
            '&secret=' + encodeURIComponent(officerSecret);

  if (options.letterJilid !== undefined && options.letterJilid !== null && String(options.letterJilid).length) {
    url += '&letterJilid=' + encodeURIComponent(options.letterJilid);
  }
  if (options.letterNo !== undefined && options.letterNo !== null && String(options.letterNo).length) {
    url += '&letterNo=' + encodeURIComponent(options.letterNo);
  }
  if (options.letterDate !== undefined && options.letterDate !== null && String(options.letterDate).length) {
    url += '&letterDate=' + encodeURIComponent(options.letterDate);
  }
  if (options.keputusan) {
    url += '&keputusan=' + encodeURIComponent(options.keputusan);
  }
  if (options.justifikasi) {
    url += '&justifikasi=' + encodeURIComponent(options.justifikasi);
  }

  try {
    const r = await fetch(url);
    const j = await r.json();
    hideLoading();
    if (!j || !j.ok) {
      console.error('sendOfficerAction failed', j);
      Swal.fire({ icon: 'error', title: 'Tindakan gagal', text: (j && j.message) ? j.message : 'Server returned error' });
      return false;
    }
    return true;
  } catch (err) {
    hideLoading();
    console.error('sendOfficerAction catch', err);
    Swal.fire({ icon: 'error', title: 'Ralat Sambungan', text: String(err) });
    return false;
  }
}

// ===== FILTER HANDLERS =====
function setupOfficerFilters() {
  ['filterCategory','filterStatus','filterYear','searchBox'].forEach(id=>{
    const el = $(id);
    if (el) el.addEventListener('input', renderTablesFromCache);
    if (el) el.addEventListener('change', renderTablesFromCache);
  });
}
function setupCollapseHeaders() {
  document.querySelectorAll('.collapse-header').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const content = document.getElementById(targetId);
      const arrow = btn.querySelector('.arrow');

      if (!content) return;

      const isHidden = content.classList.contains('hidden');
      content.classList.toggle('hidden');

      arrow.textContent = isHidden ? '▼' : '▶';
    });
  });
}

// ===== INITIALIZE OFFICER MODULE =====
function initializeOfficer() {
  setupOfficerFilters();
  setupCollapseHeaders();
}
