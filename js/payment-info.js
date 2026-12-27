/**
 * Affiche les moyens de paiement configurés dans l'admin
 * (formulaire d'inscription).
 */
(function () {
    'use strict';

    var host = document.getElementById('if-payment-info');
    if (!host) { return; }
    var API_BASE = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';

    function esc(text) {
        var div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    function render(payment) {
        if (!payment) { return; }
        var html = '';
        if (payment.instructions) {
            html += '<p class="mb-3">' + esc(payment.instructions) + '</p>';
        }
        var accounts = payment.accounts || [];
        if (accounts.length) {
            html += '<ul class="list-unstyled mb-3">';
            accounts.forEach(function (account) {
                html += '<li class="pc-pay-account mb-2"><strong>' + esc(account.label) + '</strong> — '
                    + '<span class="pc-pay-number">' + esc(account.account_number) + '</span>'
                    + (account.holder_name ? '<span class="d-block small text-muted">Titulaire : ' + esc(account.holder_name) + '</span>' : '')
                    + '</li>';
            });
            html += '</ul>';
        }
        host.innerHTML = html;
        host.classList.remove('d-none');
    }

    fetch(API_BASE + '/api/payment-settings')
        .then(function (response) { return response.json(); })
        .then(render)
        .catch(function () { /* le rappel statique reste visible */ });
})();
