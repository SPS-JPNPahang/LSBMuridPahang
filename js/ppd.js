/**
 * LAWATAN MURID SAMBIL BELAJAR - PPD Module (VIEWER ONLY)
 * JPN Pahang
 */

// ===== LOAD PPD REQUESTS =====
async function loadPPDRequests(){
  if (!ppdSecret || !ppdDistrict) {
    $('ppdNewTable').innerHTML = '<p class="board-empty">Sila log masuk PPD</p>';
    $('ppdReviewedTable').innerHTML = '<p class="board-empty">Sila log masuk PPD</p>';
    return;
  }

  try {
    showLoading();
    const url = CONFIG.GAS_URL + '?action=listRequests&secret=' + encodeURIComponent(ppdSecret) + '&district=' + encodeURIComponent(ppdDistrict);
    const res = await fetch(url);
    const j = await res.json();
    hideLoading();

    if (!j.ok) {
      await Swal.fire({icon:'error', title:'Gagal', text:j.message||'Error'});
      return;
    }

    const allRequests = j.requests || [];
    const newReqs = [];
    const reviewedReqs = [];

    allRequests.forEach(req => {
      const s = String(req['Status'] || '').toUpperCase();
      if (s.indexOf('REVIEWED') > -1 || s.indexOf('PREAPPROVED') > -1 || s.indexOf('READY_FOR_DP') > -1 || s.indexOf('FINAL_APPROVED') > -1 || s.indexOf('FINAL_REJECTED') > -1) {
        reviewedReqs.push(req);
      } else {
        newReqs.push(req);
      }
    });

    renderPPDTable('ppdNewTable', newReqs);
    renderPPDTable('ppdReviewedTable', reviewedReqs);

  } catch (err) {
    hideLoading();
    console.error('PPD load error:', err);
    Swal.fire({icon:'error', title:'Ralat sambungan', text:err.message||''});
  }
}

// ===== RENDER PPD TABLE (VIEWER ONLY - NO ACTION BUTTONS) =====
function renderPPDTable(containerId, requests) {
  const container = $(containerId);
  if (!container) return;

  container.innerHTML = '';

  if (!requests || !requests.length) {
    container.innerHTML = '<p class="board-empty">Tiada permohonan.</p>';
    return;
  }

  const rows = requests
    .slice()
    .sort((a,b)=>{
      const da = new Date(a['Submission Time']||0);
      const db = new Date(b['Submission Time']||0);
      return db - da;
    })

    .map(req=>({
      sekolah: `<span class="b-main" title="${req['School Name'] || ''}">${req['School Name'] || '-'}</span><span class="b-sub">${req['School Code'] || ''} · ${req['Category'] || ''}</span>`,
      destinasi: `<span class="b-text" title="${String(req['PlaceVisit'] || '').replace(/"/g, '&quot;')}">${req['PlaceVisit'] || '-'}</span>`,
      mohon: `<span class="b-date">${fmtDateToDisplay(req['Submission Time'])}</span>`,
      lawatan: `<span class="b-date">${fmtDateToDisplay(req['Travel Start'])}</span>`,
      status: statusFlap(req['Status']),
      tindakan: `<div class="b-actions"><button data-id="${req['Request ID']}" class="ppd-view-files bbtn bbtn-out">Lihat Fail</button></div>`
    }));

  const cols = [
    { key: 'sekolah',   label: 'SEKOLAH',        w: 'minmax(0, 1.3fr)' },
    { key: 'destinasi', label: 'DESTINASI',      w: 'minmax(0, 1.1fr)' },
    { key: 'mohon',     label: 'TARIKH MOHON',   w: '120px' },
    { key: 'lawatan',   label: 'TARIKH LAWATAN', w: '130px' },
    { key: 'status',    label: 'STATUS',         w: '112px' },
    { key: 'tindakan',  label: '',               w: '120px' }
  ];
  container.appendChild(makeBoard(rows, cols));

  container.querySelectorAll('.ppd-view-files').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const id = e.currentTarget.dataset.id;
      const req = requests.find(r=>r['Request ID']===id);
      if (req) showPPDRequestDetails(req);
    });
  });
}

function showPPDRequestDetails(req) {
  const infoHtml = buildInfoHtml(req, [
    ['Request ID', req['Request ID']],
    ['Kod Sekolah', req['School Code']],
    ['Nama Sekolah', req['School Name']],
    ['Daerah', req['Daerah']],
    ['Tarikh Permohonan', fmtDateToDisplay(req['Submission Time'])],
    ['Tarikh Lawatan', `${fmtDateToDisplay(req['Travel Start'])} – ${fmtDateToDisplay(req['Travel End'])}`],
    ['Bil Murid', req['BM']],
    ['Bil Pengiring', req['BP']],
    ['Status', req['Status']]
  ]);

  Swal.fire({
    title: 'Butiran Permohonan',
    html: infoHtml,
    width: 900,
    showCloseButton: true,
    confirmButtonText: 'Tutup'
  });
}

// ===== INITIALIZE PPD MODULE =====
function initializePPD() {
  // PPD module is ready (auth handlers in auth.js)
} 
