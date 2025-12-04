import { MapPin, Phone, Mail, Clock, MessageCircle } from 'lucide-react';
import logo from '../public/logo.jpeg';
import { useSiteContent } from '../hooks/useSiteContent';

export const Contact: React.FC = () => {
  const { getContentBySection, settings, loading } = useSiteContent();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
      </div>
    );
  }

  const contactContent = getContentBySection('contact');
  const siteName = settings?.siteName || 'Phsiobader Performance';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <section className="bg-primary-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <img src={logo} alt="phsiobader-performance Logo" className="h-16 mx-auto mb-4" />
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              {contactContent?.title || 'Contactez-nous'}
            </h1>
            <p className="text-xl text-primary-200 max-w-3xl mx-auto">
              {contactContent?.description || 'Nous sommes là pour vous accompagner dans votre parcours de bien-être'}
            </p>
          </div>
        </div>
      </section>

      {/* Contact Content */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            {/* Contact Info */}
            <div>
              <h2 className="text-2xl font-bold text-secondary-900 mb-8">
                Informations de contact
              </h2>
              
              <div className="space-y-8">
                <div className="flex items-start space-x-4">
                  <div className="bg-primary-100 p-3 rounded-lg">
                    <MapPin className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900 mb-1">Adresse</h3>
                    <p className="text-secondary-600">
                      {settings?.contact?.address ? (
                        <>
                          {settings.contact.address.street}<br />
                          {settings.contact.address.postalCode} {settings.contact.address.city}, {settings.contact.address.country}
                        </>
                      ) : (
                        <>
                          123 Avenue de la Santé<br />
                          75000 Paris, France
                        </>
                      )}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <div className="bg-accent-100 p-3 rounded-lg">
                    <Phone className="w-6 h-6 text-accent-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900 mb-1">Téléphone</h3>
                    <p className="text-secondary-600">
                      {settings?.contact?.phone || '01 23 45 67 89'}<br />
                      <span className="text-sm">Du lundi au samedi</span>
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <div className="bg-green-100 p-3 rounded-lg">
                    <Mail className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900 mb-1">Email</h3>
                    <p className="text-secondary-600">
                      {settings?.contact?.email || 'contact@kinecare.fr'}<br />
                      <span className="text-sm">Réponse sous 24h</span>
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-4">
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <Clock className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-secondary-900 mb-1">Horaires</h3>
                    <div className="text-secondary-600 space-y-1">
                      {settings?.contact?.hours ? (
                        Object.entries(settings.contact.hours).map(([day, hours]: [string, any]) => {
                          const dayLabels = {
                            monday: 'Lundi',
                            tuesday: 'Mardi',
                            wednesday: 'Mercredi',
                            thursday: 'Jeudi',
                            friday: 'Vendredi',
                            saturday: 'Samedi',
                            sunday: 'Dimanche'
                          };
                          
                          return (
                            <p key={day}>
                              {dayLabels[day as keyof typeof dayLabels]}: {' '}
                              {hours.isOpen ? `${hours.start} - ${hours.end}` : 'Fermé'}
                            </p>
                          );
                        })
                      ) : (
                        <>
                          <p>Lundi - Vendredi: 8h00 - 19h00</p>
                          <p>Samedi: 9h00 - 17h00</p>
                          <p>Dimanche: Fermé</p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Urgences */}
              <div className="mt-12 bg-red-50 border border-red-200 rounded-lg p-6">
                <div className="flex items-center space-x-3 mb-3">
                  <MessageCircle className="w-6 h-6 text-red-600" />
                  <h3 className="font-semibold text-red-900">Urgences</h3>
                </div>
                <p className="text-red-700 text-sm">
                  Pour les urgences médicales, contactez directement le 15 (SAMU) ou rendez-vous aux urgences de votre hôpital le plus proche.
                </p>
              </div>
            </div>
            
            {/* Contact Form */}
            <div className="bg-white rounded-2xl p-8 shadow-sm">
              <h2 className="text-2xl font-bold text-secondary-900 mb-6">
                Envoyez-nous un message
              </h2>
              
              <form className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">
                      Prénom *
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Votre prénom"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-secondary-700 mb-2">
                      Nom *
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Votre nom"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="votre@email.com"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Téléphone
                  </label>
                  <input
                    type="tel"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="01 23 45 67 89"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Sujet
                  </label>
                  <select className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent">
                    <option value="">Sélectionnez un sujet</option>
                    <option value="rdv">Prise de rendez-vous</option>
                    <option value="info">Demande d'information</option>
                    <option value="devis">Demande de devis</option>
                    <option value="reclamation">Réclamation</option>
                    <option value="autre">Autre</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Message *
                  </label>
                  <textarea
                    rows={6}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Décrivez votre demande en détail..."
                  />
                </div>
                
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="consent"
                    required
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <label htmlFor="consent" className="ml-2 text-sm text-secondary-600">
                    J'accepte que mes données soient utilisées pour traiter ma demande *
                  </label>
                </div>
                
                <button
                  type="submit"
                  className="w-full bg-primary-500 text-white py-4 rounded-lg font-semibold hover:bg-primary-600 transition-colors"
                >
                  Envoyer le message
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Map Placeholder */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-secondary-900 mb-8 text-center">
            Nous trouver
          </h2>
          <div className="bg-gray-200 rounded-2xl h-96 flex items-center justify-center">
            <div className="text-center text-secondary-500">
              <MapPin className="w-12 h-12 mx-auto mb-4" />
              <p className="text-lg">Carte interactive</p>
              <p className="text-sm">
                {settings?.contact?.address ? 
                  `${settings.contact.address.street}, ${settings.contact.address.city}` :
                  '123 Avenue de la Santé, 75000 Paris'
                }
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
