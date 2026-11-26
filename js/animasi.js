// ====================================================================
// ANIMASI TEMA LIQUID GLASS
// - Reveal bertahap saat halaman/kartu muncul
// - Ripple pada tombol, spotlight kursor pada kartu
// - Progress bar scroll
// Aman dipakai bersama kode lama: tidak mengubah logika aplikasi apa pun.
// ====================================================================
(function () {
    'use strict';
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var CARD = '.bg-white.rounded-2xl, .bg-white.rounded-xl, .bg-gradient-to-r.rounded-2xl, .bg-gradient-to-br.rounded-2xl, header.rounded-2xl';
    var THROTTLE_MS = 90000;   // wadah yang sama tidak dianimasikan ulang terlalu sering (mis. polling)
    var io = null;

    function ensureIO() {
        if (io || !('IntersectionObserver' in window)) return;
        io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { e.target.classList.add('rv-in'); io.unobserve(e.target); }
            });
        }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    }

    function reveal(list, base) {
        if (reduce) return;
        ensureIO();
        var n = 0;
        list.forEach(function (el) {
            if (el._rv || el.closest('.bnav') || el.closest('[data-no-anim]')) return;
            el._rv = true;
            el.style.setProperty('--rv-d', Math.min((base || 0) + n * 55, 600) + 'ms');
            el.classList.add('rv');
            n++;
            if (io) io.observe(el);
            else el.classList.add('rv-in');
            // jaring pengaman: jangan sampai ada kartu tertinggal tak terlihat
            setTimeout(function () { el.classList.add('rv-in'); }, 1800 + n * 60);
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
        el.querySelectorAll && el.querySelectorAll('.rv').forEach(function (x) { x._rv = false; x.classList.remove('rv', 'rv-in'); });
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

    function mulai() {
        mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
        reveal(kartuDi(document.body), 120);
        setupProgress();
        setupPointer();
        setupRipple();
    }

    // ---- progress scroll ----
    function setupProgress() {
        var bar = document.createElement('div');
        bar.id = 'scroll-progress';
        document.body.appendChild(bar);
        var tick = false;
        function upd() {
            var h = document.documentElement.scrollHeight - window.innerHeight;
            bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(window.scrollY / h, 1) : 0) + ')';
            tick = false;
        }
        window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
        upd();
    }

    // ---- spotlight kursor di kartu (hanya perangkat dengan mouse) ----
    function setupPointer() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduce) return;
        var raf = 0, ev = null;
        document.addEventListener('pointermove', function (e) {
            ev = e;
            if (raf) return;
            raf = requestAnimationFrame(function () {
                raf = 0;
                var card = ev.target.closest && ev.target.closest('.bg-white.rounded-2xl');
                if (!card) return;
                if (!card.classList.contains('spot')) card.classList.add('spot');
                var r = card.getBoundingClientRect();
                card.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
                card.style.setProperty('--my', (ev.clientY - r.top) + 'px');
            });
        }, { passive: true });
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
