/**
 * PROCOPE — Blocage d'inscription lorsqu'une formation est déjà passée.
 * Compare la date de fin (ou le dernier créneau) au jour courant à Lomé (UTC+0).
 * Affiche la modale « Formation déjà passée » et propose les sessions en cours / à venir.
 */
(function () {
    'use strict';

    var API_BASE = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';
    var MODAL_ID = 'formationPasseeModal';

    function todayLome() {
        try {
            return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lome' });
        } catch (e) {
            var now = new Date();
            var y = now.getUTCFullYear();
            var m = String(now.getUTCMonth() + 1).padStart(2, '0');
            var d = String(now.getUTCDate()).padStart(2, '0');
            return y + '-' + m + '-' + d;
        }
    }

    function dateOnly(value) {
        if (!value) { return ''; }
        return String(value).replace('T', ' ').slice(0, 10);
    }

    function lastRelevantDate(formation) {
        if (!formation) { return ''; }
        if (formation.ends_on) { return dateOnly(formation.ends_on); }
        var latest = '';
        (formation.slots || []).forEach(function (slot) {
            var candidate = dateOnly(slot.ends_at) || dateOnly(slot.starts_at);
            if (candidate && candidate > latest) { latest = candidate; }
        });
        return latest;
    }

    function isDatePast(ymd) {
        var day = dateOnly(ymd);
        return day !== '' && day < todayLome();
    }

    function isFormationPast(formation) {
        if (!formation) { return false; }
        if (formation.is_past === true || formation.is_past === 1 || formation.is_past === '1') {
            return true;
        }
        return isDatePast(lastRelevantDate(formation));
    }

    function esc(text) {
        var div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    function inscriptionHref(item) {
        var id = item && item.id != null ? String(item.id) : '';
        return id
            ? 'inscription-formation.html?formation=' + encodeURIComponent(id)
            : 'candidature.html#former';
    }

    function ensureModal() {
        var existing = document.getElementById(MODAL_ID);
        if (existing) { return existing; }

        var wrap = document.createElement('div');
        wrap.innerHTML =
            '<div class="modal fade" id="' + MODAL_ID + '" tabindex="-1" aria-labelledby="formationPasseeModalTitle" aria-hidden="true">' +
                '<div class="modal-dialog modal-dialog-centered">' +
                    '<div class="modal-content">' +
                        '<div class="modal-header border-0">' +
                            '<h5 class="modal-title" id="formationPasseeModalTitle">Formation déjà passée</h5>' +
                            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fermer"></button>' +
                        '</div>' +
                        '<div class="modal-body">' +
                            '<p class="mb-3">Cette formation est déjà passée. Les inscriptions sont clôturées.</p>' +
                            '<div id="fp-upcoming-list">' +
                                '<p class="text-muted mb-0">Chargement des formations en cours ou à venir…</p>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>';
        document.body.appendChild(wrap.firstChild);
        return document.getElementById(MODAL_ID);
    }

    function renderUpcoming(items) {
        var host = document.getElementById('fp-upcoming-list');
        if (!host) { return; }

        var upcoming = (items || []).filter(function (item) {
            return item && item.titre && !isFormationPast(item);
        });

        if (!upcoming.length) {
            host.innerHTML =
                '<p class="mb-3">Aucune formation en cours ou à venir pour le moment.</p>' +
                '<a href="contact.html" class="btn btn-primary">Contacter PROCOPE</a>';
            return;
        }

        host.innerHTML =
            '<p class="fw-bold mb-3">Formations en cours ou à venir</p>' +
            upcoming.map(function (item) {
                return '<div class="d-flex justify-content-between align-items-center bg-light rounded p-3 mb-2">' +
                    '<span class="me-3">' + esc(item.titre) + '</span>' +
                    '<a href="' + esc(inscriptionHref(item)) + '" class="btn btn-sm btn-primary">S\'inscrire</a>' +
                    '</div>';
            }).join('');
    }

    function loadUpcoming() {
        var host = document.getElementById('fp-upcoming-list');
        if (host) {
            host.innerHTML = '<p class="text-muted mb-0">Chargement des formations en cours ou à venir…</p>';
        }
        fetch(API_BASE + '/api/formations/active')
            .then(function (response) { return response.json(); })
            .then(function (data) {
                var items = [];
                if (data && Array.isArray(data.items) && data.items.length) {
                    items = data.items;
                } else if (data && data.open && data.formation) {
                    items = [data.formation];
                }
                renderUpcoming(items);
            })
            .catch(function () {
                renderUpcoming([]);
            });
    }

    function showModal() {
        var modalEl = ensureModal();
        loadUpcoming();
        var Modal = window.bootstrap && bootstrap.Modal;
        if (Modal) {
            var inst = null;
            try {
                if (typeof Modal.getOrCreateInstance === 'function') {
                    inst = Modal.getOrCreateInstance(modalEl);
                } else if (typeof Modal.getInstance === 'function') {
                    inst = Modal.getInstance(modalEl);
                }
                if (!inst) {
                    inst = new Modal(modalEl);
                }
                inst.show();
                return;
            } catch (e) {
                // repli d'affichage manuel ci-dessous
            }
        }
        modalEl.classList.add('show');
        modalEl.style.display = 'block';
        modalEl.removeAttribute('aria-hidden');
    }

    function markPastControl(el) {
        if (!el || el.getAttribute('data-formation-passee') === '1') { return; }
        el.setAttribute('data-formation-passee', '1');
        el.setAttribute('aria-disabled', 'true');
        el.classList.add('btn-formation-passee');
        if (el.tagName === 'A') {
            el.setAttribute('data-original-href', el.getAttribute('href') || '');
            el.setAttribute('href', '#');
        }
        var label = (el.textContent || '').trim();
        if (label && label.toLowerCase().indexOf('passée') === -1) {
            el.setAttribute('data-original-label', label);
            el.textContent = 'Formation déjà passée';
        }
    }

    function onPastClick(event) {
        var el = event.target.closest('[data-formation-passee="1"], [data-formation-end]');
        if (!el) { return; }
        var end = el.getAttribute('data-formation-end');
        var past = el.getAttribute('data-formation-passee') === '1' || isDatePast(end);
        if (!past) { return; }
        event.preventDefault();
        event.stopPropagation();
        markPastControl(el);
        showModal();
    }

    function scanStaticButtons() {
        document.querySelectorAll('[data-formation-end]').forEach(function (el) {
            if (isDatePast(el.getAttribute('data-formation-end'))) {
                markPastControl(el);
            }
        });
    }

    function init() {
        ensureModal();
        scanStaticButtons();
        document.addEventListener('click', onPastClick, true);
    }

    window.PROCOPE_FORMATION = {
        todayLome: todayLome,
        isDatePast: isDatePast,
        isFormationPast: isFormationPast,
        lastRelevantDate: lastRelevantDate,
        showPastModal: showModal,
        markPastControl: markPastControl,
        inscriptionHref: inscriptionHref
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
