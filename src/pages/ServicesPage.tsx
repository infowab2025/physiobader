import { Activity, Heart, Shield, LineChart, Apple, Brain } from 'lucide-react';

export default function ServicesPage() {
  const services = [
    {
      icon: <Activity className="w-10 h-10" />,
      title: 'Performance sportive',
      description: 'Préparation physique individualisée, renforcement musculaire, endurance, explosivité. Adapté aux athlètes professionnels et aux sportifs ambitieux.',
      features: [
        'Programme personnalisé',
        'Suivi de progression',
        'Entraînement fonctionnel',
        'Optimisation des capacités'
      ]
    },
    {
      icon: <Heart className="w-10 h-10" />,
      title: 'Physiothérapie & Rééducation',
      description: 'Soins personnalisés post-blessure, suivi kiné, récupération fonctionnelle et retour sécurisé à l\'activité sportive.',
      features: [
        'Thérapie manuelle',
        'Rééducation post-traumatique',
        'Prévention des récidives',
        'Protocoles de retour au sport'
      ]
    },
    {
      icon: <Shield className="w-10 h-10" />,
      title: 'Prévention & Bien-être',
      description: 'Programmes sur mesure pour corriger les déséquilibres, améliorer la mobilité et réduire les risques de blessure.',
      features: [
        'Évaluation posturale',
        'Correction des déséquilibres',
        'Amélioration de la mobilité',
        'Programmes préventifs'
      ]
    },
    {
      icon: <LineChart className="w-10 h-10" />,
      title: 'Diagnostics & Tests',
      description: 'Analyses complètes pour optimiser vos performances et suivre votre progression.',
      features: [
        'Test VO₂ max',
        'Analyse de composition corporelle',
        'Études biomécaniques',
        'Suivi digital connecté'
      ]
    },
    {
      icon: <Apple className="w-10 h-10" />,
      title: 'Nutrition sportive',
      description: 'Accompagnement diététique personnalisé pour optimiser vos performances et votre récupération.',
      features: [
        'Plans nutritionnels adaptés',
        'Stratégies de récupération',
        'Optimisation énergétique',
        'Suivi personnalisé'
      ]
    },
    {
      icon: <Brain className="w-10 h-10" />,
      title: 'Coaching Mental',
      description: 'Préparation mentale pour développer votre force psychologique et atteindre vos objectifs.',
      features: [
        'Gestion du stress',
        'Visualisation',
        'Concentration',
        'Confiance en soi'
      ]
    }
  ];

  return (
    <div className="pt-20 min-h-screen bg-black">
      <div className="bg-gradient-to-br from-red-950 via-gray-900 to-black py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">Nos Services</h1>
            <div className="w-24 h-1 bg-red-600 mx-auto mb-8"></div>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Des solutions complètes pour optimiser votre performance et votre santé
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {services.map((service, index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-gray-900 to-black border border-gray-800 hover:border-red-600 rounded-xl p-8 transition-all duration-300 hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-red-900/20 group"
              >
                <div className="w-16 h-16 bg-red-600 bg-opacity-10 rounded-lg flex items-center justify-center mb-6 text-red-500 group-hover:bg-red-600 group-hover:text-white transition-all duration-300">
                  {service.icon}
                </div>

                <h3 className="text-2xl font-bold text-white mb-4">{service.title}</h3>
                <p className="text-gray-400 leading-relaxed mb-6">{service.description}</p>

                <ul className="space-y-2">
                  {service.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <div className="w-1.5 h-1.5 bg-red-600 rounded-full mt-2"></div>
                      <span className="text-gray-300 text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="py-24 bg-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-8">Approche Intégrée</h2>
          <p className="text-xl text-gray-300 leading-relaxed mb-8">
            Chez Physio Bader, nous croyons en une approche holistique de la performance. Tous nos services sont conçus pour fonctionner en synergie, vous offrant un accompagnement complet et personnalisé.
          </p>
          <button className="bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-all duration-300 transform hover:scale-105">
            Demander un bilan gratuit
          </button>
        </div>
      </section>
    </div>
  );
}
