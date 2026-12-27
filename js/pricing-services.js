/**
 * PROCOPE — Tarifications de la page Nos services.
 * Masque la section s'il n'y a aucune offre active.
 */
(function () {
    'use strict';

    var section = document.getElementById('pricing-section');
    var grid = document.getElementById('pricing-grid');
    if (!section || !grid) { return; }

    var API_BASE = window.PROCOPE_API_BASE || 'http://127.0.0.1:8088';

    function esc(text) {
        var div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    function render(plans) {
        if (!plans.length) {
            section.classList.add('d-none');
            return;
        }
        grid.innerHTML = plans.map(function (plan) {
            var featured = plan.is_featured ? ' pc-price-card-featured' : '';
            var badge = plan.badge ? '<span class="pc-price-badge">' + esc(plan.badge) + '</span>' : '';
            var features = (plan.features || []).map(function (item) {
                return '<li><i class="fa fa-check" aria-hidden="true"></i><span>' + esc(item) + '</span></li>';
            }).join('');
            var href = plan.cta_url || 'contact.html';
            return '<div class="col-lg-4 col-md-6">'
                + '<article class="pc-price-card' + featured + '">'
                + badge
                + '<h3>' + esc(plan.title) + '</h3>'
                + (plan.subtitle ? '<p class="pc-price-sub">' + esc(plan.subtitle) + '</p>' : '')
                + '<p class="pc-price-amount"><span>' + esc(plan.price) + '</span> <small>' + esc(plan.currency || '') + '</small></p>'
                + (plan.billing_period ? '<p class="pc-price-period">' + esc(plan.billing_period) + '</p>' : '')
                + '<ul class="pc-price-features">' + features + '</ul>'
                + '<a class="btn pc-price-cta" href="' + esc(href) + '">' + esc(plan.cta_label || 'Demander un devis') + '</a>'
                + '</article></div>';
        }).join('');
        section.classList.remove('d-none');
    }

    fetch(API_BASE + '/api/pricing')
        .then(function (response) { return response.json(); })
        .then(function (data) { render(data.plans || []); })
        .catch(function () { section.classList.add('d-none'); });
})();
