import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Filter, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../../components/Common/SearchInput';

const DOCUMENT_CATEGORIES = [
  { value: '', label: 'Toutes les catégories' },
  { value: 'ordonnance', label: 'Ordonnances' },
  { value: 'analyse', label: 'Analyses & Tests' },
  { value: 'imagerie', label: 'Imagerie' },
  { value: 'bilan', label: 'Bilans & Comptes-rendus' },
  { value: 'facture', label: 'Factures' },
  { value: 'autre', label: 'Autres documents' }
];

interface PatientDocument {
  _id: string;
  title?: string;
  category?: string;
  definition?: string;
  description?: string;
  fileName: string;
  filePath: string;
  uploadDate?: string;
}

const labelFromCategory = (category?: string) => {
  const match = DOCUMENT_CATEGORIES.find((cat) => cat.value === category);
  return match?.label || 'Document';
};

const buildDownloadUrl = (baseUrl: string, path: string) => {
  if (!path) return '#';
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl.replace(/\/$/, '')}${normalized}`;
};

export const PatientDocumentsPage: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const apiBaseUrl = apiClient.defaults.baseURL || '';

  useEffect(() => {
    if (!user?._id) return;

    const fetchDocuments = async () => {
      try {
        setLoading(true);
        const response = await apiClient.get(`documents/patient/${user._id}`, {
          params: category ? { category } : undefined
        });
        setDocuments(response.data || []);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de charger vos documents');
      } finally {
        setLoading(false);
      }
    };

    fetchDocuments();
  }, [apiClient, user?._id, category]);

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
      meta: labelFromCategory(doc.category)
    }));
  }, [filteredDocuments, search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearch(suggestion.label);
    focusSearchTarget(suggestion.id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-secondary-900">Mes documents médicaux</h1>
        <p className="text-secondary-500 text-sm">Téléchargez toutes vos ordonnances, examens et factures stockés par la clinique.</p>
      </div>

      <div className="bg-white p-4 rounded-lg border border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium text-secondary-700 mb-1 block">Catégorie</label>
          <div className="relative">
            <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg"
            >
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
            placeholder="Nom du document, commentaire, type..."
            ariaLabel="Rechercher un document"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div>
            <p className="font-semibold text-secondary-900">{filteredDocuments.length} document(s)</p>
            <p className="text-xs text-secondary-500">Vos fichiers sont conservés et peuvent être téléchargés à tout moment.</p>
          </div>
          <FileText className="w-5 h-5 text-secondary-500" />
        </div>

        {loading ? (
          <div className="p-6 text-center text-secondary-500">Chargement de vos documents...</div>
        ) : filteredDocuments.length === 0 ? (
          <div className="p-6 text-center text-secondary-500">
            {documents.length === 0
              ? 'Aucun document disponible.'
              : 'Aucun document ne correspond à votre recherche.'}
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filteredDocuments.map((document) => (
              <li key={document._id} data-search-id={document._id} className="px-4 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="font-semibold text-secondary-900">{document.title || document.fileName}</p>
                  <p className="text-sm text-secondary-500">{labelFromCategory(document.category)} • {document.uploadDate ? new Date(document.uploadDate).toLocaleDateString('fr-FR') : ''}</p>
                  {(document.definition || document.description) && (
                    <p className="flex items-start gap-1 text-xs text-secondary-500 mt-1">
                      <Info className="w-3 h-3 mt-0.5 text-secondary-400" />
                      <span>{document.definition || document.description}</span>
                    </p>
                  )}
                </div>
                <a
                  href={buildDownloadUrl(apiBaseUrl, document.filePath)}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center px-3 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default PatientDocumentsPage;
