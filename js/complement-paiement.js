(function () {
    'use strict';

    var apiBase = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';
    var params = new URLSearchParams(window.location.search);
    var token = (params.get('token') || '').trim();

    var loading = document.getElementById('cp-loading');
    var errorBox = document.getElementById('cp-error');
    var errorMsg = document.getElementById('cp-error-message');
    var card = document.getElementById('cp-card');
    var form = document.getElementById('cp-form');
    var alertBox = document.getElementById('cp-alert');
    var pendingBox = document.getElementById('cp-pending');
    var paidFull = document.getElementById('cp-paid-full');
    var receiptLink = document.getElementById('cp-receipt');

    function money(n, devise) {
        var label = (devise || 'XOF') === 'XOF' ? 'F CFA' : devise;
        return Number(n || 0).toLocaleString('fr-FR') + ' ' + label;
    }

    function showError(message) {
        loading.classList.add('d-none');
        card.classList.add('d-none');
        errorBox.classList.remove('d-none');
        errorMsg.textContent = message;
    }

    function showAlert(type, message) {
        alertBox.className = 'alert alert-' + type;
        alertBox.textContent = message;
    }

    if (!/^[a-f0-9]{64}$/.test(token)) {
        showError('Ce lien de complément est incomplet ou invalide. Utilisez le lien reçu par e-mail.');
        return;
    }

    fetch(apiBase + '/api/inscriptions/complement/' + encodeURIComponent(token))
        .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
        .then(function (result) {
            loading.classList.add('d-none');
            if (!result.ok) {
                showError(result.data.error || 'Lien de complément invalide ou expiré.');
                return;
            }
            var data = result.data;
            card.classList.remove('d-none');
            document.getElementById('cp-name').textContent = data.full_name || '';
            document.getElementById('cp-formation').textContent = data.formation || '';
            document.getElementById('cp-paid').textContent = money(data.amount_received, data.devise);
            document.getElementById('cp-reste').textContent = money(data.reste, data.devise);
            document.getElementById('cp-prix').textContent = money(data.prix, data.devise);
            document.getElementById('cp-amount').value = data.reste > 0 ? String(Math.round(data.reste)) : '';

            if (data.receipt) {
                paidFull.classList.remove('d-none');
                receiptLink.href = apiBase + '/api/inscriptions/complement/' + encodeURIComponent(token) + '/receipt';
                return;
            }
            if (data.pending) {
                pendingBox.classList.remove('d-none');
                return;
            }
            form.classList.remove('d-none');
        })
        .catch(function () {
            showError('Impossible de joindre le serveur. Réessayez plus tard ou contactez-nous.');
        });

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        var submit = document.getElementById('cp-submit');
        submit.disabled = true;
        var body = new FormData(form);
        fetch(apiBase + '/api/inscriptions/complement/' + encodeURIComponent(token), {
            method: 'POST',
            body: body
        })
            .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
            .then(function (result) {
                if (!result.ok) {
                    showAlert('danger', result.data.error || 'Envoi impossible.');
                    submit.disabled = false;
                    return;
                }
                form.classList.add('d-none');
                showAlert('success', result.data.message || 'Preuve reçue.');
            })
            .catch(function () {
                showAlert('danger', 'Impossible d\'envoyer la preuve. Réessayez.');
                submit.disabled = false;
            });
    });
})();
