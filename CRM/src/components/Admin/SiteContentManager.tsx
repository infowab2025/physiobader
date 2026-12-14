import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  Edit, 
  Save, 
  Plus, 
  Trash2, 
  Image,
  Type,
  Palette,
  Settings,
  Eye,
  Upload
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface SiteContent {
  _id?: string;
  section: string;
  title: string;
  subtitle?: string;
  description?: string;
  content?: any;
  images?: Array<{
    url: string;
    alt: string;
    caption?: string;
  }>;
  isActive: boolean;
  order: number;
}

interface PublicService {
  _id?: string;
  name: string;
  slug: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  benefits: string[];
  price: number;
  originalPrice?: number;
  duration: number;
  images: Array<{
    url: string;
    alt: string;
    isPrimary: boolean;
  }>;
  icon: string;
  color: string;
  isActive: boolean;
  isFeatured: boolean;
  order: number;
}

interface SiteSettings {
  siteName: string;
  tagline: string;
  logo?: {
    url: string;
    alt: string;
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  contact: {
    address: {
      street: string;
      city: string;
      postalCode: string;
      country: string;
    };
    phone: string;
    email: string;
  };
}

const sections = [
  { key: 'hero', label: 'Section Héro', icon: Type },
  { key: 'features', label: 'Fonctionnalités', icon: Settings },
  { key: 'services', label: 'Services', icon: Globe },
  { key: 'testimonials', label: 'Témoignages', icon: Edit },
  { key: 'contact', label: 'Contact', icon: Settings },
  { key: 'stats', label: 'Statistiques', icon: Settings }
];

const categoryLabels = {
  reeducation: 'Rééducation',
  amincissement: 'Amincissement',
  cupping: 'Cupping Therapy',
  cryotherapie: 'Cryothérapie',
  soins_visage: 'Soins Visage',
  laser: 'Laser',
  drainage: 'Drainage Lymphatique'
};

const iconOptions = [
  'Heart', 'Activity', 'Droplet', 'Snowflake', 'Sparkles', 'Zap', 'Users'
];

const colorOptions = [
  'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-red-500', 
  'bg-yellow-500', 'bg-indigo-500', 'bg-pink-500', 'bg-cyan-500'
];

export const SiteContentManager: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'content' | 'services' | 'settings'>('content');
  const [contents, setContents] = useState<SiteContent[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingContent, setEditingContent] = useState<SiteContent | null>(null);
  const [editingService, setEditingService] = useState<PublicService | null>(null);
  const [showServiceModal, setShowServiceModal] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [contentRes, servicesRes, settingsRes] = await Promise.all([
        apiClient.get('site/content'),
        apiClient.get('site/services'),
        apiClient.get('site/settings')
      ]);
      
