/** Jeu d'exemple cohérent pour le mode aperçu local. */

const now = new Date();
const iso = (offsetDays = 0, hour = 9) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

export function createSeed() {
  return {
    users: [
      { id: 1, email: 'admin@procope.test', name: 'Afi Mensah', role: 'super_admin', is_active: 1, last_login_at: iso(-1, 8), created_at: iso(-120) },
      { id: 2, email: 'gestion@procope.test', name: 'Koffi Agbeko', role: 'admin', is_active: 1, last_login_at: iso(-2, 10), created_at: iso(-90) },
      { id: 3, email: 'operateur@procope.test', name: 'Ama Koffi', role: 'operator', is_active: 1, last_login_at: iso(-3, 14), created_at: iso(-60) },
    ],
    formations: [
      {
        id: 1, titre: 'Formation entrepreneuriat PROCOPE — janvier 2027', intro: 'Session intensive pour porteurs de projets.',
        programme: 'Diagnostic\nModèle économique\nPitch', lieu: 'Lomé, Togo', prix: 25000, devise: 'XOF',
        places_max: 30, contact_phone: '+228 96 45 76 95', inscriptions_ouvertes: 1,
        ouverte_du: iso(-10), ouverte_au: iso(20), message_fermeture: 'Les inscriptions sont closes.',
        affiche_path: null, archived_at: null, created_at: iso(-40),
        slots: [
          { id: 1, label: 'Samedi 30 janvier 2027', starts_at: '2027-01-30 08:00:00', ends_at: '2027-01-30 12:30:00' },
          { id: 2, label: 'Dimanche 31 janvier 2027', starts_at: '2027-01-31 14:00:00', ends_at: '2027-01-31 17:30:00' },
        ],
      },
      {
        id: 2, titre: 'Atelier pitch — session 2026', intro: 'Préparation au jury.',
        programme: 'Storytelling\nChiffres clés', lieu: 'Lomé', prix: 15000, devise: 'XOF',
        places_max: 20, contact_phone: '+228 96 45 76 95', inscriptions_ouvertes: 0,
        ouverte_du: null, ouverte_au: null, message_fermeture: '', affiche_path: null,
        archived_at: iso(-15), created_at: iso(-200),
        slots: [{ id: 3, label: 'Samedi 12 septembre 2026', starts_at: '2026-09-12 09:00:00', ends_at: '2026-09-12 16:00:00' }],
      },
    ],
    inscriptions: [
      { id: 11, uuid: 'ins-11', formation_id: 1, formation_titre: 'Formation entrepreneuriat PROCOPE — janvier 2027', formation_prix: 25000, formation_devise: 'XOF', full_name: 'Kodjo Amouzou', gender: 'M', phone: '+228 90 11 22 33', email: 'kodjo.amouzou@example.com', city: 'Lomé', professional_status: 'Salarié', is_entrepreneur: 0, company_name: '', sector: 'Commerce', motivation: 'Structurer mon activité.', modules: '["Gestion","Marketing"]', acquisition_source: 'Facebook', acquisition_other: '', consent_image: 1, payment_method: 'mobile_money', payment_type: 'total', amount_declared: 25000, amount_received: null, payment_proof_path: 'preuve-11.png', payment_proof_mime: 'image/png', payment_proof_name: 'preuve-tmoney.png', statut: 'preuve_recue', created_at: iso(-2, 11), validated_at: null, validator_name: null, ip: '41.207.10.2' },
      { id: 12, uuid: 'ins-12', formation_id: 1, formation_titre: 'Formation entrepreneuriat PROCOPE — janvier 2027', formation_prix: 25000, formation_devise: 'XOF', full_name: 'Akossiwa Dossou', gender: 'F', phone: '+228 91 22 33 44', email: 'akossiwa.dossou@example.com', city: 'Agoè', professional_status: 'Étudiante', is_entrepreneur: 1, company_name: 'Dossou Services', sector: 'Services', motivation: 'Lancer mon entreprise.', modules: '["Finance"]', acquisition_source: 'Bouche-à-oreille', acquisition_other: '', consent_image: 1, payment_method: 'ecobank', payment_type: 'partiel', amount_declared: 10000, amount_received: 10000, payment_proof_path: 'preuve-12.pdf', payment_proof_mime: 'application/pdf', payment_proof_name: 'virement.pdf', statut: 'paiement_partiel', created_at: iso(-4, 15), validated_at: iso(-3, 10), validator_name: 'Afi Mensah', ip: '41.207.10.8' },
      { id: 13, uuid: 'ins-13', formation_id: 1, formation_titre: 'Formation entrepreneuriat PROCOPE — janvier 2027', formation_prix: 25000, formation_devise: 'XOF', full_name: 'Yao Mensah', gender: 'M', phone: '+228 92 33 44 55', email: 'yao.mensah@example.com', city: 'Kpalimé', professional_status: 'Indépendant', is_entrepreneur: 1, company_name: 'Mensah Agro', sector: 'Agriculture', motivation: 'Développer la transformation.', modules: '["Production"]', acquisition_source: 'Site web', acquisition_other: '', consent_image: 0, payment_method: 'mobile_money', payment_type: 'total', amount_declared: 25000, amount_received: 25000, payment_proof_path: 'preuve-13.png', payment_proof_mime: 'image/png', payment_proof_name: 'flooz.png', statut: 'valide', created_at: iso(-6, 9), validated_at: iso(-5, 16), validator_name: 'Koffi Agbeko', ip: '41.207.11.4' },
      { id: 14, uuid: 'ins-14', formation_id: 1, formation_titre: 'Formation entrepreneuriat PROCOPE — janvier 2027', formation_prix: 25000, formation_devise: 'XOF', full_name: 'Essi Lawson', gender: 'F', phone: '+228 93 44 55 66', email: '', city: 'Lomé', professional_status: 'Sans emploi', is_entrepreneur: 0, company_name: '', sector: '', motivation: 'Me former.', modules: '[]', acquisition_source: 'Autre', acquisition_other: 'Radio', consent_image: 1, payment_method: '', payment_type: 'total', amount_declared: null, amount_received: null, payment_proof_path: null, payment_proof_mime: null, payment_proof_name: null, statut: 'preinscrit', created_at: iso(-1, 18), validated_at: null, validator_name: null, ip: '41.207.12.1' },
      { id: 15, uuid: 'ins-15', formation_id: 2, formation_titre: 'Atelier pitch — session 2026', formation_prix: 15000, formation_devise: 'XOF', full_name: 'Komi Adjovi', gender: 'M', phone: '+228 94 55 66 77', email: 'komi.adjovi@example.com', city: 'Lomé', professional_status: 'Salarié', is_entrepreneur: 0, company_name: '', sector: 'Tech', motivation: 'Améliorer mon pitch.', modules: '[]', acquisition_source: 'LinkedIn', acquisition_other: '', consent_image: 1, payment_method: 'mobile_money', payment_type: 'total', amount_declared: 15000, amount_received: 15000, payment_proof_path: 'preuve-15.png', payment_proof_mime: 'image/png', payment_proof_name: 'preuve.png', statut: 'valide', created_at: iso(-80, 10), validated_at: iso(-78, 11), validator_name: 'Afi Mensah', ip: '41.207.13.9' },
    ],
    galleries: [
      { id: 1, title: 'Formation PROCOPE 2026 — 2e vague', kind: 'photos', year: 2026, month: 9, description: 'Photos de la session.', formation_id: 2, formation_titre: 'Atelier pitch — session 2026', is_published: 1, images: [{ id: 1, path: 'g1.jpg', caption: 'Ouverture', sort: 1 }, { id: 2, path: 'g2.jpg', caption: 'Atelier', sort: 2 }] },
      { id: 2, title: 'Bootcamp pitch 2026', kind: 'affiche', year: 2026, month: 6, description: '', formation_id: null, formation_titre: null, is_published: 1, images: [{ id: 3, path: 'affiche.jpg', caption: '', sort: 1 }] },
    ],
    offers: [
      { id: 1, title: 'Chargé(e) de communication digitale', slug: 'charge-communication', description: 'Animer les réseaux et produire les contenus.', location: 'Lomé, Togo', contract_type: 'CDD', salary: '150 000 F CFA / mois', closes_at: iso(10, 23), is_published: 1, archived_at: null, created_at: iso(-12), images: [{ id: 1, path: 'offre1.jpg', is_main: 1 }] },
      { id: 2, title: 'Assistant(e) administratif', slug: 'assistant-admin', description: 'Accueil et suivi des dossiers.', location: 'Lomé', contract_type: 'Stage', salary: '', closes_at: iso(3, 18), is_published: 1, archived_at: null, created_at: iso(-8), images: [] },
      { id: 3, title: 'Comptable junior', slug: 'comptable-junior', description: 'Tenue de caisse et pièces.', location: 'Lomé', contract_type: 'CDI', salary: 'Selon profil', closes_at: iso(-20, 18), is_published: 0, archived_at: iso(-5), created_at: iso(-90), images: [] },
    ],
    applications: [
      { id: 21, offer_id: 1, offer_title: 'Chargé(e) de communication digitale', full_name: 'Mawuli Tetteh', email: 'mawuli.tetteh@example.com', phone: '+228 70 11 22 33', message: 'Je souhaite rejoindre l’équipe communication.', cv_path: 'cv-21.pdf', cv_name: 'CV-Mawuli-Tetteh.pdf', statut: 'nouvelle', created_at: iso(-1, 12), ip: '41.207.20.1', user_agent: 'Mozilla/5.0' },
      { id: 22, offer_id: 1, offer_title: 'Chargé(e) de communication digitale', full_name: 'Sena Kpodzo', email: 'sena.kpodzo@example.com', phone: '+228 70 22 33 44', message: 'Expérience en community management.', cv_path: 'cv-22.pdf', cv_name: 'CV-Sena.pdf', statut: 'en_examen', created_at: iso(-3, 9), ip: '41.207.20.2', user_agent: 'Mozilla/5.0' },
      { id: 23, offer_id: 2, offer_title: 'Assistant(e) administratif', full_name: 'Dela Ajavon', email: 'dela.ajavon@example.com', phone: '', message: '', cv_path: null, cv_name: null, statut: 'retenue', created_at: iso(-4, 16), ip: '41.207.20.3', user_agent: 'Mozilla/5.0' },
      { id: 24, offer_id: 3, offer_title: 'Comptable junior', full_name: 'Edem Fiagbe', email: 'edem.fiagbe@example.com', phone: '+228 70 44 55 66', message: 'Disponible immédiatement.', cv_path: 'cv-24.pdf', cv_name: 'CV-Edem.pdf', statut: 'refusee', created_at: iso(-40, 11), ip: '41.207.20.4', user_agent: 'Mozilla/5.0' },
    ],
    calls: [
      { id: 1, title: 'Appel AgriTech 2026', slug: 'agritech-2026', sector: 'AgriTech', description: 'Projets de transformation agricole.', opens_at: iso(-20), closes_at: iso(25, 23), is_published: 1, archived_at: null, created_at: iso(-25) },
      { id: 2, title: 'Appel Éducation 2025', slug: 'education-2025', sector: 'Éducation', description: 'Solutions éducatives.', opens_at: iso(-200), closes_at: iso(-40), is_published: 0, archived_at: iso(-10), created_at: iso(-210) },
    ],
    projects: [
      { id: 1, title: 'AgriConnect', slug: 'agriconnect', pitch: 'Mise en relation producteurs et marchés.', description: 'Plateforme mobile pour les coopératives.', sector: 'AgriTech', stage: 'prototype', country: 'Togo', year: 2026, website: 'https://example.com', socials: 'https://facebook.com/agriconnect', is_published: 1, archived_at: null, application_id: 31, created_at: iso(-30), images: [{ id: 1, path: 'p1.jpg', is_main: 1 }] },
      { id: 2, title: 'SukuLearn', slug: 'sukulearn', pitch: 'Cours du soir numériques.', description: 'Application d’apprentissage.', sector: 'Éducation', stage: 'idee', country: 'Togo', year: 2026, website: '', socials: '', is_published: 0, archived_at: null, application_id: null, created_at: iso(-8), images: [] },
      { id: 3, title: 'TogoRecycle', slug: 'togorecycle', pitch: 'Collecte sélective urbaine.', description: 'Réseau de points de collecte.', sector: 'Environnement', stage: 'lance', country: 'Togo', year: 2025, website: '', socials: '', is_published: 0, archived_at: iso(-7), application_id: null, created_at: iso(-120), images: [] },
    ],
    depots: [
      { id: 31, call_id: 1, call_title: 'Appel AgriTech 2026', project_id: 1, full_name: 'Kossi Adjo', email: 'kossi.adjo@example.com', phone: '+228 91 00 11 22', project_name: 'AgriConnect', sector: 'AgriTech', pitch: 'Connecter les producteurs aux acheteurs.', message: 'Nous cherchons un accompagnement.', file_path: 'pitch-31.pdf', file_name: 'pitch-agriconnect.pdf', statut: 'retenue', published_project_id: 1, published_is_published: 1, created_at: iso(-18, 10), ip: '41.207.30.1', user_agent: 'Mozilla/5.0' },
      { id: 32, call_id: 1, call_title: 'Appel AgriTech 2026', project_id: null, full_name: 'Afiwa Boko', email: 'afiwa.boko@example.com', phone: '+228 91 22 33 44', project_name: 'FermePlus', sector: 'AgriTech', pitch: 'Irrigation solaire.', message: '', file_path: 'pitch-32.pdf', file_name: 'fermeplus.pdf', statut: 'nouvelle', published_project_id: null, published_is_published: 0, created_at: iso(-2, 14), ip: '41.207.30.2', user_agent: 'Mozilla/5.0' },
      { id: 33, call_id: null, call_title: null, project_id: null, full_name: 'Komlan Doe', email: 'komlan.doe@example.com', phone: '', project_name: 'Atelier Bois', sector: 'Artisanat', pitch: 'Menuiserie locale.', message: 'Candidature spontanée.', file_path: null, file_name: null, statut: 'en_examen', published_project_id: null, published_is_published: 0, created_at: iso(-5, 11), ip: '41.207.30.3', user_agent: 'Mozilla/5.0' },
    ],
    testimonials: [
      { id: 1, author_name: 'Ablavi Sossou', role_title: 'Participante formation 2026', author_email: 'ablavi.sossou@example.com', quote: 'La formation m’a aidée à structurer mon projet et à pitcher devant un jury.', photo_path: null, statut: 'en_attente', source: 'public', published_at: null, created_at: iso(-1, 17) },
      { id: 2, author_name: 'Komi Adjovi', role_title: 'Porteur de projet', author_email: 'komi.adjovi@example.com', quote: 'L’accompagnement PROCOPE a été décisif pour le lancement.', photo_path: null, statut: 'publie', source: 'admin', published_at: iso(-20), created_at: iso(-22) },
      { id: 3, author_name: 'Yawa Koffi', role_title: 'Alumni', author_email: '', quote: 'Merci pour le suivi après la formation.', photo_path: null, statut: 'refuse', source: 'public', published_at: null, created_at: iso(-9) },
    ],
    messages: [
      { id: 1, name: 'Paul Dossou', email: 'paul.dossou@example.com', phone: '+228 90 00 11 22', subject: 'Partenariat', message: 'Bonjour, nous souhaitons discuter d’un partenariat pour 2027.', statut: 'nouveau', created_at: iso(-1, 8), ip: '41.207.40.1', user_agent: 'Mozilla/5.0' },
      { id: 2, name: 'Rita Amegan', email: 'rita.amegan@example.com', phone: '', subject: 'Inscription', message: 'Est-il encore possible de s’inscrire à la session de janvier ?', statut: 'lu', created_at: iso(-3, 13), ip: '41.207.40.2', user_agent: 'Mozilla/5.0' },
      { id: 3, name: 'Marc Lawson', email: '', phone: '+228 91 77 88 99', subject: '', message: 'Merci de me rappeler.', statut: 'traite', created_at: iso(-8, 19), ip: '41.207.40.3', user_agent: 'Mozilla/5.0' },
    ],
    replies: [
      { id: 1, message_id: 3, user_name: 'Afi Mensah', subject: 'Re: votre message à PROCOPE Afrique', body: '<p>Bonjour, nous vous rappelons dès que possible.</p>', sent_at: iso(-7, 10) },
    ],
    settings: {
      site_email: 'procopeafrique@gmail.com',
      site_phone: '+228 96 45 76 95',
      site_whatsapp: '+228 96 45 76 95',
      site_address: 'Lomé, Togo',
      social_facebook: 'https://facebook.com/procopeafrique',
      social_instagram: 'https://instagram.com/procopeafrique',
      social_tiktok: 'https://tiktok.com/@procopeafrique',
      social_linkedin: 'https://linkedin.com/company/procopeafrique',
      social_youtube: 'https://youtube.com/@procopeafrique',
      mail_notify: 'procopeafrique@gmail.com',
      mail_enabled: '1',
    },
    toggles: {
      confirmation: true, alerte_equipe: true, paiement_confirme: true, paiement_partiel: true,
      statut_refuse: false, contact_recu: true, nouvelle_formation: false, offre_publiee: false,
      offre_rappel: false, offre_prolongee: false, candidature_emploi: true, candidature_retenue: false,
      candidature_refusee: false, projet_publie: false, depot_projet: true, depot_retenu: false,
      depot_refuse: false, temoignage_recu: true, temoignage_alerte: true,
      rappel_paiement_partiel: false,
    },
    templates: {},
    mailLogs: [
      { id: 1, to_email: 'kodjo.amouzou@example.com', type: 'confirmation', status: 'sent', error: null, inscription_id: 11, sent_at: iso(-2, 11) },
      { id: 2, to_email: 'yao.mensah@example.com', type: 'payment', status: 'sent', error: null, inscription_id: 13, sent_at: iso(-5, 16) },
      { id: 3, to_email: 'equipe@procope.test', type: 'alert', status: 'failed', error: 'SMTP non configuré', inscription_id: 14, sent_at: iso(-1, 18) },
    ],
    audit: [
      { id: 1, user_id: 1, user_name: 'Afi Mensah', user_email: 'admin@procope.test', action: 'login', entity: 'user', entity_id: 1, ip: '41.207.1.1', meta: null, created_at: iso(-1, 8) },
      { id: 2, user_id: 2, user_name: 'Koffi Agbeko', user_email: 'gestion@procope.test', action: 'inscription.validate_payment', entity: 'inscription', entity_id: 13, ip: '41.207.1.2', meta: JSON.stringify({ amount: 25000 }), created_at: iso(-5, 16) },
      { id: 3, user_id: 1, user_name: 'Afi Mensah', user_email: 'admin@procope.test', action: 'formation.update', entity: 'formation', entity_id: 1, ip: '41.207.1.1', meta: JSON.stringify({ titre: 'Formation entrepreneuriat PROCOPE — janvier 2027' }), created_at: iso(-10, 9) },
    ],
    nextIds: { formation: 3, inscription: 16, gallery: 3, image: 4, offer: 4, application: 25, call: 3, project: 4, depot: 34, testimonial: 4, message: 4, user: 4, reply: 2, mail: 4, audit: 4, slot: 4 },
  };
}
