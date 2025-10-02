import { Trophy, Users, HeartPulse, Building2, CheckCircle } from 'lucide-react';

export default function ProgramsPage() {
  const programs = [
    {
      icon: <Trophy className="w-10 h-10" />,
      title: 'Athlètes professionnels',
      description: 'Suivi de performance, préparation spécifique aux compétitions',
      features: [
        'Programme personnalisé haute intensité',
        'Suivi biomécanique avancé',
        'Nutrition de performance',
        'Récupération optimisée',
        'Préparation mentale',
        'Tests physiologiques réguliers'
      ],
      color: 'from-red-600 to-red-800'
    },
    {
      icon: <Users className="w-10 h-10" />,
      title: 'Sportifs amateurs',
      description: 'Condition physique, prévention des blessures, progression continue',
      features: [
        'Programmes adaptés à votre niveau',
        'Renforcement musculaire',
        'Amélioration de l\'endurance',
        'Prévention des blessures',
        'Conseils nutritionnels',
        'Suivi de progression'
      ],
      color: 'from-gray-700 to-gray-900'
    },
    {
      icon: <HeartPulse className="w-10 h-10" />,
      title: 'Rééducation post-traumatique',
      description: 'Récupération personnalisée et retour au sport',
      features: [
        'Évaluation complète initiale',
        'Protocole de rééducation sur mesure',
        'Thérapie manuelle',
        'Exercices thérapeutiques',
        'Suivi régulier de progression',
        'Retour sécurisé à l\'activité'
      ],
      color: 'from-red-700 to-gray-800'
    },
    {
      icon: <Building2 className="w-10 h-10" />,
      title: 'Entreprises & équipes',
      description: 'Ateliers santé, team building, prévention des troubles musculo-squelettiques',
      features: [
        'Programmes corporatifs personnalisés',
        'Ateliers de prévention',
        'Team building sportif',
        'Évaluation ergonomique',
        'Sessions de groupe',
        'Suivi collectif'
      ],
      color: 'from-gray-800 to-black'
    }
  ];

  return (
    <div className="pt-20 min-h-screen bg-black">
      <div className="bg-gradient-to-br from-red-950 via-gray-900 to-black py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">Nos Programmes</h1>
            <div className="w-24 h-1 bg-red-600 mx-auto mb-8"></div>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Des programmes adaptés à chaque profil et à chaque objectif
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {programs.map((program, index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-gray-900 to-black border border-gray-800 hover:border-red-600 rounded-xl overflow-hidden transition-all duration-300 hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-red-900/20 group"
              >
                <div className={`bg-gradient-to-r ${program.color} p-8`}>
                  <div className="w-16 h-16 bg-white bg-opacity-20 rounded-lg flex items-center justify-center mb-4 text-white">
                    {program.icon}
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-3">{program.title}</h3>
                  <p className="text-white text-opacity-90">{program.description}</p>
                </div>

                <div className="p-8">
                  <ul className="space-y-3">
                    {program.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start space-x-3">
                        <CheckCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-300">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="py-24 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-red-950 via-gray-900 to-black border border-red-900 rounded-2xl p-12 text-center">
            <h2 className="text-4xl font-bold text-white mb-6">Approche Personnalisée</h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed mb-8">
              Chaque programme est entièrement personnalisé selon vos objectifs, votre niveau et vos contraintes. Notre équipe pluridisciplinaire vous accompagne à chaque étape de votre parcours.
            </p>
            <div className="grid md:grid-cols-3 gap-8 mt-12">
              <div className="text-center">
                <div className="text-4xl font-bold text-red-600 mb-2">100%</div>
                <div className="text-gray-400">Personnalisé</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-red-600 mb-2">24/7</div>
                <div className="text-gray-400">Support</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-red-600 mb-2">15+</div>
                <div className="text-gray-400">Experts</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 bg-gradient-to-br from-gray-900 to-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-8">Prêt à commencer ?</h2>
          <p className="text-xl text-gray-300 mb-8">
            Réservez votre bilan initial pour découvrir le programme adapté à vos besoins
          </p>
          <button className="bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-all duration-300 transform hover:scale-105">
            Réserver votre bilan gratuit
          </button>
        </div>
      </section>
    </div>
  );
}
