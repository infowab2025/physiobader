import React from 'react';
import logo from '../public/imagephysio.png';
import { Link } from 'react-router-dom';
import { 
  Heart, 
  Award, 
  Users, 
  MapPin, 
  Phone, 
  Mail,
  ArrowRight,
  Star,
  CheckCircle,
  Clock,
  Shield,
  Activity,
  Droplet,
  Snowflake,
  Sparkles,
  Zap,
  Facebook,
  Youtube,
  Instagram,
  X as Twitter,
  Linkedin
} from 'lucide-react';
import { useSiteContent } from '../hooks/useSiteContent';

const iconMap = {
  Heart,
  Award,
  Users,
  Activity,
  Droplet,
  Snowflake,
  Sparkles,
  Zap,
  Shield,
  Clock,
  CheckCircle
};

const defaultFeatures = [
  {
    icon: Shield,
    title: 'Équipe Certifiée',
    description: 'Kinésithérapeutes diplômés et spécialisés'
  },
  {
    icon: Clock,
    title: 'Horaires Flexibles',
    description: 'Ouvert 6 jours sur 7 pour votre confort'
  },
  {
    icon: Heart,
    title: 'Suivi Personnalisé',
    description: 'Programmes adaptés à vos besoins spécifiques'
  }
];

const defaultTestimonials = [
  {
    name: 'Marie Dubois',
    rating: 5,
    comment: 'Excellent centre, équipe professionnelle et à l\'écoute. Je recommande vivement !',
    service: 'Rééducation'
  },
  {
    name: 'Pierre Martin',
    rating: 5,
    comment: 'Les soins sont de qualité exceptionnelle. L\'équipe est très compétente.',
    service: 'Cure d\'amincissement'
  },
  {
    name: 'Sophie Laurent',
    rating: 5,
    comment: 'Accueil chaleureux et résultats au rendez-vous. Merci à toute l\'équipe !',
    service: 'Drainage lymphatique'
  }
];

