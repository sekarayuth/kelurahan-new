document.addEventListener('DOMContentLoaded', () => {
    // --- KONFIGURASI API ---
    // Pastikan port sesuai dengan backend Django Anda
    const apiUrl = 'http://127.0.0.1:8000/api/warga/';

    // --- CEK LOGIN ---
    // Mengambil token yang disimpan saat Login (dari file login.html)
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    // --- DOM ELEMENTS ---
    const container = document.getElementById('warga-list-container');
    const addBtn = document.getElementById('add-warga-btn');
    const logoutBtn = document.getElementById('logout-btn');
    
    // Modal Instances
    const wargaModalEl = document.getElementById('wargaModal');
    const deleteModalEl = document.getElementById('deleteModal');
    const wargaModal = wargaModalEl ? new bootstrap.Modal(wargaModalEl) : null;
    const deleteModal = deleteModalEl ? new bootstrap.Modal(deleteModalEl) : null;

    // --- FUNGSI UTILITIES ---
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function showAlert(type, message) {
        container.innerHTML = `<div class="alert alert-${type}" role="alert">${escapeHtml(message)}</div>`;
    }

    // --- FUNGSI RENDER (TAMPILAN) ---
    function renderWargaCard(warga, index) {
        const card = document.createElement('div');
        card.className = 'card mb-3 shadow-sm border-0';
        card.innerHTML = `
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <h5 class="card-title fw-bold text-primary mb-1">
                            <i class="bi bi-person-fill"></i> ${escapeHtml(warga.nama_lengkap || warga.nama || '-')}
                        </h5>
                        <p class="card-text mb-1 text-muted"><small>NIK: ${escapeHtml(warga.nik || '-')}</small></p>
                        <p class="card-text"><small><i class="bi bi-geo-alt"></i> ${escapeHtml(warga.alamat || warga.alamat_lengkap || '-')}</small></p>
                    </div>
                    <div class="d-flex flex-column gap-2">
                        <button class="btn btn-sm btn-outline-warning btn-edit"><i class="bi bi-pencil-square"></i> Edit</button>
                        <button class="btn btn-sm btn-outline-danger btn-delete"><i class="bi bi-trash"></i> Hapus</button>
                    </div>
                </div>
            </div>
        `;
        card.dataset.index = index;
        card.dataset.id = warga.id || '';
        return card;
    }

    // --- FUNGSI LOAD DATA (GET) ---
    async function loadWarga() {
        container.innerHTML = '<div class="d-flex justify-content-center my-5"><div class="spinner-border text-primary" role="status"></div></div>';
        try {
            const resp = await fetch(apiUrl, { 
                headers: { 'Authorization': 'Token ' + token } 
            });
            
            if (!resp.ok) {
                if(resp.status === 401) {
                    alert('Sesi habis, silakan login kembali.');
                    window.location.href = 'login.html';
                    return;
                }
                throw new Error(`HTTP ${resp.status}`);
            }

            const data = await resp.json();
            // Support format array langsung atau { results: [] } (pagination DRF)
            const list = Array.isArray(data) ? data : (data.results || []);

            container.innerHTML = ''; 

            if (list.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-5 text-muted">
                        <i class="bi bi-folder2-open display-1"></i>
                        <p class="mt-3">Belum ada data warga.</p>
                    </div>`;
                return;
            }

            const row = document.createElement('div');
            row.className = 'row';

            list.forEach((w, idx) => {
                const col = document.createElement('div');
                col.className = 'col-12 col-md-6';
                col.appendChild(renderWargaCard(w, idx));
                row.appendChild(col);
            });

            container.appendChild(row);
            attachCardHandlers(list);

        } catch (err) {
            showAlert('danger', 'Gagal memuat data. Pastikan server backend berjalan.');
            console.error(err);
        }
    }

    // --- EVENT HANDLERS ---
    function attachCardHandlers(list) {
        // Klik Edit
        document.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const card = e.target.closest('.card');
                const idx = parseInt(card.dataset.index, 10);
                const data = list[idx];
                
                // Isi Form
                document.getElementById('warga-id').value = data.id || '';
                document.getElementById('warga-nama').value = data.nama_lengkap || data.nama || '';
                document.getElementById('warga-nik').value = data.nik || '';
                document.getElementById('warga-alamat').value = data.alamat || data.alamat_lengkap || '';
                
                if (wargaModal) wargaModal.show();
            });
        });

        // Klik Hapus
        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const card = e.target.closest('.card');
                const id = card.dataset.id;
                const confirmBtn = document.getElementById('confirm-delete-btn');
                confirmBtn.dataset.id = id;
                if (deleteModal) deleteModal.show();
            });
        });
    }

    // Tombol Simpan (Create / Update)
    document.getElementById('warga-save-btn').addEventListener('click', async () => {
        const id = document.getElementById('warga-id').value;
        const payload = {
            nama_lengkap: document.getElementById('warga-nama').value.trim(),
            nik: document.getElementById('warga-nik').value.trim(),
            alamat: document.getElementById('warga-alamat').value.trim()
        };

        if(!payload.nama_lengkap) { alert('Nama wajib diisi'); return; }

        try {
            const url = id ? `${apiUrl}${id}/` : apiUrl;
            const method = id ? 'PUT' : 'POST';
            
            const resp = await fetch(url, {
                method: method,
                headers: { 
                    'Content-Type': 'application/json', 
                    'Authorization': 'Token ' + token 
                },
                body: JSON.stringify(payload)
            });

            if (!resp.ok) {
                const errData = await resp.json().catch(()=>({}));
                alert('Gagal menyimpan: ' + JSON.stringify(errData));
                return;
            }

            if (wargaModal) wargaModal.hide();
            loadWarga(); // Refresh list

        } catch (err) {
            console.error(err);
            alert('Terjadi kesalahan koneksi.');
        }
    });

    // Tombol Konfirmasi Hapus
    document.getElementById('confirm-delete-btn').addEventListener('click', async (e) => {
        const id = e.target.dataset.id;
        try {
            const resp = await fetch(`${apiUrl}${id}/`, { 
                method: 'DELETE', 
                headers: { 'Authorization': 'Token ' + token } 
            });
            
            if (!resp.ok) { alert('Gagal menghapus'); return; }
            
            if (deleteModal) deleteModal.hide();
            loadWarga();
            
        } catch (err) {
            console.error(err);
            alert('Error saat menghapus data.');
        }
    });

    // Tombol Tambah (Reset Form)
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            document.getElementById('warga-id').value = '';
            document.getElementById('warga-form').reset();
            if (wargaModal) wargaModal.show();
        });
    }

    // LOGOUT HANDLER
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if(confirm('Apakah Anda yakin ingin keluar?')) {
                localStorage.removeItem('authToken');
                window.location.href = 'login.html';
            }
        });
    }

    // Load data saat pertama kali buka
    loadWarga();
});