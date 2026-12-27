import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { FlashProvider } from './context/FlashContext.jsx';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import FormationsIndex from './pages/formations/Index.jsx';
import FormationForm from './pages/formations/Form.jsx';
import InscriptionsIndex from './pages/inscriptions/Index.jsx';
import InscriptionShow from './pages/inscriptions/Show.jsx';
import PaiementsIndex from './pages/paiements/Index.jsx';
import PricingIndex from './pages/pricing/Index.jsx';
import PricingForm from './pages/pricing/Form.jsx';
import GaleriesIndex from './pages/galeries/Index.jsx';
import GalerieForm from './pages/galeries/Form.jsx';
import EmploisIndex from './pages/emplois/Index.jsx';
import EmploiForm from './pages/emplois/Form.jsx';
import Candidatures from './pages/emplois/Candidatures.jsx';
import CandidaturesAll from './pages/emplois/CandidaturesAll.jsx';
import CandidatureShow from './pages/emplois/CandidatureShow.jsx';
import CvViewer from './pages/emplois/CvViewer.jsx';
import ProjetsIndex from './pages/projets/Index.jsx';
import ProjetForm from './pages/projets/Form.jsx';
import Depots from './pages/projets/Depots.jsx';
import DepotShow from './pages/projets/DepotShow.jsx';
import FichierViewer from './pages/projets/FichierViewer.jsx';
import AppelsIndex from './pages/appels/Index.jsx';
import AppelForm from './pages/appels/Form.jsx';
import TemoignagesIndex from './pages/temoignages/Index.jsx';
import TemoignageForm from './pages/temoignages/Form.jsx';
import TemoignageShow from './pages/temoignages/Show.jsx';
import MessagesIndex from './pages/messages/Index.jsx';
import MessageShow from './pages/messages/Show.jsx';
import ArchivesIndex from './pages/archives/Index.jsx';
import ArchiveShow from './pages/archives/Show.jsx';
import ArchiveEmploiShow from './pages/archives/EmploiShow.jsx';
import ArchiveProjetShow from './pages/archives/ProjetShow.jsx';
import AutomationsIndex from './pages/automations/Index.jsx';
import TemplateEdit from './pages/automations/TemplateEdit.jsx';
import Surveillance from './pages/Surveillance.jsx';
import Settings from './pages/Settings.jsx';
import UsersIndex from './pages/users/Index.jsx';
import UserForm from './pages/users/Form.jsx';

export default function App() {
  return (
    <FlashProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/formations" element={<FormationsIndex />} />
              <Route path="/formations/create" element={<FormationForm />} />
              <Route path="/formations/:id/edit" element={<FormationForm />} />
              <Route path="/galeries" element={<GaleriesIndex />} />
              <Route path="/galeries/create" element={<GalerieForm />} />
              <Route path="/galeries/:id/edit" element={<GalerieForm />} />
              <Route path="/archives" element={<ArchivesIndex />} />
              <Route path="/archives/emplois/:id" element={<ArchiveEmploiShow />} />
              <Route path="/archives/projets/:id" element={<ArchiveProjetShow />} />
              <Route path="/archives/:id" element={<ArchiveShow />} />
              <Route path="/inscriptions" element={<InscriptionsIndex />} />
              <Route path="/inscriptions/:id" element={<InscriptionShow />} />
              <Route path="/paiements" element={<PaiementsIndex />} />
              <Route path="/messages" element={<MessagesIndex />} />
              <Route path="/messages/:id" element={<MessageShow />} />
              <Route path="/temoignages" element={<TemoignagesIndex />} />
              <Route path="/temoignages/create" element={<TemoignageForm />} />
              <Route path="/temoignages/:id" element={<TemoignageShow />} />
              <Route path="/temoignages/:id/edit" element={<TemoignageForm />} />
              <Route element={<RequireAuth minimum="admin" />}>
                <Route path="/emplois" element={<EmploisIndex />} />
                <Route path="/emplois/create" element={<EmploiForm />} />
                <Route path="/emplois/candidatures" element={<CandidaturesAll />} />
                <Route path="/emplois/candidatures/:id" element={<CandidatureShow />} />
                <Route path="/emplois/candidatures/:id/cv" element={<CvViewer />} />
                <Route path="/emplois/:id/edit" element={<EmploiForm />} />
                <Route path="/emplois/:id/candidatures" element={<Candidatures />} />
                <Route path="/appels" element={<AppelsIndex />} />
                <Route path="/appels/create" element={<AppelForm />} />
                <Route path="/appels/:id/edit" element={<AppelForm />} />
                <Route path="/projets" element={<ProjetsIndex />} />
                <Route path="/projets/create" element={<ProjetForm />} />
                <Route path="/projets/depots" element={<Depots />} />
                <Route path="/projets/depots/:id" element={<DepotShow />} />
                <Route path="/projets/depots/:id/fichier" element={<FichierViewer />} />
                <Route path="/projets/:id/edit" element={<ProjetForm />} />
                <Route path="/automations" element={<AutomationsIndex />} />
                <Route path="/automations/templates/:name/edit" element={<TemplateEdit />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/pricing" element={<PricingIndex />} />
                <Route path="/pricing/create" element={<PricingForm />} />
                <Route path="/pricing/:id/edit" element={<PricingForm />} />
              </Route>
              <Route element={<RequireAuth minimum="super_admin" />}>
                <Route path="/users" element={<UsersIndex />} />
                <Route path="/users/create" element={<UserForm />} />
                <Route path="/users/:id/edit" element={<UserForm />} />
                <Route path="/surveillance" element={<Surveillance />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </FlashProvider>
  );
}
