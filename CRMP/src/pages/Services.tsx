import { 
  Heart, 
  Activity, 
  Droplet, 
  Snowflake, 
  Sparkles, 
  Zap,
  Users,
  Clock,
  Euro
} from 'lucide-react';
import logo from '../public/imagephysio.png';
import { useSiteContent } from '../hooks/useSiteContent';

const iconMap = {
  Heart,
  Activity,
  Droplet,
  Snowflake,
  Sparkles,
  Zap,
  Users
};

const categoryLabels = {
  reeducation: 'Rééducation',
  amincissement: 'Amincissement',
  cupping: 'Cupping Therapy',
  cryotherapie: 'Cryothérapie',
  soins_visage: 'Soins Visage',
  laser: 'Laser',
  drainage: 'Drainage Lymphatique'
};

export const Services: React.FC = () => {
  const { getServicesByCategory, settings, loading } = useSiteContent();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
      </div>
    );
  }

  const allServices = getServicesByCategory();
  const servicesByCategory = Object.keys(categoryLabels).reduce((acc, category) => {
    const categoryServices = getServicesByCategory(category);
    if (categoryServices.length > 0) {
      acc[category] = categoryServices;
    }
    return acc;
  }, {} as Record<string, any[]>);

  const siteName = settings?.siteName || 'Phsiobader Performance';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <section className="bg-primary-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <img src={logo} alt="phsiobader-performance Logo" className="h-16 mx-auto mb-4" />
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Nos Services
            </h1>
            <p className="text-xl text-primary-200 max-w-3xl mx-auto">
              Découvrez notre gamme complète de soins et thérapies pour votre bien-être et votre santé
            </p>
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {Object.keys(servicesByCategory).length > 0 ? (
            <div className="space-y-16">
              {Object.entries(servicesByCategory).map(([categoryKey, services]) => {
                const categoryLabel = categoryLabels[categoryKey as keyof typeof categoryLabels];
                const firstService = services[0];
                const IconComponent = iconMap[firstService?.icon as keyof typeof iconMap] || Heart;
                
                return (
                  <div key={categoryKey} className="bg-white rounded-2xl p-8 shadow-sm">
                    <div className="flex items-center mb-8">
                      <div className={`${firstService?.color || 'bg-blue-500'} w-12 h-12 rounded-xl flex items-center justify-center mr-4`}>
                        <IconComponent className="w-6 h-6 text-white" />
                      </div>
                      <h2 className="text-2xl md:text-3xl font-bold text-secondary-900">
                        {categoryLabel}
                      </h2>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {services.map((service) => (
                        <div key={service._id} className="border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow">
                          <div className="flex justify-between items-start mb-4">
                            <h3 className="text-lg font-semibold text-secondary-900">
                              {service.name}
                            </h3>
                            {service.isFeatured && (
                              <span className="bg-accent-100 text-accent-800 px-2 py-1 rounded-full text-xs font-medium">
                                Vedette
                              </span>
                            )}
                          </div>
                          
                          <p className="text-secondary-600 mb-4">
                            {service.shortDescription}
                          </p>
                          
                          {service.benefits && service.benefits.length > 0 && (
                            <div className="mb-4">
                              <h4 className="text-sm font-medium text-secondary-900 mb-2">Bénéfices :</h4>
                              <ul className="text-sm text-secondary-600 space-y-1">
                                {service.benefits.slice(0, 3).map((benefit: string, index: number) => (
                                  <li key={index} className="flex items-start">
                                    <span className="text-green-500 mr-2">•</span>
                                    {benefit}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between text-sm text-secondary-500 mb-4">
                            <div className="flex items-center">
                              <Clock className="w-4 h-4 mr-1" />
                              {service.duration} min
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center">
                              <Euro className="w-4 h-4 text-secondary-400 mr-1" />
                              <span className="text-2xl font-bold text-secondary-900">
                                {service.price}€
                              </span>
                              {service.originalPrice && (
                                <span className="text-sm text-secondary-400 line-through ml-2">
                                  {service.originalPrice}€
                                </span>
                              )}
                            </div>
                            <button className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors">
                              Réserver
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            // Services par défaut si aucun service configuré
            <div className="text-center py-16">
              <h2 className="text-2xl font-bold text-secondary-900 mb-4">
                Services en cours de configuration
              </h2>
              <p className="text-secondary-600 mb-8">
                Nos services seront bientôt disponibles. Contactez-nous pour plus d'informations.
              </p>
              <button className="bg-primary-500 text-white px-8 py-4 rounded-lg hover:bg-primary-600 transition-colors">
                Nous contacter
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Call to Action */}
      <section className="bg-primary-600 text-white py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Prêt à commencer ?
          </h2>
          <p className="text-xl text-primary-200 mb-8">
            Contactez-nous pour un devis personnalisé ou pour toute question sur nos services
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button className="bg-white text-primary-600 px-8 py-4 rounded-lg font-semibold hover:bg-primary-50 transition-colors">
              Prendre rendez-vous
            </button>
            <button className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors">
              Demander un devis
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
