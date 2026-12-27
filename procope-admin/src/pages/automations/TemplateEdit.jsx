import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../api/index.js';
import { useFlash } from '../../context/FlashContext.jsx';
import Icon from '../../components/Icon.jsx';

const CTA = {
  annonce: "Je m'inscris",
  offre: "Voir l'offre et postuler",
  offre_rappel: 'Postuler maintenant',
  offre_prolongee: "Voir l'offre et postuler",
  projet_publie: 'Voir le projet',
};

export default function TemplateEdit() {
  const { name } = useParams();
  const flash = useFlash();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const [data, setData] = useState(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [source, setSource] = useState('');

  useEffect(() => {
    apiGet(`/api/admin/automations/templates/${name}`).then((next) => {
      setData(next);
      setSource(next.body || '');
    });
  }, [name]);

  useEffect(() => {
    if (editorRef.current && data && !sourceMode) editorRef.current.innerHTML = data.body || '';
  }, [data, sourceMode]);

  if (!data) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title flex flex-wrap items-center gap-2 sm:gap-3">
            Modifier le modèle
            <span className="badge bg-slate-100 text-slate-500 ring-slate-200 font-mono text-sm">{name}</span>
            {data.isCustom ? <span className="badge bg-brand-orange/10 text-brand-orange ring-brand-orange/30">Personnalisé</span> : null}
          </h1>
          <p className="page-lead">{data.meta.label} — {data.meta.description}</p>
        </div>
        <div className="page-actions"><Link className="btn-ghost" to="/automations#templates"><Icon name="arrow-left" className="h-4 w-4" /> Retour</Link></div>
      </div>
      <form className="max-w-3xl space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const subject = new FormData(e.target).get('subject');
        const body = sourceMode ? source : (editorRef.current?.innerHTML || '');
        const res = await apiPost(`/api/admin/automations/templates/${name}`, { subject, body });
        flash.show('success', res.message);
        navigate('/automations#templates');
      }}>
        <div className="card">
          <label className="label" htmlFor="tpl-subject">Sujet de l&apos;e-mail</label>
          <input className="input" id="tpl-subject" name="subject" defaultValue={data.subject} />
        </div>
        <div className="card">
          <div className="mb-3 flex flex-wrap items-center gap-1 rounded-xl bg-slate-50 p-1.5 ring-1 ring-inset ring-slate-200">
            <button type="button" className="tpl-tool font-bold" onClick={() => document.execCommand('bold')}>G</button>
            <button type="button" className="tpl-tool italic" onClick={() => document.execCommand('italic')}>I</button>
            <button type="button" className="tpl-tool underline" onClick={() => document.execCommand('underline')}>S</button>
            <button type="button" className="tpl-tool" onClick={() => document.execCommand('insertUnorderedList')}>• Liste</button>
            <button type="button" className="tpl-tool" onClick={() => document.execCommand('insertOrderedList')}>1. Liste</button>
            <button type="button" className="tpl-tool" onClick={() => { const url = window.prompt('Adresse du lien :', 'https://'); if (url) document.execCommand('createLink', false, url); }}>Lien</button>
            <button type="button" className="tpl-tool" onClick={() => document.execCommand('removeFormat')}>Effacer le style</button>
          </div>
          <div className="rounded-xl bg-slate-200/70 p-3 sm:p-5">
            <div className="mx-auto max-w-[600px] overflow-hidden rounded-xl bg-white shadow-lg">
              <div className="relative select-none bg-brand-navy px-4 py-5 text-center sm:px-8">
                <span className="absolute right-2 top-2 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-white/70">Non modifiable</span>
                <img src="/logo.png" alt="Logo PROCOPE Afrique" className="mx-auto h-12 w-auto" />
                <div className="mt-2 text-lg font-bold tracking-widest"><span className="text-white">PROCOPE</span> <span className="text-brand-orange">AFRIQUE</span></div>
              </div>
              <div className="h-1.5 bg-brand-orange" />
              <div className="px-4 py-6 sm:px-8 sm:py-7">
                {CTA[name] ? <div className="mb-4 flex items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 py-8 text-xs text-slate-400">Affiche (ajoutée automatiquement si disponible)</div> : null}
                <div ref={editorRef} className={`tpl-editor ${sourceMode ? 'opacity-50' : ''}`} contentEditable={!sourceMode} />
                {CTA[name] ? <div className="mt-6 text-center"><span className="inline-block max-w-full rounded-xl bg-brand-orange px-6 py-3.5 text-base font-bold text-brand-navy opacity-80 sm:px-10">{CTA[name]}</span></div> : null}
              </div>
              <div className="border-t border-slate-100 bg-slate-50 px-4 py-5 sm:px-8">
                <p className="text-[13px] font-bold text-brand-navy">PROCOPE Afrique</p>
                <p className="mt-0.5 text-xs text-slate-500">Lomé, Togo · procopeafrique@gmail.com · +228 96 45 76 95</p>
              </div>
            </div>
          </div>
          {(data.variables || []).length ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {data.variables.map((variable) => (
                <button key={variable} type="button" className="rounded-full bg-brand-navy/5 px-3 py-1 font-mono text-xs text-brand-navy ring-1 ring-inset ring-brand-navy/15" onClick={() => document.execCommand('insertText', false, `{{${variable}}}`)}>{`{{${variable}}}`}</button>
              ))}
            </div>
          ) : null}
          {sourceMode ? <textarea className="input mt-4 font-mono text-xs" rows={12} value={source} onChange={(e) => setSource(e.target.value)} /> : null}
        </div>
        <div className="form-actions items-stretch sm:items-center">
          <button className="btn-primary" type="submit"><Icon name="check" className="h-5 w-5" /> Enregistrer</button>
          <Link className="btn-ghost" to="/automations#templates">Annuler</Link>
          <button type="button" className="min-h-[44px] text-xs text-slate-400 underline decoration-dotted sm:ml-auto" onClick={() => {
            if (!sourceMode) setSource(editorRef.current?.innerHTML || '');
            else if (editorRef.current) editorRef.current.innerHTML = source;
            setSourceMode((v) => !v);
          }}>{sourceMode ? 'Revenir au mode visuel' : 'Mode texte (avancé)'}</button>
        </div>
      </form>
    </>
  );
}
