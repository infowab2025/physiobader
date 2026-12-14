import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Plus,
  Edit,
  Trash2,
  Download,
  UserCheck,
  Phone,
  Mail,
  Percent,
  X
} from 'lucide-react';
import { ApiResponse, useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { normalizePhoneForApi } from '../../utils/phone';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

interface Kine {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  specialization?: string;
  commissionRate?: number;
  isAvailable?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const KineManagement: React.FC = () => {
  const { apiClient } = useAuth();
  const [kines, setKines] = useState<Kine[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingKine, setEditingKine] = useState<Kine | null>(null);

  useEffect(() => {
    fetchKines();
  }, []);

  const fetchKines = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<ApiResponse<Kine[]>>('kines');
      if (response.data.success) {
        setKines(response.data.data);
      } else {
        toast.error(response.data.error || 'Erreur lors du chargement des kinés');
      }
    } catch (error) {
      toast.error('Erreur lors du chargement des kinés');
    } finally {
      setLoading(false);
    }
  };

  const filteredKines = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return kines;
    return kines.filter((kine) =>
      `${kine.firstName} ${kine.lastName} ${kine?.email || ''} ${kine.specialization || ''}`
        .toLowerCase()
        .includes(term)
    );
  }, [kines, searchTerm]);

  const kineSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredKines.slice(0, 8).map((kine) => ({
      id: kine._id,
      label: `${kine.firstName} ${kine.lastName}`,
      description: kine.email,
      meta: kine.specialization || undefined
    }));
  }, [filteredKines, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    const kine = kines.find((item) => item._id === suggestion.id);
    if (kine) {
      setEditingKine(kine);
    }
    focusSearchTarget(suggestion.id);
  };

  const exportKinesCsv = () => {
    downloadCsv<Kine>(csvFilename('kines'), [
      { header: 'Nom complet', accessor: (kine) => `${kine.firstName} ${kine.lastName}` },
      { header: 'Email', accessor: (kine) => kine.email },
      { header: 'Téléphone', accessor: (kine) => kine.phone || '' },
      { header: 'Spécialisation', accessor: (kine) => kine.specialization || '' },
      { header: 'Commission (%)', accessor: (kine) => kine.commissionRate ?? '' },
      { header: 'Disponible', accessor: (kine) => (kine.isAvailable ? 'Oui' : 'Non') },
      {
        header: 'Créé le',
        accessor: (kine) =>
          kine.createdAt ? new Date(kine.createdAt).toLocaleDateString('fr-FR') : ''
      }
    ], filteredKines);

    toast.success(`${filteredKines.length} kiné(s) exporté(s)`);
  };

  const handleCreateKine = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries()) as Record<string, string>;
    const password = (formData.get('password') as string || '').trim();
    const confirmPassword = (formData.get('confirmPassword') as string || '').trim();
    if (!password) {
      toast.error('Le mot de passe est requis');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }
    payload.password = password;
    delete payload.confirmPassword;
    const phone = normalizePhoneForApi(payload.phone as string | undefined);
    if (phone) {
      payload.phone = phone;
    } else {
      delete payload.phone;
    }
    payload.commissionRate = payload.commissionRate ? String(Number(payload.commissionRate)) : '0';
    const isAvailable = formData.get('isAvailable') === 'on';
    try {
      const response = await apiClient.post<ApiResponse<Kine>>('kines', {
        ...payload,
        commissionRate: Number(payload.commissionRate || 0),
        isAvailable
      });
      if (response.data.success) {
        toast.success('Kinésithérapeute créé avec succès');
        setShowCreateModal(false);
        form.reset();
        fetchKines();
      } else {
        toast.error(response.data.error || 'Erreur lors de la création');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erreur lors de la création');
    }
  };

  const handleUpdateKine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKine) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries()) as Record<string, string>;
    const phone = normalizePhoneForApi(data.phone as string | undefined);
    if (phone) {
      data.phone = phone;
    } else {
      data.phone = '';
    }
    data.commissionRate = data.commissionRate ? String(Number(data.commissionRate)) : '';
    const isAvailable = formData.get('isAvailable') === 'on';
    const newPassword = data.newPassword?.trim();
    delete data.newPassword;

    try {
      const response = await apiClient.put<ApiResponse<Kine>>(`kines/${editingKine._id}`, {
        ...data,
        commissionRate: data.commissionRate === '' ? undefined : Number(data.commissionRate),
        isAvailable,
        ...(newPassword ? { password: newPassword } : {}),
      });
      if (response.data.success) {
        toast.success('Kinésithérapeute mis à jour avec succès');
        setEditingKine(null);
        fetchKines();
      } else {
        toast.error(response.data.error || 'Erreur lors de la mise à jour');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erreur lors de la mise à jour');
    }
  };

  const handleDeleteKine = async (kineId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce kinésithérapeute ?')) {
      try {
        const response = await apiClient.delete<ApiResponse<any>>(`kines/${kineId}`);
        if (response.data.success) {
          toast.success('Kinésithérapeute supprimé avec succès');
          fetchKines();
        } else {
          toast.error(response.data.error || 'Erreur lors de la suppression');
        }
      } catch (error: any) {
        toast.error(error.response?.data?.error || 'Erreur lors de la suppression');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Kinésithérapeutes</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportKinesCsv}
            className="flex items-center space-x-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau Kiné</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="relative">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            suggestions={kineSuggestions}
            onSelect={handleSelectSuggestion}
            placeholder="Rechercher un kiné..."
            ariaLabel="Rechercher un kinésithérapeute"
          />
        </div>
      </div>

      {/* Kines Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">Chargement...</div>
        ) : filteredKines.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">Aucun kinésithérapeute trouvé</div>
        ) : (
          filteredKines.map((kine) => (
            <div key={kine._id} data-search-id={kine._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow flex flex-col">
              <div className="flex-grow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                      <Users className="w-6 h-6 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-secondary-900">{kine.firstName} {kine.lastName}</h3>
                      {kine.specialization && <p className="text-sm text-secondary-500">{kine.specialization}</p>}
                    </div>
                  </div>
                  <div className="flex items-center space-x-1">
                    {kine.isAvailable ? <UserCheck className="w-4 h-4 text-green-500" /> : <X className="w-4 h-4 text-red-500" />}
                  </div>
                </div>
                
                <div className="space-y-2 mb-4">
                  <div className="flex items-center text-sm text-secondary-600">
                    <Mail className="w-4 h-4 mr-2" />
                    {kine?.email || ''}
                  </div>
                  {kine.phone && (
                    <div className="flex items-center text-sm text-secondary-600">
                      <Phone className="w-4 h-4 mr-2" />
                      {kine.phone}
                    </div>
                  )}
                  {kine.commissionRate !== undefined && (
                    <div className="flex items-center text-sm text-secondary-600">
                      <Percent className="w-4 h-4 mr-2" />
                      Taux de commission: {kine.commissionRate}%
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2 mt-auto">
                <button
                  onClick={() => setEditingKine(kine)}
                  className="flex-1 flex items-center justify-center space-x-1 bg-primary-50 text-primary-600 py-2 rounded-lg hover:bg-primary-100 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
                <button
                  onClick={() => handleDeleteKine(kine._id)}
                  className="flex items-center justify-center bg-red-50 text-red-600 p-2 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create/Edit Kine Modals */}
      {(showCreateModal || editingKine) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              {editingKine ? 'Modifier le kinésithérapeute' : 'Ajouter un nouveau kinésithérapeute'}
            </h2>
            <form onSubmit={editingKine ? handleUpdateKine : handleCreateKine} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Prénom</label>
                <input type="text" defaultValue={editingKine?.firstName} name="firstName" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
                <input type="text" defaultValue={editingKine?.lastName} name="lastName" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" defaultValue={editingKine?.email} name="email" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
              </div>
              {!editingKine && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mot de passe</label>
                  <input type="password" name="password" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                </div>
              )}
              {!editingKine && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Confirmer le mot de passe</label>
                  <input type="password" name="confirmPassword" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                </div>
              )}
              {editingKine && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nouveau mot de passe (optionnel)</label>
                  <input
                    type="password"
                    name="newPassword"
                    minLength={8}
                    placeholder="Saisir pour réinitialiser"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                <input type="tel" defaultValue={editingKine?.phone} name="phone" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Spécialisation</label>
                <input type="text" defaultValue={editingKine?.specialization} name="specialization" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Taux de commission (%)</label>
                <input type="number" defaultValue={editingKine?.commissionRate} name="commissionRate" className="w-full px-3 py-2 border border-gray-300 rounded-lg" min="0" max="100" />
              </div>
              <div className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked={editingKine?.isAvailable ?? true} name="isAvailable" className="h-4 w-4 text-primary-600 border-gray-300 rounded" />
                <label className="text-sm font-medium text-gray-700">Disponible</label>
              </div>
              <div className="flex space-x-3 pt-4">
                <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">{editingKine ? 'Enregistrer' : 'Créer'}</button>
                <button type="button" onClick={() => { setShowCreateModal(false); setEditingKine(null); }} className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400">Annuler</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
