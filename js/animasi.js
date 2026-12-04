// ====================================================================
// ANIMASI TEMA LIQUID GLASS
// - Reveal bertahap saat halaman/kartu muncul
// - Ripple pada tombol
// - Bantuan absensi sekretaris (Semua Hadir + penghitung)
// Aman dipakai bersama kode lama: tidak mengubah logika aplikasi apa pun.
// ====================================================================
(function () {
    'use strict';
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var CARD = '.bg-white.rounded-2xl, .bg-white.rounded-xl, .bg-gradient-to-r.rounded-2xl, .bg-gradient-to-br.rounded-2xl, header.rounded-2xl';
    var THROTTLE_MS = 90000;   // wadah yang sama tidak dianimasikan ulang terlalu sering (mis. polling)

    // Animasi memakai CSS animation (class .rv-go) yang selalu berakhir normal,
    // jadi kartu tidak mungkin "nyangkut" transparan.
    function reveal(list, base) {
        if (reduce) return;
        var now = Date.now(), n = 0;
        list.forEach(function (el) {
            if (el.closest('.bnav') || el.closest('[data-no-anim]')) return;
            if (el._rvT && now - el._rvT < 1500) return;
            el._rvT = now;
            el.style.setProperty('--rv-d', Math.min((base || 0) + n * 55, 500) + 'ms');
            el.classList.remove('rv-go');
            void el.offsetWidth;
            el.classList.add('rv-go');
            n++;
            setTimeout(function () { el.classList.remove('rv-go'); }, 1500);
        });
    }

    function kartuDi(root) {
        var out = [];
        if (root.matches && root.matches(CARD)) out.push(root);
        if (root.querySelectorAll) out.push.apply(out, root.querySelectorAll(CARD));
        return out.slice(0, 24);
    }

    // Halaman / panel yang baru ditampilkan (class "hidden" dilepas)
    function onShown(el) {
        if (el.id === 'pin-modal' || el.id === 'hapus-akun-modal') return;
        reveal(kartuDi(el), 40);
    }

    var mo = new MutationObserver(function (muts) {
        if (document.body.classList.contains('game-berjalan')) return;   // saat game berjalan: jangan ganggu
        var now = Date.now();
        muts.forEach(function (m) {
            if (m.type === 'attributes') {
                var t = m.target;
                if (m.oldValue && /(^|\s)hidden(\s|$)/.test(m.oldValue) && !t.classList.contains('hidden')) onShown(t);
                return;
            }
            var tgt = m.target;
            if (tgt._rvAt && now - tgt._rvAt < THROTTLE_MS) return;
            var found = [];
            m.addedNodes.forEach(function (nd) { if (nd.nodeType === 1) found.push.apply(found, kartuDi(nd)); });
            if (found.length) { tgt._rvAt = now; reveal(found, 0); }
        });
    });


    // ================================================================
    // BANTUAN ABSENSI SEKRETARIS: tombol "Semua Hadir" + penghitung terisi
    // (hanya mengisi siswa yang BELUM punya catatan di tanggal terpilih;
    //  yang sudah diisi tidak ditimpa)
    // ================================================================
    function setupAbsenCepat() {
        var tb = document.getElementById('sekr-absen-table-body');
        if (!tb || document.getElementById('absen-bar')) return;
        var kotak = tb.closest('table') && tb.closest('table').parentElement;
        if (!kotak) return;
        var bar = document.createElement('div');
        bar.id = 'absen-bar';
        bar.className = 'absen-bar';
        bar.innerHTML = '<div><div class="absen-info" id="absen-info">Terisi 0 / 0</div>' +
            '<div class="absen-legend"><span>H Hadir</span><span>I Izin</span><span>S Sakit</span><span>D Dispen</span><span>A Alpha</span></div></div>' +
            '<button type="button" class="absen-btn" id="absen-semua-hadir">✓ Semua Hadir (yang belum diisi)</button>';
        kotak.parentElement.insertBefore(bar, kotak);

        function hitung() {
            var rows = tb.querySelectorAll('tr'), total = 0, isi = 0;
            rows.forEach(function (tr) {
                if (!tr.querySelector('button')) return;
                total++;
                if (tr.querySelector('button:not(.bg-slate-100)')) isi++;
            });
            var info = document.getElementById('absen-info');
            if (info) info.textContent = 'Terisi ' + isi + ' / ' + total + (total && isi === total ? '  ✓ lengkap' : '');
        }
        new MutationObserver(hitung).observe(tb, { childList: true });
        hitung();

        document.getElementById('absen-semua-hadir').addEventListener('click', async function () {
            var btn = this;
            try {
                if (typeof supabaseClient === 'undefined' || !supabaseClient) return;
                var tgl = getSekrTanggalTerpilih();
                var res = await supabaseClient.from('absensi').select('siswa_id').eq('tanggal', tgl);
                if (res.error) throw res.error;
                var sudah = new Set((res.data || []).map(function (x) { return x.siswa_id; }));
                var baru = getSiswaOnly().filter(function (s) { return !sudah.has(s.id); });
                if (!baru.length) { alert('Semua siswa sudah terisi untuk tanggal ini.'); return; }
                if (!confirm('Tandai ' + baru.length + ' siswa yang belum diisi sebagai HADIR pada ' + tgl + '?')) return;
                btn.disabled = true;
                var rows = baru.map(function (s) { return { siswa_id: s.id, tanggal: tgl, status: 'Hadir', keterangan: '' }; });
                var up = await supabaseClient.from('absensi').upsert(rows, { onConflict: 'siswa_id,tanggal' });
                if (up.error) throw up.error;
                await loadSekretarisPanel();
                if (tgl === wibTanggalIso()) { await loadBaseDashboardStats(); renderSiswaAttendanceCalendar(); }
            } catch (err) {
                console.error('Gagal isi semua hadir:', err);
                alert('Gagal menyimpan: ' + (err && err.message ? err.message : err));
            } finally { btn.disabled = false; }
        });
    }


    // ================================================================
    // JAM HEADER (WIB, berdetak tiap detik) + tanggal selalu mutakhir
    // ================================================================
    function setupJam() {
        var jam = document.getElementById('header-jam');
        if (!jam) return;
        var fJam = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
        var fTgl = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        var tglTerakhir = '';
        function tik() {
            var now = new Date();
            jam.textContent = fJam.format(now);
            var t = fTgl.format(now);
            if (t !== tglTerakhir) {
                tglTerakhir = t;
                var el = document.getElementById('current-date-display');
                if (el) el.textContent = t;
            }
        }
        tik();
        setInterval(function () { if (!document.hidden) tik(); }, 1000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) tik(); });
    }

    function mulai() {
        mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
        reveal(kartuDi(document.body), 120);
        setupRipple();
        setupAbsenCepat();
        setupJam();
    }

    // ---- ripple pada tombol ----
    function setupRipple() {
        if (reduce) return;
        document.addEventListener('pointerdown', function (e) {
            var b = e.target.closest && e.target.closest('button');
            if (!b || b.disabled || b.classList.contains('bnav-item')) return;
            var r = b.getBoundingClientRect();
            if (r.width > 420) return;
            if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
            b.classList.add('ripple-host');
            var d = Math.max(r.width, r.height) * 2;
            var s = document.createElement('span');
            s.className = 'ripple';
            s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
            b.appendChild(s);
            setTimeout(function () { s.remove(); }, 650);
        }, { passive: true });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
    else mulai();
})();
