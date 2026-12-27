/**
 * PROCOPE — Pop-up promotionnel de la formation active.
 * Affiché uniquement si GET /api/formations/active renvoie une session ouverte.
 * Timing : 4 s, puis 12 s après la 1re fermeture, puis 20 s après la 2e.
 * Arrêt pour la session après 3 fermetures ou un clic sur « S'inscrire maintenant ».
 * Jamais sur inscription-formation.html ni suivi-paiement.html.
 */
(function () {
    'use strict';

    var API_BASE = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';
    var STORAGE_KEY = 'procope-formation-popup';
    var DELAYS = [4000, 12000, 20000];
    var timer = null;

    function pageName() {
        var path = (window.location.pathname || '').split('/').pop() || 'index.html';
        return path.toLowerCase();
    }

    function isBlockedPage() {
        var page = pageName();
        return page === 'inscription-formation.html' || page === 'suivi-paiement.html';
    }

    function readState() {
        try {
            var raw = sessionStorage.getItem(STORAGE_KEY);
            if (!raw) { return { closed: 0, done: false }; }
            var parsed = JSON.parse(raw);
            return {
                closed: Math.max(0, parseInt(parsed.closed, 10) || 0),
                done: !!parsed.done
            };
        } catch (e) {
            return { closed: 0, done: false };
        }
    }

    function writeState(state) {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) { /* navigation privée : le pop-up reste utilisable */ }
    }

    function formatPrice(amount, devise) {
        return Number(amount || 0).toLocaleString('fr-FR') + ' ' + ((devise === 'XOF' || !devise) ? 'F CFA' : devise);
    }

    function formatDate(value) {
        if (!value) { return ''; }
        var d = new Date(String(value).replace(' ', 'T'));
        if (isNaN(d)) { return ''; }
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
    }

    function slotSummary(formation) {
        var slots = formation && formation.slots ? formation.slots : [];
        if (!slots.length) { return ''; }
        return slots.map(function (slot) {
            var label = String(slot.label || '').trim();
            if (label) { return label; }
            var start = formatDate(slot.starts_at);
            var end = formatDate(slot.ends_at);
            return start && end && start !== end ? start + ' – ' + end : (start || end);
        }).filter(Boolean).join(' · ');
    }

    function pickFormation(data) {
        if (!data || !data.open) { return null; }
        if (data.formation && data.formation.titre) { return data.formation; }
        if (Array.isArray(data.items) && data.items[0] && data.items[0].titre) { return data.items[0]; }
        return null;
    }

    function ensureModal() {
        var existing = document.getElementById('procope-formation-popup');
        if (existing) { return existing; }

        var overlay = document.createElement('div');
        overlay.id = 'procope-formation-popup';
        overlay.className = 'pc-fp-overlay';
        overlay.setAttribute('hidden', '');
        overlay.innerHTML =
            '<div class="pc-fp-dialog" role="dialog" aria-modal="true" aria-labelledby="pc-fp-title">'
            + '<button type="button" class="pc-fp-close" data-fp-close aria-label="Fermer">Fermer</button>'
            + '<div class="pc-fp-media" data-fp-media hidden></div>'
            + '<div class="pc-fp-body">'
            + '<p class="pc-fp-kicker">Formation ouverte</p>'
            + '<h2 class="pc-fp-title" id="pc-fp-title" data-fp-title></h2>'
            + '<ul class="pc-fp-meta">'
            + '<li data-fp-dates hidden></li>'
            + '<li data-fp-lieu hidden></li>'
            + '<li data-fp-prix hidden></li>'
            + '</ul>'
            + '<div class="pc-fp-actions">'
            + '<a class="pc-fp-cta" data-fp-cta href="inscription-formation.html">S\'inscrire maintenant</a>'
            + '<button type="button" class="pc-fp-later" data-fp-close>Fermer</button>'
            + '</div></div></div>';
        document.body.appendChild(overlay);
        return overlay;
    }

    function fillModal(overlay, formation) {
        overlay.querySelector('[data-fp-title]').textContent = formation.titre || 'Formation PROCOPE';
        var media = overlay.querySelector('[data-fp-media]');
        media.innerHTML = '';
        if (formation.affiche_url) {
            var img = document.createElement('img');
            img.src = formation.affiche_url;
            img.alt = 'Affiche — ' + (formation.titre || 'Formation PROCOPE');
            img.loading = 'lazy';
            img.decoding = 'async';
            media.appendChild(img);
            media.hidden = false;
        } else {
            media.hidden = true;
        }

        var dates = slotSummary(formation);
        var datesEl = overlay.querySelector('[data-fp-dates]');
        datesEl.hidden = !dates;
        datesEl.textContent = dates ? 'Dates : ' + dates : '';

        var lieuEl = overlay.querySelector('[data-fp-lieu]');
        var lieu = String(formation.lieu || '').trim();
        lieuEl.hidden = !lieu;
        lieuEl.textContent = lieu ? 'Lieu : ' + lieu : '';

        var prixEl = overlay.querySelector('[data-fp-prix]');
        prixEl.hidden = formation.prix == null;
        prixEl.textContent = formation.prix != null ? 'Prix : ' + formatPrice(formation.prix, formation.devise) : '';
    }

    function hideModal(overlay) {
        overlay.setAttribute('hidden', '');
        overlay.classList.remove('is-open');
        document.body.classList.remove('pc-fp-lock');
    }

    function showModal(overlay) {
        overlay.removeAttribute('hidden');
        overlay.classList.add('is-open');
        document.body.classList.add('pc-fp-lock');
        var closeBtn = overlay.querySelector('.pc-fp-close');
        if (closeBtn) { closeBtn.focus(); }
    }

    function schedule(overlay, formation, arrivedAt) {
        var state = readState();
        if (state.done || state.closed >= 3) { return; }
        var delay = DELAYS[state.closed] || DELAYS[DELAYS.length - 1];
        if (state.closed === 0 && arrivedAt) {
            delay = Math.max(0, delay - (Date.now() - arrivedAt));
        }
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
            fillModal(overlay, formation);
            showModal(overlay);
        }, delay);
    }

    function bind(overlay, formation) {
        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) {
                overlay.querySelector('[data-fp-close]').click();
            }
        });
        overlay.querySelectorAll('[data-fp-close]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                hideModal(overlay);
                var state = readState();
                state.closed += 1;
                if (state.closed >= 3) { state.done = true; }
                writeState(state);
                schedule(overlay, formation);
            });
        });
        overlay.querySelector('[data-fp-cta]').addEventListener('click', function () {
            writeState({ closed: readState().closed, done: true });
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && overlay.classList.contains('is-open')) {
                overlay.querySelector('.pc-fp-later').click();
            }
        });
    }

    function init() {
        if (isBlockedPage()) { return; }
        var state = readState();
        if (state.done || state.closed >= 3) { return; }
        var arrivedAt = Date.now();

        fetch(API_BASE + '/api/formations/active')
            .then(function (response) {
                if (!response.ok) { throw new Error('http ' + response.status); }
                return response.json();
            })
            .then(function (data) {
                var formation = pickFormation(data);
                if (!formation) { return; }
                var overlay = ensureModal();
                bind(overlay, formation);
                schedule(overlay, formation, arrivedAt);
            })
            .catch(function () { /* API injoignable : pas de pop-up */ });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
