/**
 * PROCOPE — Configuration centralisée de l'URL de l'API back-office.
 *
 * Ce fichier est LE SEUL ENDROIT à modifier lors du déploiement de l'API.
 * Il doit être inclus AVANT tout script qui appelle l'API
 * (js/procope.js, js/inscription-formation.js, js/offres-emploi.js,
 *  js/projets-incubes.js, js/hero-formation.js, js/candidature-formation.js,
 *  js/temoignages.js, js/galeries.js, js/formation-popup.js,
 *  js/suivi-paiement.js).
 *
 * Les scripts consommateurs lisent window.PROCOPE_API_BASE (avec un
 * fallback local si ce fichier venait à manquer).
 */
(function () {
    'use strict';

    // URL de production de l'API PHP.
    var PROD_API_BASE = 'https://procope.grosbit.com';
    var LOCAL_API_BASE = 'http://127.0.0.1:8088';

    var host = location.hostname || '';
    var isLocal = host === 'localhost' || host === '127.0.0.1';
    // Fronts de production reconnus : même constante PROD_API_BASE.
    var isProdFront = host === 'procopeafrique.org'
        || host === 'www.procopeafrique.org'
        || /\.vercel\.app$/.test(host);

    if (isLocal) {
        window.PROCOPE_API_BASE = LOCAL_API_BASE;
    } else if (isProdFront) {
        window.PROCOPE_API_BASE = PROD_API_BASE;
    } else {
        // Autres hôtes déployés (préviews, etc.) : même API unique.
        window.PROCOPE_API_BASE = PROD_API_BASE;
    }
})();
