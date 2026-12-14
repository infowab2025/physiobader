import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Filter,
  FolderPlus,
  Info,
  RefreshCcw,
  Trash2,
  UploadCloud
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

interface PatientSummary {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
}

interface UploadedBy {
  firstName: string;
  lastName: string;
  role?: string;
}

interface PatientDocument {
  _id: string;
  title?: string;
  category?: string;
  definition?: string;
  description?: string;
  fileName: string;
  fileType: string;
  filePath: string;
  uploadDate: string;
  createdAt?: string;
  uploadedBy?: UploadedBy;
}

const DOCUMENT_CATEGORIES = [
  { value: 'ordonnance', label: 'Ordonnance', helper: 'Prescriptions et documents signés par les médecins.' },
  { value: 'analyse', label: 'Analyses & Examens', helper: 'Résultats d’analyses, bilans sanguins et tests cliniques.' },
  { value: 'imagerie', label: 'Imagerie', helper: 'Radios, IRM, scanners et clichés médicaux.' },
  { value: 'bilan', label: 'Bilan / Compte-rendu', helper: 'Comptes-rendus de séances, évaluations et suivis.' },
  { value: 'facture', label: 'Facture & Paiement', helper: 'Justificatifs de paiement, devis et factures signées.' },
  { value: 'autre', label: 'Autre', helper: 'Tout document additionnel lié au patient.' }
];

const categoryLabel = (value?: string) => DOCUMENT_CATEGORIES.find((cat) => cat.value === value)?.label || 'Document';
const categoryDefinition = (value?: string) => DOCUMENT_CATEGORIES.find((cat) => cat.value === value)?.helper;

