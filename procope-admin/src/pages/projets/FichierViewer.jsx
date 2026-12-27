import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import Icon from '../../components/Icon.jsx';
import { downloadBlob } from '../../utils.js';

export default function FichierViewer() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  useEffect(() => {
    apiGet(`/api/admin/projets/depots/${id}/fichier`).then((data) => setApplication(data.application));
    apiDownload(`/api/admin/projets/depots/${id}/fichier/fichier`).then((file) => setFileUrl(URL.createObjectURL(file.blob)));
  }, [id]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  if (!application) return <p className="text-sm text-slate-500">Chargement…</p>;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="card-title-icon"><Icon name="paper-clip" /></span>
          <div>
            <h1 className="truncate text-xl font-bold text-brand-navy">{application.full_name} — Pitch deck</h1>
            <p className="truncate text-xs text-slate-400">{application.file_name || 'pitch.pdf'} — {application.project_name || application.call_title || 'Candidature spontanée'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={async () => { const file = await apiDownload(`/api/admin/projets/depots/${id}/fichier/fichier`, { download: 1 }); downloadBlob(file.blob, file.filename); }}><Icon name="download" className="h-4 w-4" /> Télécharger</button>
          <Link className="btn-secondary" to={`/projets/depots/${id}`}><Icon name="arrow-left" className="h-4 w-4" /> Retour au dépôt</Link>
        </div>
      </div>
      {fileUrl ? <iframe src={fileUrl} title="Pitch deck" className="h-[calc(100vh-13rem)] min-h-[24rem] w-full rounded-xl bg-slate-100 ring-1 ring-inset ring-slate-200" /> : null}
    </>
  );
}
