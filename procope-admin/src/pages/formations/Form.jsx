import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost, apiUpload } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';
import { confirmAction, toLocalInput } from '../../utils.js';

const emptySlot = { label: '', starts_at: '', ends_at: '' };

export default function FormationForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const flash = useFlash();
  const [formation, setFormation] = useState(null);
  const [slots, setSlots] = useState([emptySlot]);
  const [pastParticipants, setPastParticipants] = useState(0);
  const [affiche, setAffiche] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    apiGet(`/api/admin/formations/${id}`).then((data) => {
      setFormation(data.formation);
      setSlots(data.slots?.length ? data.slots : [emptySlot]);
      setPastParticipants(data.pastParticipants || 0);
    });
  }, [id, isEdit]);

  const value = (key, fallback = '') => (formation ? (formation[key] ?? fallback) : fallback);

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    slots.forEach((slot) => {
      form.append('slot_label[]', slot.label || '');
      form.append('slot_start[]', slot.starts_at || '');
      form.append('slot_end[]', slot.ends_at || '');
    });
    if (affiche) form.set('affiche', affiche);
    try {
      const res = await apiUpload(isEdit ? `/api/admin/formations/${id}` : '/api/admin/formations', form);
      flash.show('success', res.message || 'Formation enregistrée.');
      navigate('/formations');
    } catch (err) {
      flash.show('error', err.message);
    }
  }

  if (isEdit && !formation) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">{isEdit ? 'Modifier la formation' : 'Nouvelle formation'}</h1>
          {isEdit ? <p className="mt-1 text-sm text-slate-500">{formation.titre}</p> : null}
        </div>
        <Link className="btn-ghost" to="/formations"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link>
      </div>

      <form onSubmit={onSubmit} className="max-w-4xl space-y-6">
        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="document-text" /></span>Informations affichées à côté du formulaire</h2>
          <div className="space-y-5">
            <div>
              <label className="label" htmlFor="f-titre">Titre *</label>
              <input className="input" id="f-titre" name="titre" required maxLength={200} defaultValue={value('titre')} />
            </div>
            <div>
              <label className="label" htmlFor="f-intro">Introduction <span className="hint">(texte au-dessus du formulaire public)</span></label>
              <textarea className="input min-h-[96px]" id="f-intro" name="intro" defaultValue={value('intro')} />
            </div>
            <div>
              <label className="label" htmlFor="f-programme">Programme <span className="hint">(un point par ligne)</span></label>
              <textarea className="input min-h-[96px]" id="f-programme" name="programme" defaultValue={value('programme')} />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="f-lieu">Lieu</label>
                <div className="input-icon-wrap"><Icon name="map-pin" /><input className="input" id="f-lieu" name="lieu" maxLength={255} defaultValue={value('lieu')} /></div>
              </div>
              <div>
                <label className="label" htmlFor="f-prix">Prix (frais de participation)</label>
                <div className="input-icon-wrap"><Icon name="banknotes" /><input className="input" id="f-prix" type="number" name="prix" min="0" step="1" defaultValue={formation ? Number(formation.prix) : 25000} /></div>
              </div>
              <div>
                <label className="label" htmlFor="f-devise">Devise</label>
                <input className="input" id="f-devise" name="devise" maxLength={10} defaultValue={value('devise', 'XOF')} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="f-places">Places max <span className="hint">(vide = illimité)</span></label>
                <input className="input" id="f-places" type="number" name="places_max" min="1" defaultValue={value('places_max')} />
              </div>
              <div>
                <label className="label" htmlFor="f-contact">Téléphone de contact</label>
                <div className="input-icon-wrap"><Icon name="phone" /><input className="input" id="f-contact" name="contact_phone" maxLength={30} defaultValue={value('contact_phone', '+228 96 45 76 95')} /></div>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="sparkles" /></span>Affiche de la formation</h2>
          <div className="space-y-4">
            {isEdit && formation.affiche_path ? (
              <p className="text-sm text-slate-500">Affiche actuelle. Choisissez un nouveau fichier ci-dessous pour la remplacer (l&apos;ancienne sera supprimée).</p>
            ) : (
              <p className="text-sm text-slate-500">Aucune affiche pour le moment. Elle sera visible publiquement sur la page d&apos;inscription et l&apos;espace candidature.</p>
            )}
            <div>
              <label className="label" htmlFor="f-affiche">{isEdit && formation?.affiche_path ? "Remplacer l'affiche" : 'Ajouter une affiche'} <span className="hint">(JPEG, PNG ou WebP — 5 Mo max)</span></label>
              <input className="input" id="f-affiche" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={(e) => setAffiche(e.target.files?.[0] || null)} />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="calendar" /></span>Créneaux (dates et heures)</h2>
          <div className="space-y-3">
            {slots.map((slot, index) => (
              <div key={index} className="slot-row">
                <div>
                  <label className="label">Libellé</label>
                  <input className="input" maxLength={150} placeholder="Samedi 30 janvier 2027" value={slot.label || ''} onChange={(e) => setSlots((rows) => rows.map((row, i) => (i === index ? { ...row, label: e.target.value } : row)))} />
                </div>
                <div>
                  <label className="label">Début</label>
                  <input className="input" type="datetime-local" value={toLocalInput(slot.starts_at)} onChange={(e) => setSlots((rows) => rows.map((row, i) => (i === index ? { ...row, starts_at: e.target.value } : row)))} />
                </div>
                <div>
                  <label className="label">Fin</label>
                  <input className="input" type="datetime-local" value={toLocalInput(slot.ends_at)} onChange={(e) => setSlots((rows) => rows.map((row, i) => (i === index ? { ...row, ends_at: e.target.value } : row)))} />
                </div>
                <button type="button" className="btn-icon-danger mb-1" title="Retirer ce créneau" onClick={() => setSlots((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : [emptySlot]))}>
                  <Icon name="trash" className="h-4 w-4 pointer-events-none" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-ghost btn-sm mt-4" onClick={() => setSlots((rows) => [...rows, { ...emptySlot }])}><Icon name="plus" className="h-4 w-4" /> Ajouter un créneau</button>
        </div>

        <div className="card">
          <h2 className="card-title"><span className="card-title-icon"><Icon name="lock-open" /></span>Ouverture des inscriptions</h2>
          <div className="space-y-5">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-100/70">
              <input type="checkbox" className="checkbox" name="inscriptions_ouvertes" value="1" defaultChecked={Number(formation?.inscriptions_ouvertes || 0) === 1} />
              <span className="text-sm font-medium text-slate-700">Formulaire d&apos;inscription actif (visible sur le site)</span>
            </label>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="f-du">Ouvre automatiquement le <span className="hint">(optionnel)</span></label>
                <input className="input" id="f-du" type="datetime-local" name="ouverte_du" defaultValue={toLocalInput(formation?.ouverte_du)} />
              </div>
              <div>
                <label className="label" htmlFor="f-au">Ferme automatiquement le <span className="hint">(optionnel)</span></label>
                <input className="input" id="f-au" type="datetime-local" name="ouverte_au" defaultValue={toLocalInput(formation?.ouverte_au)} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="f-fermeture">Message affiché quand les inscriptions sont fermées</label>
              <textarea className="input min-h-[72px]" id="f-fermeture" name="message_fermeture" defaultValue={value('message_fermeture')} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> {isEdit ? 'Enregistrer' : 'Créer la formation'}</button>
          <Link className="btn-ghost" to="/formations">Annuler</Link>
        </div>
      </form>

      {isEdit && !formation.archived_at ? (
        <div className="mt-8 max-w-4xl">
          <div className="card">
            <h2 className="card-title"><span className="card-title-icon"><Icon name="megaphone" /></span>Annoncer la formation</h2>
            <p className="mb-4 text-sm text-slate-500">
              Envoie un e-mail d&apos;annonce de cette formation (affiche, dates, prix et bouton d&apos;inscription)
              aux anciens participants des autres formations et aux candidats aux offres d&apos;emploi
              ({pastParticipants} destinataire{pastParticipants > 1 ? 's' : ''} avec e-mail, dédupliqués).
              L&apos;envoi manuel ignore les interrupteurs d&apos;automatisation.
            </p>
            <button className="btn-secondary" type="button" disabled={pastParticipants === 0} onClick={async () => {
              if (!confirmAction(`Envoyer l'annonce de cette formation à ${pastParticipants} destinataire${pastParticipants > 1 ? 's' : ''} (anciens participants + candidats aux offres) ?`)) return;
              const res = await apiPost(`/api/admin/formations/${id}/announce`, {});
              flash.show('success', res.message);
            }}>
              <Icon name="megaphone" className="h-4 w-4" /> Annoncer par e-mail
            </button>
          </div>
        </div>
      ) : null}

      {isEdit ? (
        <div className="mt-8 max-w-4xl">
          <div className="card border border-red-100 !ring-red-100">
            <h2 className="card-title !text-red-600"><span className="card-title-icon !bg-red-50 !text-red-500"><Icon name="exclamation-triangle" /></span>Zone dangereuse</h2>
            <p className="mb-4 text-sm text-slate-500">La suppression est définitive et retire aussi les créneaux associés.</p>
            <button className="btn-danger" type="button" onClick={async () => {
              if (!confirmAction('Supprimer définitivement cette formation ?')) return;
              const res = await apiPost(`/api/admin/formations/${id}/delete`, {});
              flash.show('success', res.message);
              navigate('/formations');
            }}>
              <Icon name="trash" className="h-4 w-4" /> Supprimer la formation
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
