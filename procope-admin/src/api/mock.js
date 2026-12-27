import { createSeed } from './mockData.js';
import { paginate } from '../utils.js';
import { AUTO_MAILS, TEMPLATES } from './automationsMeta.js';

const STORE_KEY = 'procope_admin_mock_store';

function loadStore() {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const seed = createSeed();
  sessionStorage.setItem(STORE_KEY, JSON.stringify(seed));
  return seed;
}

function saveStore(store) {
  sessionStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function nextId(store, key) {
  const id = store.nextIds[key];
  store.nextIds[key] = id + 1;
  return id;
}

function treasuryFromStore(store) {
  const byFormation = {};
  let attendu = 0;
  let encaisse = 0;
  let reste = 0;
  store.inscriptions.forEach((row) => {
    if (row.statut === 'refuse') return;
    const fid = row.formation_id;
    if (!byFormation[fid]) {
      byFormation[fid] = { formation_id: fid, titre: row.formation_titre, soldes: 0, partiels: 0, attendu: 0, encaisse: 0, reste: 0 };
    }
    const prix = Number(row.formation_prix || 0);
    const received = Number(row.amount_received || 0);
    const lineAttendu = ['valide', 'paiement_partiel'].includes(row.statut) ? prix : 0;
    const lineReste = row.statut === 'paiement_partiel' || (row.statut === 'valide' && received < prix) ? Math.max(0, prix - received) : 0;
    attendu += lineAttendu;
    encaisse += received;
    reste += lineReste;
    byFormation[fid].attendu += lineAttendu;
    byFormation[fid].encaisse += received;
    byFormation[fid].reste += lineReste;
    if (row.statut === 'valide') byFormation[fid].soldes += 1;
    if (row.statut === 'paiement_partiel') byFormation[fid].partiels += 1;
  });
  return { attendu, encaisse, reste, formations: Object.values(byFormation) };
}

function match(path, pattern) {
  const keys = [];
  const regex = new RegExp(`^${pattern.replace(/:([a-zA-Z]+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  })}$`);
  const found = path.match(regex);
  if (!found) return null;
  const params = {};
  keys.forEach((key, i) => {
    params[key] = decodeURIComponent(found[i + 1]);
  });
  return params;
}

function pdfBlob(title) {
  const safe = String(title || 'Apercu local').replace(/[()\\]/g, '');
  const stream = `BT /F1 18 Tf 72 720 Td (${safe}) Tj ET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(body.length);
    body += obj;
  });
  const xrefStart = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([body], { type: 'application/pdf' });
}

function csvBlob(rows) {
  const text = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  return new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' });
}

function xlsxLike(rows, name) {
  return { blob: csvBlob(rows), filename: name.replace(/\.xlsx$/, '.csv'), mime: 'text/csv' };
}

function pngPlaceholder() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="100%" height="100%" fill="#e2e8f0"/><text x="50%" y="50%" text-anchor="middle" fill="#062a4d" font-size="22" font-family="sans-serif">Aperçu local</text></svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

function filterInscriptions(store, query) {
  return store.inscriptions.filter((row) => {
    if (query.formation_id && Number(row.formation_id) !== Number(query.formation_id)) return false;
    if (query.soldes === '1' && row.statut !== 'paiement_partiel') return false;
    if (query.soldes !== '1' && query.statut && row.statut !== query.statut) return false;
    if (query.q) {
      const q = String(query.q).toLowerCase();
      const hay = `${row.full_name} ${row.phone} ${row.email || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (query.from && row.created_at < `${query.from} 00:00:00`) return false;
    if (query.to && row.created_at > `${query.to} 23:59:59`) return false;
    return true;
  }).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

export async function mockRequest(method, path, { body, query } = {}) {
  const store = loadStore();
  const q = query || {};
  const jsonBody = body && !(body instanceof FormData) ? body : {};
  const form = body instanceof FormData ? body : null;

  const ok = (data) => data;
  const fail = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    throw error;
  };

  if (method === 'POST' && path === '/api/admin/login') {
    const email = String(jsonBody.email || '').toLowerCase();
    const user = store.users.find((u) => u.email === email && Number(u.is_active) === 1) || store.users[0];
    return ok({ token: 'mock-token', user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }
  if (method === 'POST' && path === '/api/admin/logout') return ok({ ok: true });
  if (method === 'GET' && path === '/api/admin/me') {
    const user = store.users[0];
    return ok({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }
  if (method === 'GET' && path === '/api/admin/nav-counts') {
    return ok({
      newMessages: store.messages.filter((m) => m.statut === 'nouveau').length,
      pendingTestimonials: store.testimonials.filter((t) => t.statut === 'en_attente').length,
    });
  }

  if (method === 'GET' && path === '/api/admin/dashboard') {
    const active = store.formations.find((f) => Number(f.inscriptions_ouvertes) === 1 && !f.archived_at) || null;
    const scoped = active ? store.inscriptions.filter((i) => i.formation_id === active.id) : store.inscriptions;
    const stats = { preinscrit: 0, preuve_recue: 0, valide: 0, refuse: 0, liste_attente: 0, paiement_partiel: 0 };
    scoped.forEach((row) => { stats[row.statut] = (stats[row.statut] || 0) + 1; });
    const perDay = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      perDay.push({ date: key, n: scoped.filter((row) => String(row.created_at).startsWith(key)).length });
    }
    const byGender = { M: scoped.filter((r) => r.gender === 'M').length, F: scoped.filter((r) => r.gender === 'F').length };
    const caTotal = store.inscriptions.reduce((sum, row) => sum + Number(row.amount_received || 0), 0);
    const caActive = active ? store.inscriptions.filter((i) => i.formation_id === active.id).reduce((sum, row) => sum + Number(row.amount_received || 0), 0) : 0;
    const potentiel = active ? ((stats.valide + stats.paiement_partiel) * Number(active.prix)) : 0;
    const taken = active ? store.inscriptions.filter((i) => i.formation_id === active.id && ['preinscrit', 'preuve_recue', 'valide', 'paiement_partiel'].includes(i.statut)).length : 0;
    const openOffers = store.offers.filter((o) => Number(o.is_published) && !o.archived_at && new Date(o.closes_at.replace(' ', 'T')) > new Date());
    const soonest = [...openOffers].sort((a, b) => String(a.closes_at).localeCompare(String(b.closes_at)))[0] || null;
    return ok({
      stats,
      perDay,
      byGender,
      active,
      activeSlots: active ? active.slots : [],
      latest: [...store.inscriptions].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 8),
      caTotal,
      caActive,
      resteAEncaisser: Math.max(0, potentiel - caActive),
      archivedCount: store.formations.filter((f) => f.archived_at).length,
      placesRestantes: active && active.places_max ? Math.max(0, active.places_max - taken) : (active ? null : null),
      offresPubliees: openOffers.length,
      dossiersTotal: store.applications.length,
      soonestOffer: soonest ? { ...soonest, nb_candidatures: store.applications.filter((a) => a.offer_id === soonest.id).length } : null,
      candidatsRetenus: store.applications.filter((a) => a.statut === 'retenue').length,
      projetsPublies: store.projects.filter((p) => Number(p.is_published) && !p.archived_at).length,
      appelsOuverts: store.calls.filter((c) => Number(c.is_published) && !c.archived_at).length,
      depotsTotal: store.depots.length,
      depotsRetenus: store.depots.filter((d) => d.statut === 'retenue').length,
      tresorerie: treasuryFromStore(store),
    });
  }

  // Formations
  if (method === 'GET' && path === '/api/admin/formations') {
    const rows = store.formations.filter((f) => !f.archived_at).map((f) => ({
      ...f,
      nb_inscriptions: store.inscriptions.filter((i) => i.formation_id === f.id).length,
    }));
    return ok(paginate(rows, q.page));
  }
  if (method === 'GET' && path === '/api/admin/formations/options') {
    return ok({ formations: store.formations.map((f) => ({ id: f.id, titre: f.titre, archived_at: f.archived_at, first_starts_at: f.slots?.[0]?.starts_at || null })) });
  }
  {
    const p = match(path, '/api/admin/formations/:id');
    if (method === 'GET' && p) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      if (!formation) fail('Formation introuvable', 404);
      return ok({ formation, slots: formation.slots || [], pastParticipants: 8 });
    }
  }
  if (method === 'POST' && path === '/api/admin/formations') {
    const id = nextId(store, 'formation');
    const formation = {
      id,
      titre: form?.get('titre') || jsonBody.titre,
      intro: form?.get('intro') || jsonBody.intro || '',
      programme: form?.get('programme') || jsonBody.programme || '',
      lieu: form?.get('lieu') || jsonBody.lieu || '',
      prix: Number(form?.get('prix') || jsonBody.prix || 0),
      devise: form?.get('devise') || jsonBody.devise || 'XOF',
      places_max: form?.get('places_max') || jsonBody.places_max || null,
      contact_phone: form?.get('contact_phone') || jsonBody.contact_phone || '',
      inscriptions_ouvertes: (form?.get('inscriptions_ouvertes') || jsonBody.inscriptions_ouvertes) ? 1 : 0,
      ouverte_du: form?.get('ouverte_du') || jsonBody.ouverte_du || null,
      ouverte_au: form?.get('ouverte_au') || jsonBody.ouverte_au || null,
      message_fermeture: form?.get('message_fermeture') || jsonBody.message_fermeture || '',
      affiche_path: form?.get('affiche') ? 'affiche-new.png' : null,
      archived_at: null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      slots: [],
    };
    store.formations.unshift(formation);
    saveStore(store);
    return ok({ formation, message: 'Formation créée.' });
  }
  {
    const p = match(path, '/api/admin/formations/:id');
    if (method === 'POST' && p && !path.endsWith('/toggle') && !path.endsWith('/delete') && !path.endsWith('/archive') && !path.endsWith('/announce')) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      if (!formation) fail('Formation introuvable', 404);
      ['titre', 'intro', 'programme', 'lieu', 'devise', 'contact_phone', 'message_fermeture', 'ouverte_du', 'ouverte_au'].forEach((key) => {
        const value = form ? form.get(key) : jsonBody[key];
        if (value !== null && value !== undefined) formation[key] = value;
      });
      formation.prix = Number(form?.get('prix') || jsonBody.prix || formation.prix);
      formation.places_max = form?.get('places_max') || jsonBody.places_max || null;
      formation.inscriptions_ouvertes = (form?.get('inscriptions_ouvertes') || jsonBody.inscriptions_ouvertes) ? 1 : 0;
      if (form?.get('affiche')) formation.affiche_path = 'affiche-new.png';
      saveStore(store);
      return ok({ formation, message: 'Formation enregistrée.' });
    }
  }
  {
    const p = match(path, '/api/admin/formations/:id/toggle');
    if (method === 'POST' && p) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      formation.inscriptions_ouvertes = Number(formation.inscriptions_ouvertes) ? 0 : 1;
      saveStore(store);
      return ok({ message: formation.inscriptions_ouvertes ? 'Inscriptions ouvertes.' : 'Inscriptions fermées.' });
    }
  }
  {
    const p = match(path, '/api/admin/formations/:id/archive');
    if (method === 'POST' && p) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      formation.archived_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      formation.inscriptions_ouvertes = 0;
      saveStore(store);
      return ok({ message: 'Formation archivée.' });
    }
  }
  {
    const p = match(path, '/api/admin/formations/:id/delete');
    if (method === 'POST' && p) {
      store.formations = store.formations.filter((f) => f.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Formation supprimée.' });
    }
  }
  {
    const p = match(path, '/api/admin/formations/:id/announce');
    if (method === 'POST' && p) return ok({ message: 'Annonce envoyée (aperçu local).' });
  }

  // Inscriptions
  if (method === 'GET' && path === '/api/admin/inscriptions') {
    const rows = filterInscriptions(store, q).map((row) => ({
      ...row,
      whatsapp_url: row.statut === 'paiement_partiel' ? `https://wa.me/${String(row.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent('Bonjour ' + String(row.full_name || '').split(' ')[0])}` : null,
    }));
    return ok({ ...paginate(rows, q.page), formations: store.formations.map((f) => ({ id: f.id, titre: f.titre, archived_at: f.archived_at })) });
  }
  if (method === 'GET' && path === '/api/admin/inscriptions/export') {
    const rows = filterInscriptions(store, q);
    return xlsxLike([['Nom', 'Téléphone', 'Statut'], ...rows.map((r) => [r.full_name, r.phone, r.statut])], 'inscriptions.xlsx');
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id');
    if (method === 'GET' && p) {
      const inscription = store.inscriptions.find((i) => i.id === Number(p.id));
      if (!inscription) fail('Inscription introuvable', 404);
      return ok({
        inscription,
        payments: inscription.payments || (inscription.amount_received ? [{ id: 1, amount: inscription.amount_received, statut: 'valide', paid_at: inscription.validated_at, validator_name: inscription.validator_name, note: 'Versement enregistré' }] : []),
        whatsappUrl: inscription.statut === 'paiement_partiel' ? `https://wa.me/${String(inscription.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent('Bonjour')}` : null,
        mails: store.mailLogs.filter((m) => m.inscription_id === inscription.id),
      });
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/proof');
    if (method === 'GET' && p) {
      const inscription = store.inscriptions.find((i) => i.id === Number(p.id));
      if (!inscription?.payment_proof_path) fail('Aucune preuve', 404);
      if (String(inscription.payment_proof_mime || '').includes('pdf')) {
        return { blob: pdfBlob('Preuve de paiement'), filename: inscription.payment_proof_name || 'preuve.pdf', mime: 'application/pdf' };
      }
      return { blob: pngPlaceholder(), filename: inscription.payment_proof_name || 'preuve.png', mime: 'image/svg+xml' };
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/status');
    if (method === 'POST' && p) {
      const inscription = store.inscriptions.find((i) => i.id === Number(p.id));
      inscription.statut = jsonBody.statut;
      inscription.validated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      inscription.validator_name = 'Aperçu local';
      saveStore(store);
      return ok({ message: 'Statut mis à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/validate-payment');
    if (method === 'POST' && p) {
      const inscription = store.inscriptions.find((i) => i.id === Number(p.id));
      const amount = Number(jsonBody.amount_received);
      inscription.amount_received = amount;
      inscription.statut = amount >= Number(inscription.formation_prix) ? 'valide' : 'paiement_partiel';
      inscription.validated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      inscription.validator_name = 'Aperçu local';
      inscription.payments = [...(inscription.payments || []), { id: Date.now(), amount, statut: 'valide', paid_at: inscription.validated_at, validator_name: 'Aperçu local', note: 'Premier versement' }];
      saveStore(store);
      return ok({ message: 'Paiement validé.' });
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/add-payment');
    if (method === 'POST' && p) {
      const inscription = store.inscriptions.find((i) => i.id === Number(p.id));
      const amount = Number(jsonBody.amount);
      inscription.amount_received = Number(inscription.amount_received || 0) + amount;
      inscription.statut = inscription.amount_received >= Number(inscription.formation_prix) ? 'valide' : 'paiement_partiel';
      inscription.payments = [...(inscription.payments || []), { id: Date.now(), amount, statut: 'valide', paid_at: new Date().toISOString().slice(0, 19).replace('T', ' '), validator_name: 'Aperçu local', note: jsonBody.note || 'Complément' }];
      saveStore(store);
      return ok({ message: inscription.statut === 'valide' ? 'Complément enregistré : inscription soldée.' : 'Complément enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/receipt');
    if (method === 'GET' && p) {
      return { blob: pdfBlob('Reçu de paiement'), filename: `recu-${p.id}.pdf`, mime: 'application/pdf' };
    }
  }
  {
    const p = match(path, '/api/admin/inscriptions/:id/send-mail');
    if (method === 'POST' && p) return ok({ message: 'E-mail envoyé (aperçu local).' });
  }

  // Galeries
  if (method === 'GET' && path === '/api/admin/galeries') {
    const rows = store.galleries.map((g) => ({ ...g, nb_images: (g.images || []).length }));
    return ok(paginate(rows, q.page));
  }
  {
    const p = match(path, '/api/admin/galeries/:id');
    if (method === 'GET' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      if (!gallery) fail('Album introuvable', 404);
      return ok({ gallery, images: gallery.images || [], formations: store.formations });
    }
  }
  if (method === 'POST' && path === '/api/admin/galeries') {
    const id = nextId(store, 'gallery');
    store.galleries.unshift({
      id,
      title: form?.get('title') || jsonBody.title,
      kind: form?.get('kind') || jsonBody.kind || 'photos',
      year: Number(form?.get('year') || jsonBody.year),
      month: form?.get('month') || jsonBody.month || null,
      description: form?.get('description') || jsonBody.description || '',
      formation_id: form?.get('formation_id') || jsonBody.formation_id || null,
      formation_titre: null,
      is_published: (form?.get('is_published') || jsonBody.is_published) ? 1 : 0,
      images: [],
    });
    saveStore(store);
    return ok({ id, message: 'Album créé.' });
  }
  {
    const p = match(path, '/api/admin/galeries/:id');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      gallery.title = form?.get('title') || jsonBody.title || gallery.title;
      gallery.kind = form?.get('kind') || jsonBody.kind || gallery.kind;
      gallery.year = Number(form?.get('year') || jsonBody.year || gallery.year);
      gallery.month = form?.get('month') || jsonBody.month || null;
      gallery.description = form?.get('description') || jsonBody.description || '';
      gallery.is_published = (form?.get('is_published') || jsonBody.is_published) ? 1 : 0;
      saveStore(store);
      return ok({ message: 'Album enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/publish');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      gallery.is_published = Number(gallery.is_published) ? 0 : 1;
      saveStore(store);
      return ok({ message: 'Publication mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/delete');
    if (method === 'POST' && p) {
      store.galleries = store.galleries.filter((g) => g.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Album supprimé.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/images');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      gallery.images = gallery.images || [];
      gallery.images.push({ id: nextId(store, 'image'), path: 'upload.jpg', caption: '', sort: gallery.images.length + 1 });
      saveStore(store);
      return ok({ message: 'Photos ajoutées.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/images/:img/delete');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      gallery.images = (gallery.images || []).filter((img) => img.id !== Number(p.img));
      saveStore(store);
      return ok({ message: 'Photo supprimée.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/images/:img/up');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      const idx = gallery.images.findIndex((img) => img.id === Number(p.img));
      if (idx > 0) {
        const tmp = gallery.images[idx - 1];
        gallery.images[idx - 1] = gallery.images[idx];
        gallery.images[idx] = tmp;
      }
      saveStore(store);
      return ok({ message: 'Ordre mis à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/galeries/:id/images/:img/down');
    if (method === 'POST' && p) {
      const gallery = store.galleries.find((g) => g.id === Number(p.id));
      const idx = gallery.images.findIndex((img) => img.id === Number(p.img));
      if (idx >= 0 && idx < gallery.images.length - 1) {
        const tmp = gallery.images[idx + 1];
        gallery.images[idx + 1] = gallery.images[idx];
        gallery.images[idx] = tmp;
      }
      saveStore(store);
      return ok({ message: 'Ordre mis à jour.' });
    }
  }

  // Emplois
  if (method === 'GET' && path === '/api/admin/emplois') {
    const rows = store.offers.filter((o) => !o.archived_at).map((o) => ({
      ...o,
      nb_candidatures: store.applications.filter((a) => a.offer_id === o.id).length,
    }));
    return ok(paginate(rows, q.page));
  }
  {
    const p = match(path, '/api/admin/emplois/:id');
    if (method === 'GET' && p && !['create', 'candidatures'].includes(p.id)) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      if (!offer) fail('Offre introuvable', 404);
      return ok({ offer, images: offer.images || [], recipients: 12 });
    }
  }
  if (method === 'POST' && path === '/api/admin/emplois') {
    const id = nextId(store, 'offer');
    store.offers.unshift({
      id,
      title: form?.get('title') || jsonBody.title,
      slug: `offre-${id}`,
      description: form?.get('description') || jsonBody.description || '',
      location: form?.get('location') || jsonBody.location || '',
      contract_type: form?.get('contract_type') || jsonBody.contract_type || 'CDD',
      salary: form?.get('salary') || jsonBody.salary || '',
      closes_at: form?.get('closes_at') || jsonBody.closes_at,
      is_published: (form?.get('is_published') || jsonBody.is_published) ? 1 : 0,
      archived_at: null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      images: [],
    });
    saveStore(store);
    return ok({ id, message: 'Offre créée.' });
  }
  {
    const p = match(path, '/api/admin/emplois/:id');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.title = form?.get('title') || jsonBody.title || offer.title;
      offer.description = form?.get('description') || jsonBody.description || '';
      offer.location = form?.get('location') || jsonBody.location || '';
      offer.contract_type = form?.get('contract_type') || jsonBody.contract_type || offer.contract_type;
      offer.salary = form?.get('salary') || jsonBody.salary || '';
      offer.closes_at = form?.get('closes_at') || jsonBody.closes_at || offer.closes_at;
      offer.is_published = (form?.get('is_published') || jsonBody.is_published) ? 1 : 0;
      saveStore(store);
      return ok({ message: 'Offre enregistrée.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/publish');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.is_published = Number(offer.is_published) ? 0 : 1;
      saveStore(store);
      return ok({ message: 'Publication mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/archive');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.archived_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      offer.is_published = 0;
      saveStore(store);
      return ok({ message: 'Offre archivée.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/delete');
    if (method === 'POST' && p) {
      store.offers = store.offers.filter((o) => o.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Offre supprimée.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/announce');
    if (method === 'POST' && p) return ok({ message: 'Annonce envoyée (aperçu local).' });
  }
  if (method === 'POST' && path === '/api/admin/emplois/reminders/run') {
    return ok({ message: 'Rappels traités (aperçu local).' });
  }
  {
    const p = match(path, '/api/admin/emplois/:id/images');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.images = offer.images || [];
      offer.images.push({ id: nextId(store, 'image'), path: 'offre.jpg', is_main: offer.images.length ? 0 : 1 });
      saveStore(store);
      return ok({ message: 'Affiches ajoutées.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/images/:img/main');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      (offer.images || []).forEach((img) => { img.is_main = img.id === Number(p.img) ? 1 : 0; });
      saveStore(store);
      return ok({ message: 'Affiche principale mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/images/:img/delete');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.images = (offer.images || []).filter((img) => img.id !== Number(p.img));
      saveStore(store);
      return ok({ message: 'Affiche supprimée.' });
    }
  }

  // Candidatures
  if (method === 'GET' && path === '/api/admin/emplois/candidatures') {
    let rows = store.applications;
    if (q.offer_id) rows = rows.filter((r) => Number(r.offer_id) === Number(q.offer_id));
    if (q.statut) rows = rows.filter((r) => r.statut === q.statut);
    return ok({ ...paginate(rows, q.page), offers: store.offers.map((o) => ({ id: o.id, title: o.title, archived_at: o.archived_at })) });
  }
  if (method === 'GET' && (path === '/api/admin/emplois/candidatures/export' || path === '/api/admin/emplois/candidatures/pdf')) {
    const rows = store.applications;
    if (path.endsWith('/pdf')) return { blob: pdfBlob('Candidatures'), filename: 'candidatures.pdf', mime: 'application/pdf' };
    return xlsxLike([['Nom', 'E-mail'], ...rows.map((r) => [r.full_name, r.email])], 'candidatures.xlsx');
  }
  {
    const p = match(path, '/api/admin/emplois/:id/candidatures');
    if (method === 'GET' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      let rows = store.applications.filter((a) => a.offer_id === Number(p.id));
      if (q.statut) rows = rows.filter((r) => r.statut === q.statut);
      return ok({ offer, ...paginate(rows, q.page) });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/candidatures/export');
    if (method === 'GET' && p) {
      const rows = store.applications.filter((a) => a.offer_id === Number(p.id));
      return xlsxLike([['Nom', 'E-mail'], ...rows.map((r) => [r.full_name, r.email])], 'candidatures.xlsx');
    }
  }
  {
    const p = match(path, '/api/admin/emplois/:id/candidatures/pdf');
    if (method === 'GET' && p) return { blob: pdfBlob('Candidatures'), filename: 'candidatures.pdf', mime: 'application/pdf' };
  }
  {
    const p = match(path, '/api/admin/emplois/candidatures/:id');
    if (method === 'GET' && p) {
      const application = store.applications.find((a) => a.id === Number(p.id));
      if (!application) fail('Candidature introuvable', 404);
      if (application.statut === 'nouvelle') {
        application.statut = 'en_examen';
        saveStore(store);
      }
      return ok({ application, history: [] });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/candidatures/:id/status');
    if (method === 'POST' && p) {
      const application = store.applications.find((a) => a.id === Number(p.id));
      application.statut = jsonBody.statut;
      saveStore(store);
      return ok({ message: 'Statut mis à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/candidatures/:id/cv');
    if (method === 'GET' && p) {
      const application = store.applications.find((a) => a.id === Number(p.id));
      return ok({ application });
    }
  }
  {
    const p = match(path, '/api/admin/emplois/candidatures/:id/cv/fichier');
    if (method === 'GET' && p) return { blob: pdfBlob('CV'), filename: 'cv.pdf', mime: 'application/pdf' };
  }

  // Appels
  if (method === 'GET' && path === '/api/admin/appels') {
    const rows = store.calls.filter((c) => !c.archived_at).map((c) => ({
      ...c,
      nb_depots: store.depots.filter((d) => d.call_id === c.id).length,
    }));
    return ok(paginate(rows, q.page));
  }
  {
    const p = match(path, '/api/admin/appels/:id');
    if (method === 'GET' && p) {
      const call = store.calls.find((c) => c.id === Number(p.id));
      if (!call) fail('Appel introuvable', 404);
      return ok({ call });
    }
  }
  if (method === 'POST' && path === '/api/admin/appels') {
    const id = nextId(store, 'call');
    store.calls.unshift({
      id,
      title: jsonBody.title,
      slug: `appel-${id}`,
      sector: jsonBody.sector || '',
      description: jsonBody.description || '',
      opens_at: jsonBody.opens_at,
      closes_at: jsonBody.closes_at,
      is_published: jsonBody.is_published ? 1 : 0,
      archived_at: null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    });
    saveStore(store);
    return ok({ id, message: 'Appel créé.' });
  }
  {
    const p = match(path, '/api/admin/appels/:id');
    if (method === 'POST' && p) {
      const call = store.calls.find((c) => c.id === Number(p.id));
      Object.assign(call, {
        title: jsonBody.title,
        sector: jsonBody.sector || '',
        description: jsonBody.description || '',
        opens_at: jsonBody.opens_at,
        closes_at: jsonBody.closes_at,
        is_published: jsonBody.is_published ? 1 : 0,
      });
      saveStore(store);
      return ok({ message: 'Appel enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/appels/:id/publish');
    if (method === 'POST' && p) {
      const call = store.calls.find((c) => c.id === Number(p.id));
      call.is_published = Number(call.is_published) ? 0 : 1;
      saveStore(store);
      return ok({ message: 'Publication mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/appels/:id/archive');
    if (method === 'POST' && p) {
      const call = store.calls.find((c) => c.id === Number(p.id));
      call.archived_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      call.is_published = 0;
      saveStore(store);
      return ok({ message: 'Appel archivé.' });
    }
  }
  {
    const p = match(path, '/api/admin/appels/:id/delete');
    if (method === 'POST' && p) {
      store.calls = store.calls.filter((c) => c.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Appel supprimé.' });
    }
  }

  // Projets
  if (method === 'GET' && path === '/api/admin/projets') {
    const rows = store.projects.filter((p) => !p.archived_at);
    return ok(paginate(rows, q.page));
  }
  {
    const p = match(path, '/api/admin/projets/:id');
    if (method === 'GET' && p && !['depots', 'create'].includes(p.id)) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      if (!project) fail('Projet introuvable', 404);
      const sourceApplication = project.application_id ? store.depots.find((d) => d.id === project.application_id) : null;
      return ok({ project, images: project.images || [], recipients: 10, sourceApplication });
    }
  }
  if (method === 'POST' && path === '/api/admin/projets') {
    const id = nextId(store, 'project');
    store.projects.unshift({
      id,
      title: form?.get('title') || jsonBody.title,
      slug: `projet-${id}`,
      pitch: form?.get('pitch') || jsonBody.pitch || '',
      description: form?.get('description') || jsonBody.description || '',
      sector: form?.get('sector') || jsonBody.sector || '',
      stage: form?.get('stage') || jsonBody.stage || 'idee',
      country: form?.get('country') || jsonBody.country || '',
      year: form?.get('year') || jsonBody.year || '',
      website: form?.get('website') || jsonBody.website || '',
      socials: form?.get('socials') || jsonBody.socials || '',
      is_published: (form?.get('is_published') || jsonBody.is_published) ? 1 : 0,
      archived_at: null,
      application_id: null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      images: [],
    });
    saveStore(store);
    return ok({ id, message: 'Projet créé.' });
  }
  {
    const p = match(path, '/api/admin/projets/:id');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      ['title', 'pitch', 'description', 'sector', 'stage', 'country', 'year', 'website', 'socials'].forEach((key) => {
        const value = form ? form.get(key) : jsonBody[key];
        if (value !== null && value !== undefined) project[key] = value;
      });
      project.is_published = (form?.get('is_published') || jsonBody.is_published) ? 1 : 0;
      saveStore(store);
      return ok({ message: 'Projet enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/publish');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      project.is_published = Number(project.is_published) ? 0 : 1;
      saveStore(store);
      return ok({ message: 'Publication mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/archive');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      project.archived_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      project.is_published = 0;
      saveStore(store);
      return ok({ message: 'Projet archivé.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/delete');
    if (method === 'POST' && p) {
      store.projects = store.projects.filter((item) => item.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Projet supprimé.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/announce');
    if (method === 'POST' && p) return ok({ message: 'Annonce envoyée (aperçu local).' });
  }
  {
    const p = match(path, '/api/admin/projets/:id/images');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      project.images = project.images || [];
      project.images.push({ id: nextId(store, 'image'), path: 'projet.jpg', is_main: project.images.length ? 0 : 1 });
      saveStore(store);
      return ok({ message: 'Affiches ajoutées.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/images/:img/main');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      (project.images || []).forEach((img) => { img.is_main = img.id === Number(p.img) ? 1 : 0; });
      saveStore(store);
      return ok({ message: 'Affiche principale mise à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/:id/images/:img/delete');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      project.images = (project.images || []).filter((img) => img.id !== Number(p.img));
      saveStore(store);
      return ok({ message: 'Affiche supprimée.' });
    }
  }

  // Dépôts
  if (method === 'GET' && path === '/api/admin/projets/depots') {
    let rows = store.depots;
    if (q.call_id === '-1' || Number(q.call_id) === -1) rows = rows.filter((r) => !r.call_id);
    else if (q.call_id) rows = rows.filter((r) => Number(r.call_id) === Number(q.call_id));
    if (q.statut) rows = rows.filter((r) => r.statut === q.statut);
    return ok({ ...paginate(rows, q.page), calls: store.calls.map((c) => ({ id: c.id, title: c.title, archived_at: c.archived_at })) });
  }
  if (method === 'GET' && path === '/api/admin/projets/depots/export') {
    return xlsxLike([['Nom', 'E-mail'], ...store.depots.map((r) => [r.full_name, r.email])], 'depots.xlsx');
  }
  if (method === 'GET' && path === '/api/admin/projets/depots/pdf') {
    return { blob: pdfBlob('Dépôts'), filename: 'depots.pdf', mime: 'application/pdf' };
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id');
    if (method === 'GET' && p) {
      const application = store.depots.find((d) => d.id === Number(p.id));
      if (!application) fail('Dépôt introuvable', 404);
      if (application.statut === 'nouvelle') {
        application.statut = 'en_examen';
        saveStore(store);
      }
      return ok({ application, history: [] });
    }
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id/status');
    if (method === 'POST' && p) {
      const application = store.depots.find((d) => d.id === Number(p.id));
      application.statut = jsonBody.statut;
      saveStore(store);
      return ok({ message: 'Statut mis à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id/prepare');
    if (method === 'POST' && p) {
      const application = store.depots.find((d) => d.id === Number(p.id));
      const id = nextId(store, 'project');
      store.projects.unshift({
        id,
        title: application.project_name || application.full_name,
        slug: `projet-${id}`,
        pitch: application.pitch || '',
        description: application.message || '',
        sector: application.sector || '',
        stage: 'idee',
        country: 'Togo',
        year: new Date().getFullYear(),
        website: '',
        socials: '',
        is_published: 0,
        archived_at: null,
        application_id: application.id,
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
        images: [],
      });
      application.published_project_id = id;
      saveStore(store);
      return ok({ project_id: id, message: 'Fiche préparée.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id/delete');
    if (method === 'POST' && p) {
      store.depots = store.depots.filter((d) => d.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Dépôt supprimé.' });
    }
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id/fichier');
    if (method === 'GET' && p) {
      const application = store.depots.find((d) => d.id === Number(p.id));
      return ok({ application });
    }
  }
  {
    const p = match(path, '/api/admin/projets/depots/:id/fichier/fichier');
    if (method === 'GET' && p) return { blob: pdfBlob('Pitch deck'), filename: 'pitch.pdf', mime: 'application/pdf' };
  }

  // Témoignages
  if (method === 'GET' && path === '/api/admin/temoignages') {
    let rows = store.testimonials;
    if (q.statut) rows = rows.filter((r) => r.statut === q.statut);
    if (q.source) rows = rows.filter((r) => r.source === q.source);
    if (q.q) {
      const needle = String(q.q).toLowerCase();
      rows = rows.filter((r) => `${r.author_name} ${r.role_title} ${r.quote} ${r.author_email}`.toLowerCase().includes(needle));
    }
    return ok(paginate(rows, q.page));
  }
  {
    const p = match(path, '/api/admin/temoignages/:id');
    if (method === 'GET' && p) {
      const testimonial = store.testimonials.find((t) => t.id === Number(p.id));
      if (!testimonial) fail('Témoignage introuvable', 404);
      return ok({ testimonial });
    }
  }
  if (method === 'POST' && path === '/api/admin/temoignages') {
    const id = nextId(store, 'testimonial');
    store.testimonials.unshift({
      id,
      author_name: form?.get('author_name') || jsonBody.author_name,
      role_title: form?.get('role_title') || jsonBody.role_title || '',
      author_email: form?.get('author_email') || jsonBody.author_email || '',
      quote: form?.get('quote') || jsonBody.quote,
      photo_path: form?.get('photo') ? 'photo.jpg' : null,
      statut: form?.get('statut') || jsonBody.statut || 'publie',
      source: 'admin',
      published_at: (form?.get('statut') || jsonBody.statut) === 'publie' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    });
    saveStore(store);
    return ok({ id, message: 'Témoignage enregistré.' });
  }
  {
    const p = match(path, '/api/admin/temoignages/:id');
    if (method === 'POST' && p) {
      const testimonial = store.testimonials.find((t) => t.id === Number(p.id));
      testimonial.author_name = form?.get('author_name') || jsonBody.author_name || testimonial.author_name;
      testimonial.role_title = form?.get('role_title') || jsonBody.role_title || '';
      testimonial.author_email = form?.get('author_email') || jsonBody.author_email || '';
      testimonial.quote = form?.get('quote') || jsonBody.quote || testimonial.quote;
      testimonial.statut = form?.get('statut') || jsonBody.statut || testimonial.statut;
      if (form?.get('remove_photo')) testimonial.photo_path = null;
      saveStore(store);
      return ok({ message: 'Témoignage enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/temoignages/:id/publish');
    if (method === 'POST' && p) {
      const testimonial = store.testimonials.find((t) => t.id === Number(p.id));
      testimonial.statut = 'publie';
      testimonial.published_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      saveStore(store);
      return ok({ message: 'Témoignage publié.' });
    }
  }
  {
    const p = match(path, '/api/admin/temoignages/:id/refuse');
    if (method === 'POST' && p) {
      const testimonial = store.testimonials.find((t) => t.id === Number(p.id));
      testimonial.statut = 'refuse';
      saveStore(store);
      return ok({ message: 'Témoignage refusé.' });
    }
  }
  {
    const p = match(path, '/api/admin/temoignages/:id/delete');
    if (method === 'POST' && p) {
      store.testimonials = store.testimonials.filter((t) => t.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Témoignage supprimé.' });
    }
  }

  // Messages
  if (method === 'GET' && path === '/api/admin/messages') {
    let rows = store.messages;
    if (q.statut) rows = rows.filter((r) => r.statut === q.statut);
    if (q.q) {
      const needle = String(q.q).toLowerCase();
      rows = rows.filter((r) => `${r.name} ${r.email} ${r.phone} ${r.subject} ${r.message}`.toLowerCase().includes(needle));
    }
    return ok(paginate(rows, q.page));
  }
  if (method === 'POST' && path === '/api/admin/messages/delete-batch') {
    const ids = (jsonBody.ids || []).map(Number);
    store.messages = store.messages.filter((m) => !ids.includes(m.id));
    saveStore(store);
    return ok({ message: 'Messages supprimés.' });
  }
  {
    const p = match(path, '/api/admin/messages/:id');
    if (method === 'GET' && p) {
      const message = store.messages.find((m) => m.id === Number(p.id));
      if (!message) fail('Message introuvable', 404);
      if (message.statut === 'nouveau') {
        message.statut = 'lu';
        saveStore(store);
      }
      return ok({ message, replies: store.replies.filter((r) => r.message_id === message.id) });
    }
  }
  {
    const p = match(path, '/api/admin/messages/:id/status');
    if (method === 'POST' && p) {
      const message = store.messages.find((m) => m.id === Number(p.id));
      message.statut = jsonBody.statut;
      saveStore(store);
      return ok({ message: 'Statut mis à jour.' });
    }
  }
  {
    const p = match(path, '/api/admin/messages/:id/reply');
    if (method === 'POST' && p) {
      store.replies.push({
        id: nextId(store, 'reply'),
        message_id: Number(p.id),
        user_name: 'Aperçu local',
        subject: jsonBody.subject,
        body: jsonBody.body,
        sent_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
      const message = store.messages.find((m) => m.id === Number(p.id));
      message.statut = 'traite';
      saveStore(store);
      return ok({ message: 'Réponse envoyée.' });
    }
  }
  {
    const p = match(path, '/api/admin/messages/:id/preview-reply');
    if (method === 'POST' && p) {
      return { blob: new Blob([`<html><body>${jsonBody.body || ''}</body></html>`], { type: 'text/html' }), filename: 'preview.html', mime: 'text/html' };
    }
  }
  {
    const p = match(path, '/api/admin/messages/:id/delete');
    if (method === 'POST' && p) {
      store.messages = store.messages.filter((m) => m.id !== Number(p.id));
      saveStore(store);
      return ok({ message: 'Message supprimé.' });
    }
  }

  // Archives
  if (method === 'GET' && path === '/api/admin/archives') {
    const rows = store.formations.filter((f) => f.archived_at).map((f) => ({
      ...f,
      nb_inscriptions: store.inscriptions.filter((i) => i.formation_id === f.id).length,
    }));
    return ok({
      ...paginate(rows, q.page),
      archivedOffers: store.offers.filter((o) => o.archived_at).map((o) => ({ ...o, nb_candidatures: store.applications.filter((a) => a.offer_id === o.id).length })),
      archivedProjects: store.projects.filter((p) => p.archived_at).map((p) => ({ ...p, nb_depots: store.depots.filter((d) => d.project_id === p.id || d.published_project_id === p.id).length })),
      archivedCalls: store.calls.filter((c) => c.archived_at).map((c) => ({ ...c, nb_depots: store.depots.filter((d) => d.call_id === c.id).length })),
    });
  }
  {
    const p = match(path, '/api/admin/archives/emplois/:id');
    if (method === 'GET' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      return ok({ offer, applications: store.applications.filter((a) => a.offer_id === offer.id) });
    }
  }
  {
    const p = match(path, '/api/admin/archives/emplois/:id/export');
    if (method === 'GET' && p) return xlsxLike([['Nom'], ...store.applications.filter((a) => a.offer_id === Number(p.id)).map((a) => [a.full_name])], 'archive.xlsx');
  }
  {
    const p = match(path, '/api/admin/archives/emplois/:id/pdf');
    if (method === 'GET' && p) return { blob: pdfBlob('Archive offre'), filename: 'archive.pdf', mime: 'application/pdf' };
  }
  {
    const p = match(path, '/api/admin/archives/emplois/:id/restore');
    if (method === 'POST' && p) {
      const offer = store.offers.find((o) => o.id === Number(p.id));
      offer.archived_at = null;
      saveStore(store);
      return ok({ message: 'Offre restaurée.' });
    }
  }
  {
    const p = match(path, '/api/admin/archives/projets/:id');
    if (method === 'GET' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      return ok({ project, applications: store.depots.filter((d) => d.published_project_id === project.id || d.project_id === project.id) });
    }
  }
  {
    const p = match(path, '/api/admin/archives/projets/:id/export');
    if (method === 'GET' && p) return xlsxLike([['Nom'], ['Démo']], 'archive.xlsx');
  }
  {
    const p = match(path, '/api/admin/archives/projets/:id/pdf');
    if (method === 'GET' && p) return { blob: pdfBlob('Archive projet'), filename: 'archive.pdf', mime: 'application/pdf' };
  }
  {
    const p = match(path, '/api/admin/archives/projets/:id/restore');
    if (method === 'POST' && p) {
      const project = store.projects.find((item) => item.id === Number(p.id));
      project.archived_at = null;
      saveStore(store);
      return ok({ message: 'Projet restauré.' });
    }
  }
  {
    const p = match(path, '/api/admin/archives/appels/:id/restore');
    if (method === 'POST' && p) {
      const call = store.calls.find((c) => c.id === Number(p.id));
      call.archived_at = null;
      saveStore(store);
      return ok({ message: 'Appel restauré.' });
    }
  }
  {
    const p = match(path, '/api/admin/archives/:id');
    if (method === 'GET' && p) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      return ok({ formation, slots: formation.slots || [], inscriptions: store.inscriptions.filter((i) => i.formation_id === formation.id) });
    }
  }
  {
    const p = match(path, '/api/admin/archives/:id/restore');
    if (method === 'POST' && p) {
      const formation = store.formations.find((f) => f.id === Number(p.id));
      formation.archived_at = null;
      saveStore(store);
      return ok({ message: 'Formation restaurée.' });
    }
  }

  // Automations
  if (method === 'GET' && path === '/api/admin/automations') {
    let logs = store.mailLogs;
    if (q.log_status) logs = logs.filter((l) => l.status === q.log_status);
    if (q.log_type) logs = logs.filter((l) => l.type === q.log_type);
    return ok({
      mailEnabled: store.settings.mail_enabled === '1',
      smtpConfigured: false,
      smtpHost: '',
      autoMails: AUTO_MAILS,
      toggles: store.toggles,
      templates: TEMPLATES,
      overrides: store.templates,
      defaults: Object.fromEntries(Object.entries(TEMPLATES).map(([name, meta]) => [name, { subject: meta.label, body: `<p>${meta.description}</p>` }])),
      formations: store.formations.filter((f) => !f.archived_at),
      offers: store.offers.filter((o) => Number(o.is_published) && !o.archived_at),
      projects: store.projects.filter((p) => Number(p.is_published) && !p.archived_at),
      logs: paginate(logs, q.page, 25),
      logFilters: { status: q.log_status || '', type: q.log_type || '' },
      logTypes: [...new Set(store.mailLogs.map((l) => l.type))],
      logTypeLabels: Object.fromEntries(Object.entries(TEMPLATES).map(([k, v]) => [k, v.label])),
      logsTotal: store.mailLogs.length,
      paymentReminder: {
        j1: Number(store.settings.rappel_paiement_j1 || 3),
        j2: Number(store.settings.rappel_paiement_j2 || 7),
        avant: Number(store.settings.rappel_paiement_avant || 3),
        max: Number(store.settings.rappel_paiement_max || 3),
      },
    });
  }
  if (method === 'POST' && path === '/api/admin/automations') {
    if (jsonBody.key === 'mail_enabled') store.settings.mail_enabled = jsonBody.value ? '1' : '0';
    else if (String(jsonBody.key || '').startsWith('auto_')) {
      store.toggles[jsonBody.key.replace(/^auto_/, '')] = Boolean(jsonBody.value);
    } else if (jsonBody.rappel_paiement_j1) {
      store.settings.rappel_paiement_j1 = String(jsonBody.rappel_paiement_j1);
      store.settings.rappel_paiement_j2 = String(jsonBody.rappel_paiement_j2);
      store.settings.rappel_paiement_avant = String(jsonBody.rappel_paiement_avant);
      store.settings.rappel_paiement_max = String(jsonBody.rappel_paiement_max);
    }
    saveStore(store);
    return ok({ message: 'Réglage enregistré.' });
  }
  if (method === 'POST' && path === '/api/admin/automations/test-mail') {
    return ok({ message: `E-mail de test journalisé pour ${jsonBody.test_email} (aperçu local).` });
  }
  if (method === 'POST' && path === '/api/admin/automations/logs/purge-failed') {
    store.mailLogs = store.mailLogs.filter((l) => l.status !== 'failed');
    saveStore(store);
    return ok({ message: 'Échecs supprimés.' });
  }
  {
    const p = match(path, '/api/admin/automations/preview/:template');
    if (method === 'GET' && p) {
      const html = `<html><body style="font-family:sans-serif;padding:24px"><h1>PROCOPE Afrique</h1><p>Prévisualisation du modèle <strong>${p.template}</strong> avec des données d’exemple.</p></body></html>`;
      return { blob: new Blob([html], { type: 'text/html' }), filename: 'preview.html', mime: 'text/html' };
    }
  }
  {
    const p = match(path, '/api/admin/automations/templates/:name');
    if (method === 'GET' && p) {
      const meta = TEMPLATES[p.name];
      const override = store.templates[p.name];
      return ok({
        name: p.name,
        meta,
        subject: override?.subject || meta.label,
        body: override?.body || `<p>${meta.description}</p>`,
        variables: String(meta.variables || '').split(',').map((v) => v.trim()).filter(Boolean),
        isCustom: Boolean(override),
      });
    }
  }
  {
    const p = match(path, '/api/admin/automations/templates/:name');
    if (method === 'POST' && p) {
      store.templates[p.name] = { subject: jsonBody.subject, body: jsonBody.body };
      saveStore(store);
      return ok({ message: 'Modèle enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/automations/templates/:name/reset');
    if (method === 'POST' && p) {
      delete store.templates[p.name];
      saveStore(store);
      return ok({ message: 'Modèle réinitialisé.' });
    }
  }

  // Settings / users / surveillance
  if (method === 'GET' && path === '/api/admin/settings') return ok({ values: store.settings });
  if (method === 'POST' && path === '/api/admin/settings') {
    Object.assign(store.settings, jsonBody);
    saveStore(store);
    return ok({ message: 'Réglages enregistrés.' });
  }
  if (method === 'GET' && path === '/api/admin/users') return ok(paginate(store.users, q.page));
  {
    const p = match(path, '/api/admin/users/:id');
    if (method === 'GET' && p) {
      const user = store.users.find((u) => u.id === Number(p.id));
      if (!user) fail('Utilisateur introuvable', 404);
      return ok({ user });
    }
  }
  if (method === 'POST' && path === '/api/admin/users') {
    const id = nextId(store, 'user');
    store.users.push({ id, email: jsonBody.email, name: jsonBody.name, role: jsonBody.role || 'operator', is_active: 1, last_login_at: null, created_at: new Date().toISOString().slice(0, 19).replace('T', ' ') });
    saveStore(store);
    return ok({ id, message: 'Utilisateur créé.' });
  }
  {
    const p = match(path, '/api/admin/users/:id');
    if (method === 'POST' && p) {
      const user = store.users.find((u) => u.id === Number(p.id));
      user.email = jsonBody.email;
      user.name = jsonBody.name;
      user.role = jsonBody.role;
      user.is_active = jsonBody.is_active ? 1 : 0;
      saveStore(store);
      return ok({ message: 'Utilisateur enregistré.' });
    }
  }
  {
    const p = match(path, '/api/admin/users/:id/delete');
    if (method === 'POST' && p) {
      const user = store.users.find((u) => u.id === Number(p.id));
      user.is_active = 0;
      saveStore(store);
      return ok({ message: 'Compte désactivé.' });
    }
  }
  if (method === 'GET' && path === '/api/admin/surveillance') {
    let rows = store.audit;
    if (q.user_id) rows = rows.filter((r) => Number(r.user_id) === Number(q.user_id));
    if (q.action) rows = rows.filter((r) => r.action === q.action);
    if (q.from) rows = rows.filter((r) => r.created_at >= `${q.from} 00:00:00`);
    if (q.to) rows = rows.filter((r) => r.created_at <= `${q.to} 23:59:59`);
    return ok({
      ...paginate(rows, q.page),
      users: store.users.map((u) => ({ id: u.id, name: u.name })),
      actions: [...new Set(store.audit.map((a) => a.action))],
    });
  }

  fail(`Route mock inconnue : ${method} ${path}`, 404);
}

export function resetMockStore() {
  sessionStorage.removeItem(STORE_KEY);
}
