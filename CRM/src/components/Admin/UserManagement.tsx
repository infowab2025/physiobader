import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Plus, 
  Download, 
  Edit, 
  Trash2, 
  UserCheck, 
  Mail,
  Phone,
  Calendar,
  Filter
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { normalizePhoneForApi } from '../../utils/phone';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { Pagination, SortableTh } from '../Common/TableControls';
import { csvFilename, downloadCsv } from '../../utils/csv';
import { SortState, toggleSort } from '../../utils/table';

interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'admin' | 'kine' | 'patient' | 'doctor';
  phone?: string;
  specialization?: string;
  commissionRate?: number;
  rppsNumber?: string;
  isActive: boolean;
  createdAt: string;
}

interface UserManagementProps {
  initialRoleFilter?: string;
}

export const UserManagement: React.FC<UserManagementProps> = ({ initialRoleFilter = '' }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter);
  const [sort, setSort] = useState<SortState | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'patient' as 'admin' | 'kine' | 'patient' | 'doctor',
    phone: '',
    specialization: '',
    commissionRate: 10,
    rppsNumber: ''
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-800';
      case 'kine': return 'bg-blue-100 text-blue-800';
      case 'patient': return 'bg-green-100 text-green-800';
      case 'doctor': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return 'Administrateur';
      case 'kine': return 'Kinésithérapeute';
      case 'patient': return 'Patient';
      case 'doctor': return 'Médecin';
      default: return role;
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentPage, searchTerm, roleFilter, sort]);

  const buildUserParams = (limit: number) => {
    const params = new URLSearchParams({
      page: currentPage.toString(),
      limit: limit.toString()
    });

    if (searchTerm) params.append('search', searchTerm);
    if (roleFilter) params.append('role', roleFilter);
    if (sort) {
      params.append('sort', sort.key);
      params.append('order', sort.direction);
    }

    return params;
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get(`users?${buildUserParams(10)}`);
      setUsers(response.data.users || []);
      setTotalPages(response.data.totalPages || 1);
    } catch (error) {
      toast.error('Erreur lors du chargement des utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const userSuggestions = useMemo<SearchSuggestion[]>(() => {
    const term = searchInput.trim().toLowerCase();
    if (!term) return [];
    return users
      .filter((user) =>
        `${user.firstName} ${user.lastName} ${user?.email || ''}`.toLowerCase().includes(term)
      )
      .slice(0, 8)
      .map((user) => ({
        id: user._id,
        label: `${user.firstName} ${user.lastName}`,
        description: user.email,
        meta: getRoleLabel(user.role)
      }));
  }, [users, searchInput]);

  const handleSort = (key: string) => {
    setSort((current) => toggleSort(current, key));
    setCurrentPage(1);
  };

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    setCurrentPage(1);
    focusSearchTarget(suggestion.id);
  };

  const exportUsersCsv = async () => {
    try {
      const params = new URLSearchParams({ page: '1', limit: '1000' });
      if (searchTerm) params.append('search', searchTerm);
      if (roleFilter) params.append('role', roleFilter);
      if (sort) {
        params.append('sort', sort.key);
        params.append('order', sort.direction);
      }
      const response = await apiClient.get(`users?${params}`);
      const rows: User[] = response.data.users || [];

      downloadCsv<User>(csvFilename('utilisateurs'), [
        { header: 'Nom complet', accessor: (user) => `${user.firstName} ${user.lastName}` },
        { header: 'Email', accessor: (user) => user.email },
        { header: 'Téléphone', accessor: (user) => user.phone || '' },
        { header: 'Rôle', accessor: (user) => getRoleLabel(user.role) },
        { header: 'Statut', accessor: (user) => (user.isActive ? 'Actif' : 'Inactif') },
        { header: 'Spécialisation', accessor: (user) => user.specialization || '' },
        {
          header: 'Créé le',
          accessor: (user) => new Date(user.createdAt).toLocaleDateString('fr-FR')
        }
      ], rows);

      toast.success(`${rows.length} utilisateur(s) exporté(s)`);
    } catch {
      toast.error("Erreur lors de l'export CSV");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...newUser } as typeof newUser & { phone?: string };
      const phone = normalizePhoneForApi(newUser.phone);
      if (phone) {
        payload.phone = phone;
      } else {
        delete payload.phone;
      }

      await apiClient.post('auth/register', payload);
      toast.success('Utilisateur créé avec succès');
      setShowCreateModal(false);
      setNewUser({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        role: 'patient',
        phone: '',
        specialization: '',
        commissionRate: 10,
        rppsNumber: ''
      });
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
    }
  };

  const handleUpdateUser = async (userId: string, updates: Partial<User>) => {
    try {
      const payload: Partial<User> = { ...updates };
      if (updates.phone !== undefined) {
        const phone = normalizePhoneForApi(updates.phone);
        payload.phone = phone || '';
      }

      await apiClient.put(`users/${userId}`, payload);
      toast.success('Utilisateur mis à jour');
      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) return;
    
    try {
      await apiClient.delete(`users/${userId}`);
      toast.success('Utilisateur supprimé');
      fetchUsers();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">
          {initialRoleFilter ? `Gestion des ${getRoleLabel(initialRoleFilter)}s` : 'Gestion des Utilisateurs'}
        </h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportUsersCsv}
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
            <span>Nouvel utilisateur</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onDebouncedChange={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            suggestions={userSuggestions}
            onSelect={handleSelectSuggestion}
            placeholder="Rechercher par nom ou email..."
            ariaLabel="Rechercher un utilisateur"
          />
          
          {!initialRoleFilter && (
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Tous les rôles</option>
                <option value="admin">Administrateur</option>
                <option value="kine">Kinésithérapeute</option>
                <option value="patient">Patient</option>
                <option value="doctor">Médecin</option>
              </select>
            </div>
          )}
          
          <button
            onClick={fetchUsers}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Actualiser
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortableTh
                  label="Utilisateur"
                  sortKey="lastName"
                  active={sort?.key === 'lastName'}
                  direction={sort?.direction}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Rôle"
                  sortKey="role"
                  active={sort?.key === 'role'}
                  direction={sort?.direction}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Contact"
                  sortKey="email"
                  active={sort?.key === 'email'}
                  direction={sort?.direction}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Statut"
                  sortKey="isActive"
                  active={sort?.key === 'isActive'}
                  direction={sort?.direction}
                  onSort={handleSort}
                />
                <SortableTh label="Actions" />
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                    Aucun utilisateur trouvé
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user._id} data-search-id={user._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <span className="text-primary-600 font-medium">
                            {user.firstName ? user.firstName[0] : ''}{user.lastName ? user.lastName[0] : ''}
                          </span>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {user.firstName} {user.lastName}
                          </div>
                          <div className="text-sm text-gray-500">{user?.email || ''}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(user.role)}`}>
                        {getRoleLabel(user.role)}
                      </span>
                      {user.specialization && (
                        <div className="text-xs text-gray-500 mt-1">{user.specialization}</div>
                      )}
                      {user.rppsNumber && (
                        <div className="text-xs text-gray-500 mt-1">RPPS: {user.rppsNumber}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center space-x-2">
                        <Mail className="w-4 h-4" />
                        <span>{user?.email || ''}</span>
                      </div>
                      {user.phone && (
                        <div className="flex items-center space-x-2 mt-1">
                          <Phone className="w-4 h-4" />
                          <span>{user.phone}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        user.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {user.isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="text-primary-600 hover:text-primary-900"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user._id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Create User Modal */}
      {showCreateModal && newUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Créer un nouvel utilisateur</h2>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Prénom"
                  value={newUser.firstName}
                  onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
                <input
                  type="text"
                  placeholder="Nom"
                  value={newUser.lastName}
                  onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>
              
              <input
                type="email"
                placeholder="Email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />
              
              <input
                type="password"
                placeholder="Mot de passe"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />
              
              <input
                type="tel"
                placeholder="Téléphone (optionnel)"
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
              
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="patient">Patient</option>
                <option value="kine">Kinésithérapeute</option>
                <option value="doctor">Médecin</option>
                <option value="admin">Administrateur</option>
              </select>
              
              {(newUser.role === 'kine' || newUser.role === 'doctor') && (
                <input
                  type="text"
                  placeholder="Spécialisation"
                  value={newUser.specialization}
                  onChange={(e) => setNewUser({ ...newUser, specialization: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              )}

              {newUser.role === 'doctor' && (
                <input
                  type="text"
                  placeholder="Numéro RPPS"
                  value={newUser.rppsNumber}
                  onChange={(e) => setNewUser({ ...newUser, rppsNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              )}
              
              {newUser.role === 'kine' && (
                <input
                  type="number"
                  placeholder="Taux de commission (%)"
                  value={newUser.commissionRate}
                  onChange={(e) => setNewUser({ ...newUser, commissionRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  min="0"
                  max="100"
                />
              )}
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Modifier l'utilisateur</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleUpdateUser(editingUser._id, editingUser);
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  value={editingUser.firstName}
                  onChange={(e) => setEditingUser({ ...editingUser, firstName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
                <input
                  type="text"
                  value={editingUser.lastName}
                  onChange={(e) => setEditingUser({ ...editingUser, lastName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              
              <input
                type="email"
                value={editingUser.email}
                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
              
              <input
                type="tel"
                value={editingUser.phone || ''}
                onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Téléphone"
              />
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={editingUser.isActive}
                  onChange={(e) => setEditingUser({ ...editingUser, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label className="text-sm text-gray-700">Compte actif</label>
              </div>
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Sauvegarder
                </button>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
