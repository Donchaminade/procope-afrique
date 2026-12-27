import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiDownload, apiGet } from '../../api/index.js';
import Icon from '../../components/Icon.jsx';
import { downloadBlob } from '../../utils.js';

export default function CvViewer() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [fileUrl, setFileUrl] = useState('');

  useEffect(() => {
    apiGet(`/api/admin/emplois/candidatures/${id}/cv`).then((data) => setApplication(data.application));
    apiDownload(`/api/admin/emplois/candidatures/${id}/cv/fichier`).then((file) => setFileUrl(URL.createObjectURL(file.blob)));
  }, [id]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  if (!application) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="card-title-icon"><Icon name="paper-clip" /></span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-brand-navy">{application.full_name} — CV</h1>
            <p className="truncate text-xs text-slate-400">{application.cv_name || 'CV.pdf'} — Offre : {application.offer_title}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-ghost" onClick={async () => { const file = await apiDownload(`/api/admin/emplois/candidatures/${id}/cv/fichier`, { download: 1 }, application.cv_name || 'cv.pdf'); downloadBlob(file.blob, file.filename); }}><Icon name="download" className="h-4 w-4" /> Télécharger</button>
          <Link className="btn-secondary" to={`/emplois/candidatures/${id}`}><Icon name="arrow-left" className="h-4 w-4" /> Retour à la candidature</Link>
        </div>
      </div>
      {fileUrl ? <iframe src={fileUrl} title={`CV de ${application.full_name}`} className="h-[calc(100vh-13rem)] min-h-[24rem] w-full rounded-xl bg-slate-100 ring-1 ring-inset ring-slate-200" /> : null}
    </>
  );
}