const buildDownloadUrl = (baseUrl: string, path: string) => {
  if (!path) return '#';
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl.replace(/\/$/, '')}${normalized}`;
};

export const OrdonnanceRequests: React.FC = () => {
  const { apiClient } = useAuth();
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [definition, setDefinition] = useState('');
  const [description, setDescription] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('ordonnance');

  const apiBaseUrl = apiClient.defaults.baseURL || '';

  useEffect(() => {
    const loadPatients = async () => {
      try {
        setLoadingPatients(true);
        const response = await apiClient.get('users/role/patient');
        const list: PatientSummary[] = response.data?.data || [];
        setPatients(list);
        if (list.length > 0) {
          setSelectedPatientId(list[0]._id);
        }
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de charger les patients');
      } finally {
        setLoadingPatients(false);
      }
    };

    loadPatients();
  }, [apiClient]);

  useEffect(() => {
    const loadDocuments = async () => {
      if (!selectedPatientId) {
        setDocuments([]);
        return;
      }
      try {
        setLoadingDocuments(true);
        const response = await apiClient.get(`documents/patient/${selectedPatientId}`, {
          params: categoryFilter ? { category: categoryFilter } : undefined
        });
        setDocuments(response.data || []);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de charger les documents');
      } finally {
        setLoadingDocuments(false);
      }
    };

    loadDocuments();
  }, [apiClient, selectedPatientId, categoryFilter]);

  const filteredDocuments = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim();
    if (!normalizedSearch) return documents;
    return documents.filter((doc) => (
      doc.title?.toLowerCase().includes(normalizedSearch) ||
      doc.description?.toLowerCase().includes(normalizedSearch) ||
      doc.fileName.toLowerCase().includes(normalizedSearch)
    ));
  }, [documents, search]);

  const documentSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!search.trim()) return [];
    return filteredDocuments.slice(0, 8).map((doc) => ({
      id: doc._id,
      label: doc.title || doc.fileName,
      description: doc.description || doc.fileName,
      meta: categoryLabel(doc.category)
    }));
  }, [filteredDocuments, search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearch(suggestion.label);
    focusSearchTarget(suggestion.id);
  };

  const selectedPatient = patients.find((patient) => patient._id === selectedPatientId);
  const patientName = selectedPatient ? `${selectedPatient.firstName} ${selectedPatient.lastName}` : 'Aucun patient sélectionné';

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedPatientId) {
      toast.error('Sélectionnez un patient avant de charger un document');
      return;
    }
    if (!file) {
      toast.error('Choisissez un fichier (PDF ou image)');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('patientId', selectedPatientId);
      formData.append('document', file);
      formData.append('category', category);
      if (title) formData.append('title', title);
      if (description) formData.append('description', description);
      if (definition) formData.append('definition', definition);

      await apiClient.post('documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success('Document ajouté au dossier patient');
      setFile(null);
      setTitle('');
      setDescription('');
      setDefinition('');
      setCategory('ordonnance');
      setCategoryFilter('');
      // Reload
      const response = await apiClient.get(`documents/patient/${selectedPatientId}`);
      setDocuments(response.data || []);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Échec du chargement du document');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (documentId: string) => {
    if (!window.confirm('Supprimer ce document ?')) return;
    try {
      await apiClient.delete(`documents/${documentId}`);
      setDocuments((prev) => prev.filter((doc) => doc._id !== documentId));
      toast.success('Document supprimé du casier');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de supprimer ce document');
    }
  };

  const totalByCategory = useMemo(() => {
    return documents.reduce<Record<string, number>>((acc, doc) => {
      const key = doc.category || 'autre';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }, [documents]);

  const refreshDocuments = async () => {
    if (!selectedPatientId) return;
    setCategoryFilter('');
    setSearch('');
    try {
      setLoadingDocuments(true);
      const response = await apiClient.get(`documents/patient/${selectedPatientId}`);
      setDocuments(response.data || []);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible d\'actualiser les documents');
    } finally {
      setLoadingDocuments(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Casier documentaire patient</h1>
          <p className="text-secondary-500 text-sm">Centralisez ordonnances, imageries et documents patients (PDF / images).</p>
        </div>
        <button
          onClick={refreshDocuments}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
        >
          <RefreshCcw className={`w-4 h-4 ${loadingDocuments ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Documents enregistrés</p>
          <p className="text-2xl font-semibold mt-1">{documents.length}</p>
          {selectedPatient && (
            <p className="text-xs text-secondary-500 mt-1">{selectedPatient.firstName} {selectedPatient.lastName}</p>
          )}
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Catégories actives</p>
          <div className="flex flex-wrap gap-2 mt-2 text-xs">
            {DOCUMENT_CATEGORIES.map((cat) => (
              <span key={cat.value} className="px-2 py-0.5 rounded-full bg-secondary-50 text-secondary-700">
                {cat.label}: {totalByCategory[cat.value] || 0}
              </span>
            ))}
          </div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Format accepté</p>
          <p className="text-secondary-900 font-medium mt-1">PDF, JPG, PNG (10 Mo)</p>
          <p className="text-xs text-secondary-500 mt-1">Stockage sécurisé et téléchargeable par le patient.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700 mb-1 block">Patient</label>
                <select
                  value={selectedPatientId}
                  onChange={(event) => setSelectedPatientId(event.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  disabled={loadingPatients}
                >
                  {patients.map((patient) => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700 mb-1 block">Catégorie</label>
                <div className="relative">
                  <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">Toutes</option>
                    {DOCUMENT_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="text-sm font-medium text-secondary-700 mb-1 block">Recherche</label>
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  suggestions={documentSuggestions}
                  onSelect={handleSelectSuggestion}
                  placeholder="Nom du document, description..."
                  ariaLabel="Rechercher un document"
                />
              </div>
            </div>
          </div>

          <div className="bg-primary-50 border border-primary-100 text-primary-800 rounded-lg px-4 py-3 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Dossier de {patientName}</p>
              {selectedPatient && (
                <span className="text-xs text-primary-600">{documents.length} document(s)</span>
              )}
            </div>
            {selectedPatient ? (
              <p className="text-xs">
                {selectedPatient?.email || 'Email indisponible'}
                {selectedPatient.phone ? ` • ${selectedPatient.phone}` : ''}
              </p>
            ) : (
              <p className="text-xs">Veuillez sélectionner un patient pour gérer ses documents.</p>
            )}
          </div>

          <div className="bg-white rounded-lg border border-gray-200">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <div>
                <p className="font-semibold text-secondary-900">Documents disponibles</p>
                <p className="text-xs text-secondary-500">Téléchargez ou supprimez les fichiers associés à {selectedPatient ? patientName : 'vos patients'}.</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-secondary-500">
                  {filteredDocuments.length} / {documents.length} document(s)
                </span>
                <FileText className="w-5 h-5 text-secondary-500" />
              </div>
            </div>

            {loadingDocuments ? (
              <div className="p-6 text-center text-secondary-500">Chargement des documents...</div>
            ) : !selectedPatientId ? (
              <div className="p-6 text-center text-secondary-500">Sélectionnez un patient pour afficher ses documents.</div>
            ) : filteredDocuments.length === 0 ? (
              <div className="p-6 text-center text-secondary-500">
                {documents.length === 0
                  ? 'Aucun document pour le moment.'
                  : 'Aucun document ne correspond à votre recherche.'}
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {filteredDocuments.map((document) => (
                  <li key={document._id} data-search-id={document._id} className="px-4 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-secondary-50 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-secondary-500" />
                        </div>
                        <div>
                          <p className="font-semibold text-secondary-900">{document.title || document.fileName}</p>
                          <p className="text-xs text-secondary-500">{categoryLabel(document.category)} • {new Date(document.uploadDate || document.createdAt || '').toLocaleDateString('fr-FR')}</p>
                          {document.description && (
                            <p className="text-sm text-secondary-600 mt-1">{document.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 pl-12 text-xs text-secondary-500 space-y-1">
                        {(document.definition || categoryDefinition(document.category)) && (
                          <p className="flex items-start gap-1">
                            <Info className="w-3 h-3 mt-0.5 text-secondary-400" />
                            <span>{document.definition || categoryDefinition(document.category)}</span>
                          </p>
                        )}
                        {document.uploadedBy && (
                          <p>Ajouté par {document.uploadedBy.firstName} {document.uploadedBy.lastName}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={buildDownloadUrl(apiBaseUrl, document.filePath)}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center px-3 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Télécharger
                      </a>
                      <button
                        onClick={() => handleDelete(document._id)}
                        className="inline-flex items-center px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Supprimer
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <FolderPlus className="w-5 h-5 text-primary-500" />
            <h2 className="text-lg font-semibold text-secondary-900">Ajouter un document</h2>
          </div>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Titre du document</label>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ordonnance Dr. Dubois"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Catégorie</label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Définition</label>
              <textarea
                value={definition}
                onChange={(event) => setDefinition(event.target.value)}
                rows={2}
                placeholder="Par exemple : ordonnance signée pour 12 séances"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Description</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={2}
                placeholder="Notes complémentaires visibles par les équipes et le patient"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Fichier (PDF / Image)</label>
              <label className="w-full border-2 border-dashed border-gray-300 rounded-lg px-3 py-6 flex flex-col items-center justify-center text-secondary-500 cursor-pointer hover:border-primary-300">
                <UploadCloud className="w-6 h-6 mb-2 text-primary-500" />
                <span>{file ? file.name : 'Cliquer pour choisir un fichier'}</span>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(event) => {
                  const selected = event.target.files?.[0];
                  if (selected) setFile(selected);
                }} />
              </label>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="w-full inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {uploading ? 'Chargement...' : 'Ajouter au dossier'}
            </button>
          </form>

          <div className="mt-6 bg-primary-50 rounded-lg p-3 text-xs text-primary-700">
            <p className="font-semibold mb-1">Rappel RGPD</p>
            <p>Les documents sont visibles par l\'équipe autorisée et par le patient depuis son espace sécurisé.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