export const PublicHome: React.FC = () => {
  const { 
    getContentBySection, 
    getFeaturedServices, 
    settings, 
    loading 
  } = useSiteContent();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
      </div>
    );
  }

  const heroContent = getContentBySection('hero');
  const featuresContent = getContentBySection('features');
  const testimonialsContent = getContentBySection('testimonials');
  const statsContent = getContentBySection('stats');
  
  const featuredServices = getFeaturedServices();
  const siteName = 'Phsiobader Performance';
  const tagline = settings?.tagline || 'Centre de Kinésithérapie et Bien-être';

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary-600 via-primary-700 to-primary-800 text-white overflow-hidden">
        <div className="absolute inset-0 bg-black opacity-10"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-primary-600/20 to-transparent"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 lg:py-32">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
                {siteName}
                <span className="block text-2xl md:text-3xl font-normal text-primary-200 mt-2">
                  {tagline}
                </span>
              </h1>
              <p className="text-xl md:text-2xl mb-8 text-primary-100 leading-relaxed">
                {heroContent?.description || 'Votre bien-être est notre priorité. Découvrez nos soins personnalisés dans un environnement moderne et bienveillant.'}
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link
                  to="/register"
                  className="bg-white text-primary-600 px-8 py-4 rounded-lg font-semibold hover:bg-primary-50 transition-all duration-300 flex items-center justify-center group"
                >
                  Prendre rendez-vous
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/services"
                  className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-all duration-300"
                >
                  Nos services
                </Link>
              </div>
            </div>
            
            <div className="hidden lg:block">
              <div className="relative">
                  <img src={logo} alt="phsiobader-performance Logo" className="h-max" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-secondary-900 mb-4">
              {featuresContent?.title || 'Pourquoi nous choisir ?'}
            </h2>
            <p className="text-lg text-secondary-600 max-w-2xl mx-auto">
              {featuresContent?.description || 'Une approche moderne et personnalisée pour votre bien-être'}
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(featuresContent?.content?.features || defaultFeatures).map((feature: any, index: number) => {
              const IconComponent = iconMap[feature.icon as keyof typeof iconMap] || Shield;
              return (
                <div key={index} className="text-center group">
                  <div className="bg-white w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg group-hover:shadow-xl transition-shadow">
                    <IconComponent className="w-8 h-8 text-primary-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-secondary-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-secondary-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-secondary-900 mb-4">
              Nos Services
            </h2>
            <p className="text-lg text-secondary-600 max-w-2xl mx-auto">
              Une gamme complète de soins pour votre bien-être et votre santé
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredServices.length > 0 ? (
              featuredServices.map((service) => {
                const IconComponent = iconMap[service.icon as keyof typeof iconMap] || Heart;
                return (
                  <div key={service._id} className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 border border-gray-100 group">
                    <div className={`${service.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                      <IconComponent className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold text-secondary-900 mb-2">
                      {service.name}
                    </h3>
                    <p className="text-secondary-600 mb-4">
                      {service.shortDescription}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-lg font-bold text-primary-600">{service.price}€</span>
                        {service.originalPrice && (
                          <span className="text-sm text-gray-500 line-through">{service.originalPrice}€</span>
                        )}
                      </div>
                      <span className="text-sm text-gray-500">{service.duration} min</span>
                    </div>
                  </div>
                );
              })
            ) : (
              // Services par défaut si aucun service vedette
              [
                {
                  title: 'Rééducation',
                  description: 'Pédiatrique, neurologique, traumatologique',
                  icon: Heart,
                  color: 'bg-blue-500'
                },
                {
                  title: 'Cure d\'Amincissement',
                  description: 'Programmes personnalisés et packs spéciaux',
                  icon: Award,
                  color: 'bg-accent-500'
                },
                {
                  title: 'Cupping Therapy',
                  description: 'Thérapie par ventouses traditionnelle',
                  icon: Users,
                  color: 'bg-green-500'
                }
              ].map((service, index) => {
                const Icon = service.icon;
                return (
                  <div key={index} className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 border border-gray-100 group">
                    <div className={`${service.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold text-secondary-900 mb-2">
                      {service.title}
                    </h3>
                    <p className="text-secondary-600">
                      {service.description}
                    </p>
                  </div>
                );
              })
            )}
          </div>
          
          <div className="text-center mt-12">
            <Link
              to="/services"
              className="inline-flex items-center bg-primary-500 text-white px-8 py-4 rounded-lg font-semibold hover:bg-primary-600 transition-colors group"
            >
              Voir tous nos services
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      {statsContent && (
        <section className="py-20 bg-primary-600 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                {statsContent.title}
              </h2>
              {statsContent.description && (
                <p className="text-xl text-primary-200">
                  {statsContent.description}
                </p>
              )}
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {statsContent.content?.stats?.map((stat: any, index: number) => (
                <div key={index} className="text-center">
                  <div className="text-4xl md:text-5xl font-bold mb-2">{stat.value}</div>
                  <div className="text-primary-200">{stat.label}</div>
                </div>
              )) || [
                { value: '500+', label: 'Patients suivis' },
                { value: '12', label: 'Kinésithérapeutes' },
                { value: '98%', label: 'Satisfaction client' },
                { value: '10+', label: 'Années d\'expérience' }
              ].map((stat, index) => (
                <div key={index} className="text-center">
                  <div className="text-4xl md:text-5xl font-bold mb-2">{stat.value}</div>
                  <div className="text-primary-200">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-secondary-900 mb-4">
              {testimonialsContent?.title || 'Témoignages'}
            </h2>
            <p className="text-lg text-secondary-600">
              {testimonialsContent?.description || 'Ce que disent nos patients'}
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(testimonialsContent?.content?.testimonials || defaultTestimonials).map((testimonial: any, index: number) => (
              <div key={index} className="bg-gray-50 rounded-xl p-6 shadow-sm hover:shadow-lg transition-shadow">
                <div className="flex items-center mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                  ))}
                </div>
                <p className="text-secondary-700 mb-4 italic">
                  "{testimonial.comment}"
                </p>
                <div className="border-t pt-4">
                  <p className="font-semibold text-secondary-900">{testimonial.name}</p>
                  <p className="text-sm text-secondary-500">{testimonial.service}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="py-20 bg-primary-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Prêt à commencer votre parcours de bien-être ?
              </h2>
              <p className="text-xl text-primary-100 mb-8">
                Contactez-nous dès aujourd'hui pour prendre rendez-vous ou obtenir plus d'informations sur nos services.
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <MapPin className="w-6 h-6 text-primary-200" />
                  <span className="text-primary-100">
                    {settings?.contact?.address ? 
                      `${settings.contact.address.street}, ${settings.contact.address.city}` :
                      '123 Avenue de la Santé, 75000 Paris'
                    }
                  </span>
                </div>
                <div className="flex items-center space-x-4">
                  <Phone className="w-6 h-6 text-primary-200" />
                  <span className="text-primary-100">{settings?.contact?.phone || '01 23 45 67 89'}</span>
                </div>
                <div className="flex items-center space-x-4">
                  <Mail className="w-6 h-6 text-primary-200" />
                  <span className="text-primary-100">{settings?.contact?.email || 'contact@kinecare.fr'}</span>
                </div>
              </div>

              <div className="mt-8">
                <h3 className="text-xl font-semibold mb-4">Suivez-nous</h3>
                <div className="flex space-x-4">
                  <a href="https://www.facebook.com/profile.php?id=61582897907171" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Facebook className="w-7 h-7" />
                  </a>
                  <a href="https://www.youtube.com/@physioBader" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Youtube className="w-7 h-7" />
                  </a>
                  <a href="https://www.tiktok.com/@physiobader04" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Twitter className="w-7 h-7" />
                  </a>
                  <a href="https://www.instagram.com/sportphysiobader05/" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Instagram className="w-7 h-7" />
                  </a>
                  <a href="https://x.com/BaderPhysio" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Twitter className="w-7 h-7" />
                  </a>
                  <a href="https://www.linkedin.com/in/physio-bader-950330397/" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary-200 transition-colors">
                    <Linkedin className="w-7 h-7" />
                  </a>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col space-y-4">
              <Link
                to="/register"
                className="bg-white text-primary-600 px-8 py-4 rounded-lg font-semibold hover:bg-primary-50 transition-colors text-center"
              >
                Créer un compte patient
              </Link>
              <Link
                to="/contact"
                className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-colors text-center"
              >
                Nous contacter
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
