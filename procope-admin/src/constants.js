export const ROLE_LABELS = {
  super_admin: 'Super admin',
  admin: 'Admin',
  operator: 'Opérateur',
};

export const ROLE_RANK = { operator: 1, admin: 2, super_admin: 3 };

export const INSCRIPTION_STATUT_LABELS = {
  preinscrit: 'Préinscrit',
  preuve_recue: 'Preuve reçue',
  valide: 'Validé',
  refuse: 'Refusé',
  liste_attente: "Liste d'attente",
  paiement_partiel: 'Paiement partiel',
};

export const INSCRIPTION_BADGES = {
  preinscrit: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  preuve_recue: 'bg-amber-50 text-amber-700 ring-amber-200',
  valide: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  refuse: 'bg-red-50 text-red-700 ring-red-200',
  liste_attente: 'bg-slate-100 text-slate-600 ring-slate-300',
  paiement_partiel: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export const INSCRIPTION_COLORS = {
  preinscrit: '#6366f1',
  preuve_recue: '#f59e0b',
  valide: '#10b981',
  refuse: '#ef4444',
  liste_attente: '#94a3b8',
  paiement_partiel: '#8b5cf6',
};

export const JOB_STATUT_LABELS = {
  nouvelle: 'Nouvelle',
  en_examen: 'En examen',
  retenue: 'Retenue',
  refusee: 'Refusée',
};

export const JOB_BADGES = {
  nouvelle: 'bg-sky-50 text-sky-700 ring-sky-200',
  en_examen: 'bg-amber-50 text-amber-700 ring-amber-200',
  retenue: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  refusee: 'bg-red-50 text-red-700 ring-red-200',
};

export const PROJECT_STATUT_LABELS = JOB_STATUT_LABELS;
export const PROJECT_BADGES = JOB_BADGES;

export const TESTIMONIAL_STATUT_LABELS = {
  en_attente: 'En attente',
  publie: 'Publié',
  refuse: 'Refusé',
};

export const TESTIMONIAL_BADGES = {
  en_attente: 'bg-amber-50 text-amber-700 ring-amber-200',
  publie: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  refuse: 'bg-red-50 text-red-700 ring-red-200',
};

export const TESTIMONIAL_SOURCE_LABELS = {
  public: 'Site public',
  admin: 'Admin',
};

export const TESTIMONIAL_SOURCE_BADGES = {
  public: 'bg-sky-50 text-sky-700 ring-sky-200',
  admin: 'bg-slate-100 text-slate-600 ring-slate-300',
};

export const MESSAGE_STATUT_LABELS = {
  nouveau: 'Nouveau',
  lu: 'Lu',
  traite: 'Traité',
};

export const MESSAGE_BADGES = {
  nouveau: 'bg-sky-50 text-sky-700 ring-sky-200',
  lu: 'bg-slate-100 text-slate-600 ring-slate-300',
  traite: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

export const STAGE_LABELS = {
  idee: 'Idée',
  prototype: 'Prototype',
  lance: 'Lancé',
  diplome: 'Diplômé',
};

export const CONTRACT_TYPES = ['CDI', 'CDD', 'Stage', 'Freelance', 'Autre'];

export const MONTH_LABELS = {
  1: 'janvier',
  2: 'février',
  3: 'mars',
  4: 'avril',
  5: 'mai',
  6: 'juin',
  7: 'juillet',
  8: 'août',
  9: 'septembre',
  10: 'octobre',
  11: 'novembre',
  12: 'décembre',
};

export const USER_ROLE_BADGES = {
  super_admin: 'bg-brand-orange/10 text-amber-700 ring-brand-orange/30',
  admin: 'bg-brand-blue/10 text-sky-700 ring-brand-blue/30',
  operator: 'bg-slate-100 text-slate-600 ring-slate-300',
};

export const SITE_URL = 'https://procopeafrique.org';