      setContents(Array.isArray(contentRes.data) ? contentRes.data : []);
      setServices(servicesRes.data);
      setSettings(settingsRes.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const updateContent = async (section: string, data: Partial<SiteContent>) => {
    try {
      await apiClient.put(`site/content/${section}`, data);
      toast.success('Contenu mis à jour');
      fetchData();
      setEditingContent(null);
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const saveService = async (serviceData: Partial<PublicService>) => {
    try {
      if (editingService?._id) {
        await apiClient.put(`site/services/${editingService._id}`, serviceData);
        toast.success('Service mis à jour');
      } else {
        await apiClient.post('site/services', serviceData);
        toast.success('Service créé');
      }
      fetchData();
      setShowServiceModal(false);
      setEditingService(null);
    } catch (error) {
      toast.error('Erreur lors de la sauvegarde');
    }
  };

  const deleteService = async (serviceId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce service ?')) return;
    
    try {
      await apiClient.delete(`site/services/${serviceId}`);
      toast.success('Service supprimé');
      fetchData();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const updateSettings = async (settingsData: Partial<SiteSettings>) => {
    try {
      await apiClient.put('site/settings', settingsData);
      toast.success('Paramètres mis à jour');
      fetchData();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const renderContentTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sections.map((section) => {
          const Icon = section.icon;
          console.log('Value of contents before find:', contents);
          const content = contents.find(c => c.section === section.key);
          
          return (
            <div key={section.key} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <Icon className="w-5 h-5 text-primary-500" />
                  <h3 className="font-semibold text-secondary-900">{section.label}</h3>
                </div>
                <button
                  onClick={() => setEditingContent(content || {
                    section: section.key,
                    title: '',
                    subtitle: '',
                    description: '',
                    content: {},
                    images: [],
                    isActive: true,
                    order: 0
                  })}
                  className="text-primary-500 hover:text-primary-700"
                >
                  <Edit className="w-4 h-4" />
                </button>
              </div>
              
              {content ? (
                <div>
                  <p className="font-medium text-secondary-900 mb-2">{content.title}</p>
                  {content.subtitle && (
                    <p className="text-sm text-secondary-600 mb-2">{content.subtitle}</p>
                  )}
                  {content.description && (
                    <p className="text-xs text-secondary-500 line-clamp-3">{content.description}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      content.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {content.isActive ? 'Actif' : 'Inactif'}
                    </span>
                    {content.images && content.images.length > 0 && (
                      <span className="text-xs text-secondary-500">
                        {content.images.length} image(s)
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-secondary-500 text-sm">Aucun contenu configuré</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderServicesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-secondary-900">Services du Site Vitrine</h2>
        <button
          onClick={() => {
            setEditingService({
              name: '',
              slug: '',
              category: 'reeducation',
              shortDescription: '',
              fullDescription: '',
              benefits: [''],
              price: 0,
              duration: 30,
              images: [],
              icon: 'Heart',
              color: 'bg-blue-500',
              isActive: true,
              isFeatured: false,
              order: 0
            });
            setShowServiceModal(true);
          }}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau Service</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((service) => (
          <div key={service._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h3 className="font-semibold text-secondary-900 mb-2">{service.name}</h3>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800`}>
                  {categoryLabels[service.category as keyof typeof categoryLabels]}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                {service.isFeatured && (
                  <span className="bg-yellow-100 text-yellow-800 px-2 py-1 text-xs rounded-full">
                    Vedette
                  </span>
                )}
                <button
                  onClick={() => {
                    setEditingService(service);
                    setShowServiceModal(true);
                  }}
                  className="text-primary-500 hover:text-primary-700"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => deleteService(service._id!)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <p className="text-sm text-secondary-600 mb-3 line-clamp-2">
              {service.shortDescription}
            </p>
            
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-secondary-900">{service.price}€</span>
              <span className="text-secondary-500">{service.duration} min</span>
            </div>
            
            <div className="mt-3 flex items-center justify-between">
              <span className={`px-2 py-1 text-xs rounded-full ${
                service.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {service.isActive ? 'Actif' : 'Inactif'}
              </span>
              {service.images.length > 0 && (
                <span className="text-xs text-secondary-500">
                  {service.images.length} image(s)
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSettingsTab = () => (
    <div className="space-y-6">
      {settings && (
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-secondary-900 mb-6">Paramètres du Site</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nom du site
              </label>
              <input
                type="text"
                value={settings.siteName}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Slogan
              </label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Couleur primaire
              </label>
              <input
                type="color"
                value={settings.colors.primary}
                onChange={(e) => setSettings({ 
                  ...settings, 
                  colors: { ...settings.colors, primary: e.target.value }
                })}
                className="w-full h-10 border border-gray-300 rounded-lg"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Couleur accent
              </label>
              <input
                type="color"
                value={settings.colors.accent}
                onChange={(e) => setSettings({ 
                  ...settings, 
                  colors: { ...settings.colors, accent: e.target.value }
                })}
                className="w-full h-10 border border-gray-300 rounded-lg"
              />
            </div>
          </div>
          
          <div className="mt-6">
            <h3 className="text-md font-semibold text-secondary-900 mb-4">Informations de Contact</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={settings.contact.phone}
                  onChange={(e) => setSettings({ 
                    ...settings, 
                    contact: { ...settings.contact, phone: e.target.value }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={settings?.contact?.email || ''}
                  onChange={(e) => setSettings({ 
                    ...settings, 
                    contact: { ...settings.contact, email: e.target.value }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Adresse
                </label>
                <input
                  type="text"
                  value={settings.contact.address.street}
                  onChange={(e) => setSettings({ 
                    ...settings, 
                    contact: { 
                      ...settings.contact, 
                      address: { ...settings.contact.address, street: e.target.value }
                    }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  placeholder="123 Rue de la Santé"
                />
              </div>
            </div>
          </div>
          
          <div className="mt-6 flex justify-end">
            <button
              onClick={() => updateSettings(settings)}
              className="flex items-center space-x-2 bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Sauvegarder</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion du Site Vitrine</h1>
        <div className="flex items-center space-x-2">
          <Eye className="w-5 h-5 text-secondary-500" />
          <a 
            href="/" 
            target="_blank" 
            className="text-primary-500 hover:text-primary-700 font-medium"
          >
            Voir le site
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { key: 'content', label: 'Contenu', icon: Type },
            { key: 'services', label: 'Services', icon: Globe },
            { key: 'settings', label: 'Paramètres', icon: Settings }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.key
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
        </div>
      ) : (
        <>
          {activeTab === 'content' && renderContentTab()}
          {activeTab === 'services' && renderServicesTab()}
          {activeTab === 'settings' && renderSettingsTab()}
        </>
      )}

      {/* Content Edit Modal */}
      {editingContent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              Modifier {sections.find(s => s.key === editingContent.section)?.label}
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Titre</label>
                <input
                  type="text"
                  value={editingContent.title}
                  onChange={(e) => setEditingContent({ ...editingContent, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Sous-titre</label>
                <input
                  type="text"
                  value={editingContent.subtitle || ''}
                  onChange={(e) => setEditingContent({ ...editingContent, subtitle: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={editingContent.description || ''}
                  onChange={(e) => setEditingContent({ ...editingContent, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={4}
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={editingContent.isActive}
                  onChange={(e) => setEditingContent({ ...editingContent, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label className="text-sm text-gray-700">Actif</label>
              </div>
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => updateContent(editingContent.section, editingContent)}
                className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
              >
                Sauvegarder
              </button>
              <button
                onClick={() => setEditingContent(null)}
                className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Service Edit Modal */}
      {showServiceModal && editingService && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              {editingService._id ? 'Modifier le service' : 'Nouveau service'}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nom</label>
                  <input
                    type="text"
                    value={editingService.name}
                    onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Catégorie</label>
                  <select
                    value={editingService.category}
                    onChange={(e) => setEditingService({ ...editingService, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  >
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description courte</label>
                  <textarea
                    value={editingService.shortDescription}
                    onChange={(e) => setEditingService({ ...editingService, shortDescription: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    rows={3}
                    maxLength={200}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description complète</label>
                  <textarea
                    value={editingService.fullDescription}
                    onChange={(e) => setEditingService({ ...editingService, fullDescription: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    rows={4}
                  />
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Prix (€)</label>
                    <input
                      type="number"
                      value={editingService.price}
                      onChange={(e) => setEditingService({ ...editingService, price: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Durée (min)</label>
                    <input
                      type="number"
                      value={editingService.duration}
                      onChange={(e) => setEditingService({ ...editingService, duration: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Icône</label>
                  <select
                    value={editingService.icon}
                    onChange={(e) => setEditingService({ ...editingService, icon: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  >
                    {iconOptions.map(icon => (
                      <option key={icon} value={icon}>{icon}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Couleur</label>
                  <select
                    value={editingService.color}
                    onChange={(e) => setEditingService({ ...editingService, color: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  >
                    {colorOptions.map(color => (
                      <option key={color} value={color}>{color}</option>
                    ))}
                  </select>
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={editingService.isActive}
                      onChange={(e) => setEditingService({ ...editingService, isActive: e.target.checked })}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                    />
                    <label className="text-sm text-gray-700">Service actif</label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={editingService.isFeatured}
                      onChange={(e) => setEditingService({ ...editingService, isFeatured: e.target.checked })}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                    />
                    <label className="text-sm text-gray-700">Service vedette</label>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => saveService(editingService)}
                className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
              >
                Sauvegarder
              </button>
              <button
                onClick={() => {
                  setShowServiceModal(false);
                  setEditingService(null);
                }}
                className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};