/**
 * PROCOPE — Page publique de suivi d'inscription et dépôt de complément.
 */
(function () {
    'use strict';

    var API_BASE = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';
    var form = document.getElementById('sp-search-form');
    if (!form) { return; }

    var queryInput = document.getElementById('sp-query');
    var errorBox = document.getElementById('sp-search-error');
    var matchesBox = document.getElementById('sp-matches');
    var dossierBox = document.getElementById('sp-dossier');
    var paymentCache = null;

    function esc(text) {
        var div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    function formatPrice(amount, devise) {
        return Number(amount || 0).toLocaleString('fr-FR') + ' ' + (devise || 'F CFA');
    }

    function formatDate(value) {
        if (!value) { return '—'; }
        var d = new Date(String(value).replace(' ', 'T'));
        if (isNaN(d)) { return String(value); }
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
    }

    function showError(message) {
        errorBox.textContent = message;
        errorBox.classList.remove('d-none');
    }

    function hideError() {
        errorBox.classList.add('d-none');
        errorBox.textContent = '';
    }

    function statusLabel(status) {
        if (status === 'valide') { return 'Validé'; }
        if (status === 'refuse') { return 'Refusé'; }
        return 'En attente';
    }

    function renderAccounts(payment) {
        if (!payment) { return ''; }
        var accounts = payment.accounts || [];
        var html = '<div class="pc-track-card p-4 mb-4">';
        html += '<h2 class="h5 mb-3 pc-navy">Où envoyer le paiement</h2>';
        if (payment.instructions) {
            html += '<p class="mb-3">' + esc(payment.instructions) + '</p>';
        }
        if (accounts.length) {
            html += '<ul class="list-unstyled mb-0">';
            accounts.forEach(function (account) {
                html += '<li class="pc-pay-account mb-2"><strong>' + esc(account.label) + '</strong><br>'
                    + '<span class="pc-pay-number">' + esc(account.account_number) + '</span>'
                    + (account.holder_name ? '<br><span class="text-muted small">Titulaire : ' + esc(account.holder_name) + '</span>' : '')
                    + '</li>';
            });
            html += '</ul>';
        } else {
            html += '<p class="mb-0 text-muted">Les coordonnées de paiement seront affichées ici dès qu\'elles seront configurées.</p>';
        }
        html += '</div>';
        return html;
    }

    function renderMatches(matches) {
        matchesBox.classList.remove('d-none');
        dossierBox.classList.add('d-none');
        var html = '<div class="pc-track-card p-4"><h2 class="h5 mb-3 pc-navy">Plusieurs dossiers correspondent</h2><p class="text-muted">Sélectionnez la formation concernée.</p><div class="d-grid gap-2">';
        matches.forEach(function (item) {
            html += '<button type="button" class="btn btn-outline-primary text-start sp-pick" data-ref="' + esc(item.reference) + '">'
                + '<strong>' + esc(item.full_name) + '</strong><br><span class="small">' + esc(item.formation) + '</span></button>';
        });
        html += '</div></div>';
        matchesBox.innerHTML = html;
        matchesBox.querySelectorAll('.sp-pick').forEach(function (btn) {
            btn.addEventListener('click', function () {
                loadByRef(btn.getAttribute('data-ref'));
            });
        });
    }

    function renderDossier(dossier, payment) {
        matchesBox.classList.add('d-none');
        dossierBox.classList.remove('d-none');
        var searchCard = document.getElementById('sp-search-card');
        if (searchCard) { searchCard.classList.add('d-none'); }
        paymentCache = payment || paymentCache;
        var html = '<div class="pc-track-card p-4 p-md-5 mb-4">';
        html += '<p class="mb-3"><button type="button" class="btn btn-outline-primary btn-sm" id="sp-new-search">Rechercher un autre dossier</button></p>';
        html += '<p class="text-muted small mb-1">Référence</p><p class="fw-bold mb-3">' + esc(dossier.reference) + '</p>';
        html += '<h2 class="h4 pc-navy mb-1">' + esc(dossier.full_name) + '</h2>';
        html += '<p class="mb-4">' + esc(dossier.formation) + '</p>';
        html += '<div class="row g-3 mb-4">';
        html += '<div class="col-sm-4"><div class="pc-track-stat"><span>Statut</span><strong>' + esc(dossier.statut_label || dossier.statut) + '</strong></div></div>';
        html += '<div class="col-sm-4"><div class="pc-track-stat"><span>Montant de la formation</span><strong>' + esc(formatPrice(dossier.prix, dossier.devise)) + '</strong></div></div>';
        html += '<div class="col-sm-4"><div class="pc-track-stat"><span>Déjà validé</span><strong>' + esc(formatPrice(dossier.amount_paid, dossier.devise)) + '</strong></div></div>';
        html += '</div>';
        html += '<div class="pc-track-reste mb-4"><span>Reste à payer</span><strong>' + esc(formatPrice(dossier.reste, dossier.devise)) + '</strong></div>';
        if (Number(dossier.amount_paid) > 0 || dossier.receipt_available) {
            html += '<p class="mb-4"><button type="button" class="btn btn-primary" id="sp-receipt">Télécharger mon reçu (PDF)</button></p>';
        }
        html += '<h3 class="h6 pc-navy mb-3">Historique des paiements</h3>';
        if ((dossier.history || []).length) {
            html += '<ul class="list-unstyled mb-0">';
            dossier.history.forEach(function (item) {
                html += '<li class="pc-track-history mb-2"><div class="d-flex justify-content-between gap-2"><strong>' + esc(item.label) + '</strong><span>' + esc(statusLabel(item.status)) + '</span></div>'
                    + '<div class="small text-muted">' + esc(formatDate(item.created_at))
                    + (item.amount_declared != null ? ' · déclaré ' + formatPrice(item.amount_declared, dossier.devise) : '')
                    + (item.amount_validated != null ? ' · validé ' + formatPrice(item.amount_validated, dossier.devise) : '')
                    + '</div></li>';
            });
            html += '</ul>';
        } else {
            html += '<p class="text-muted mb-0">Aucun paiement enregistré pour le moment.</p>';
        }
        html += '</div>';

        if (dossier.can_submit_proof) {
            html += renderAccounts(paymentCache);
            html += '<div class="pc-track-card p-4 p-md-5">';
            html += '<h2 class="h5 mb-2 pc-navy">Déposer une preuve complémentaire</h2>';
            html += '<p class="small text-muted mb-3">Effectuez d\'abord le dépôt, puis joignez le reçu ou la capture (JPEG, PNG ou PDF, 5 Mo max).</p>';
            html += '<div id="sp-proof-error" class="alert alert-danger d-none" role="alert"></div>';
            html += '<div id="sp-proof-ok" class="alert alert-success d-none" role="status"></div>';
            html += '<form id="sp-proof-form">';
            html += '<input type="hidden" name="reference" value="' + esc(dossier.reference) + '">';
            html += '<input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;" aria-hidden="true">';
            html += '<div class="mb-3"><label class="form-label" for="sp-amount">Montant déclaré (F CFA) *</label><input class="form-control" id="sp-amount" name="amount_declared" type="number" min="1" step="1" required></div>';
            html += '<div class="mb-3"><label class="form-label" for="sp-proof">Preuve de dépôt *</label><input class="form-control" id="sp-proof" name="payment_proof" type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" required></div>';
            html += '<div class="mb-3"><label class="form-label" for="sp-note">Note (facultatif)</label><textarea class="form-control" id="sp-note" name="note" rows="3" maxlength="500"></textarea></div>';
            html += '<button class="btn btn-primary w-100 py-3" type="submit">Envoyer la preuve</button>';
            html += '</form></div>';
        }

        dossierBox.innerHTML = html;
        var proofForm = document.getElementById('sp-proof-form');
        if (proofForm) {
            proofForm.addEventListener('submit', submitProof);
        }
        var receiptBtn = document.getElementById('sp-receipt');
        if (receiptBtn) {
            receiptBtn.addEventListener('click', function () {
                receiptBtn.disabled = true;
                fetch(API_BASE + '/api/inscriptions/track/receipt?ref=' + encodeURIComponent(dossier.reference))
                    .then(function (response) {
                        if (!response.ok) {
                            return response.json().then(function (json) {
                                throw new Error(json.error || 'Reçu indisponible.');
                            });
                        }
                        return response.blob();
                    })
                    .then(function (blob) {
                        var url = URL.createObjectURL(blob);
                        var link = document.createElement('a');
                        link.href = url;
                        link.download = 'Recu-PROCOPE-' + dossier.reference + '.pdf';
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                        URL.revokeObjectURL(url);
                    })
                    .catch(function (err) {
                        window.alert(err.message || 'Téléchargement du reçu impossible.');
                    })
                    .then(function () { receiptBtn.disabled = false; });
            });
        }
        var again = document.getElementById('sp-new-search');
        if (again) {
            again.addEventListener('click', function () {
                var searchCard = document.getElementById('sp-search-card');
                if (searchCard) { searchCard.classList.remove('d-none'); }
                dossierBox.classList.add('d-none');
                queryInput.focus();
            });
        }
        if (window.history && dossier.reference) {
            var url = new URL(window.location.href);
            url.searchParams.set('ref', dossier.reference);
            window.history.replaceState({}, '', url.toString());
        }
    }

    function submitProof(event) {
        event.preventDefault();
        var proofForm = event.target;
        var err = document.getElementById('sp-proof-error');
        var ok = document.getElementById('sp-proof-ok');
        err.classList.add('d-none');
        ok.classList.add('d-none');
        var file = proofForm.payment_proof.files[0];
        if (!file) {
            err.textContent = 'La preuve de dépôt est obligatoire.';
            err.classList.remove('d-none');
            return;
        }
        var data = new FormData(proofForm);
        fetch(API_BASE + '/api/inscriptions/track/payment-proof', { method: 'POST', body: data })
            .then(function (response) { return response.json().then(function (json) { return { ok: response.ok, json: json }; }); })
            .then(function (result) {
                if (!result.ok) {
                    err.textContent = result.json.error || 'Envoi impossible.';
                    err.classList.remove('d-none');
                    return;
                }
                ok.textContent = result.json.message;
                ok.classList.remove('d-none');
                if (result.json.dossier) {
                    renderDossier(result.json.dossier, paymentCache);
                    var again = document.getElementById('sp-proof-ok');
                    if (again) {
                        again.textContent = result.json.message;
                        again.classList.remove('d-none');
                    }
                }
            })
            .catch(function () {
                err.textContent = 'Connexion impossible. Réessayez.';
                err.classList.remove('d-none');
            });
    }

    function loadByRef(ref) {
        hideError();
        fetch(API_BASE + '/api/inscriptions/track?ref=' + encodeURIComponent(ref))
            .then(function (response) { return response.json().then(function (json) { return { ok: response.ok, json: json }; }); })
            .then(function (result) {
                if (!result.ok) {
                    showError(result.json.error || 'Dossier introuvable.');
                    return;
                }
                queryInput.value = ref;
                renderDossier(result.json.dossier, result.json.payment);
            })
            .catch(function () { showError('Connexion impossible au serveur.'); });
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        hideError();
        var q = (queryInput.value || '').trim();
        if (q.length < 3) {
            showError('Indiquez une référence, un téléphone, un nom ou un e-mail.');
            return;
        }
        fetch(API_BASE + '/api/inscriptions/lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: q })
        })
            .then(function (response) { return response.json().then(function (json) { return { ok: response.ok, json: json }; }); })
            .then(function (result) {
                if (!result.ok) {
                    showError(result.json.error || 'Aucun dossier trouvé.');
                    matchesBox.classList.add('d-none');
                    dossierBox.classList.add('d-none');
                    return;
                }
                paymentCache = result.json.payment || paymentCache;
                if (result.json.dossier) {
                    renderDossier(result.json.dossier, result.json.payment);
                    return;
                }
                renderMatches(result.json.matches || []);
            })
            .catch(function () { showError('Connexion impossible au serveur.'); });
    });

    var params = new URLSearchParams(window.location.search);
    var ref = params.get('ref');
    if (ref) {
        queryInput.value = ref;
        loadByRef(ref);
    }
})();
