import { Dumbbell, Wind, Microscope, Wifi, Coffee, Users } from 'lucide-react';

export default function InstallationsPage() {
  const facilities = [
    {
      icon: <Dumbbell className="w-8 h-8" />,
      title: 'Salle de musculation fonctionnelle',
      description: 'Équipements professionnels pour tous types d\'entraînement et préparation physique'
    },
    {
      icon: <Wind className="w-8 h-8" />,
      title: 'Zone de récupération',
      description: 'Cryothérapie, thermothérapie et espaces dédiés à la récupération optimale'
    },
    {
      icon: <Microscope className="w-8 h-8" />,
      title: 'Laboratoire biomécanique',
      description: 'Technologies d\'analyse du mouvement et tests physiologiques de pointe'
    },
    {
      icon: <Wifi className="w-8 h-8" />,
      title: 'Suivi digital',
      description: 'Plateforme connectée pour suivre votre progression en temps réel'
    },
    {
      icon: <Coffee className="w-8 h-8" />,
      title: 'Espace nutrition',
      description: 'Bar santé et zone de consultation diététique'
    },
    {
      icon: <Users className="w-8 h-8" />,
      title: 'Cabinets de physiothérapie',
      description: 'Espaces privés pour soins, thérapie manuelle et rééducation'
    }
  ];

  const features = [
    'Terrain indoor pour entraînements sportifs',
    'Zone plyométrie et agilité',
    'Espace cardio-training moderne',
    'Salles de consultation privées',
    'Vestiaires premium avec douches',
    'Parking sécurisé',
    'WiFi haut débit',
    'Climatisation intégrale'
  ];

  return (
    <div className="pt-20 min-h-screen bg-black">
      <div className="bg-gradient-to-br from-red-950 via-gray-900 to-black py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">Nos Installations</h1>
            <div className="w-24 h-1 bg-red-600 mx-auto mb-8"></div>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Un espace conçu pour la performance, équipé d'infrastructures de pointe
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {facilities.map((facility, index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-gray-900 to-black border border-gray-800 hover:border-red-600 rounded-xl p-8 transition-all duration-300 hover:transform hover:scale-105 group"
              >
                <div className="w-16 h-16 bg-red-600 bg-opacity-10 rounded-lg flex items-center justify-center mb-6 text-red-500 group-hover:bg-red-600 group-hover:text-white transition-all duration-300">
                  {facility.icon}
                </div>
                <h3 className="text-xl font-bold text-white mb-3">{facility.title}</h3>
                <p className="text-gray-400 leading-relaxed">{facility.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="py-24 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-white mb-12 text-center">Équipements & Services</h2>

          <div className="bg-gradient-to-br from-gray-900 to-black border border-gray-800 rounded-xl p-12">
            <div className="grid md:grid-cols-2 gap-6">
              {features.map((feature, index) => (
                <div
                  key={index}
                  className="flex items-center space-x-4 bg-black bg-opacity-50 p-4 rounded-lg hover:bg-red-950 hover:bg-opacity-30 transition-all duration-300"
                >
                  <div className="w-2 h-2 bg-red-600 rounded-full"></div>
                  <span className="text-gray-300">{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 bg-gradient-to-br from-red-950 via-gray-900 to-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-8">Infrastructure Premium</h2>
          <p className="text-xl text-gray-300 leading-relaxed mb-8">
            Notre centre réunit tous les équipements nécessaires pour vous accompagner dans votre parcours de performance et de santé. Chaque espace est pensé pour optimiser votre expérience et vos résultats.
          </p>
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            <div className="text-center">
              <div className="text-5xl font-bold text-red-600 mb-2">500m²</div>
              <div className="text-gray-400">d'espace dédié</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-red-600 mb-2">10+</div>
              <div className="text-gray-400">zones spécialisées</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-red-600 mb-2">24/7</div>
              <div className="text-gray-400">suivi disponible</div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 bg-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <button className="bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-all duration-300 transform hover:scale-105">
            Réserver une visite du centre
          </button>
        </div>
      </section>
    </div>
  );
}
