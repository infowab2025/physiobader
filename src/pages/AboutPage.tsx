import { Award, Heart, Lightbulb, Target } from 'lucide-react';

export default function AboutPage() {
  const values = [
    { icon: <Target className="w-8 h-8" />, title: 'Science', description: 'Approche basée sur les données et la recherche' },
    { icon: <Heart className="w-8 h-8" />, title: 'Santé', description: 'Bien-être et performance durables' },
    { icon: <Award className="w-8 h-8" />, title: 'Excellence', description: 'Standards les plus élevés' },
    { icon: <Lightbulb className="w-8 h-8" />, title: 'Innovation', description: 'Technologies et méthodes de pointe' }
  ];

  return (
    <div className="pt-20 min-h-screen bg-black">
      <div className="bg-gradient-to-br from-red-950 via-gray-900 to-black py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">Qui sommes-nous ?</h1>
            <div className="w-24 h-1 bg-red-600 mx-auto"></div>
          </div>

          <div className="max-w-4xl mx-auto">
            <p className="text-xl text-gray-300 leading-relaxed mb-8">
              Chez <span className="text-red-500 font-semibold">Physio Bader Performance Physique</span>, nous croyons que la performance et la santé vont de pair.
            </p>

            <p className="text-lg text-gray-400 leading-relaxed mb-6">
              Fondé par des experts passionnés de physiothérapie et de sport de haut niveau, le centre combine :
            </p>

            <div className="space-y-4 mb-8">
              <div className="flex items-start space-x-4 bg-gray-900 bg-opacity-50 p-6 rounded-lg border border-gray-800 hover:border-red-600 transition-all duration-300">
                <div className="w-2 h-2 bg-red-600 rounded-full mt-2"></div>
                <p className="text-gray-300"><span className="text-white font-semibold">Excellence médicale</span> (physiothérapie, kinésithérapie, rééducation)</p>
              </div>
              <div className="flex items-start space-x-4 bg-gray-900 bg-opacity-50 p-6 rounded-lg border border-gray-800 hover:border-red-600 transition-all duration-300">
                <div className="w-2 h-2 bg-red-600 rounded-full mt-2"></div>
                <p className="text-gray-300"><span className="text-white font-semibold">Expertise sportive</span> (préparation physique, coaching personnalisé)</p>
              </div>
              <div className="flex items-start space-x-4 bg-gray-900 bg-opacity-50 p-6 rounded-lg border border-gray-800 hover:border-red-600 transition-all duration-300">
                <div className="w-2 h-2 bg-red-600 rounded-full mt-2"></div>
                <p className="text-gray-300"><span className="text-white font-semibold">Innovation technologique</span> (tests biomécaniques, data tracking)</p>
              </div>
            </div>

            <div className="bg-gradient-to-r from-red-600 to-red-800 p-8 rounded-xl shadow-2xl mb-8">
              <p className="text-xl text-white font-semibold mb-4">Notre mission :</p>
              <p className="text-lg text-white">Accompagner chaque individu à atteindre son potentiel maximal.</p>
            </div>
          </div>
        </div>
      </div>

      <section className="py-24 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-12 text-center">Notre Centre</h2>

          <div className="grid md:grid-cols-2 gap-8 mb-16">
            <div className="rounded-xl overflow-hidden shadow-2xl border border-red-900 hover:border-red-600 transition-all duration-300">
              <img
                src="/home1.jpg"
                alt="Centre Physio Bader"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="rounded-xl overflow-hidden shadow-2xl border border-red-900 hover:border-red-600 transition-all duration-300">
              <img
                src="/home2.jpg"
                alt="Installations Physio Bader"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="rounded-xl overflow-hidden shadow-2xl border border-red-900 hover:border-red-600 transition-all duration-300">
              <img
                src="/image (14).jpg"
                alt="Équipements professionnels"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="rounded-xl overflow-hidden shadow-2xl border border-red-900 hover:border-red-600 transition-all duration-300">
              <img
                src="/image (16).jpg"
                alt="Espace entraînement"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
          </div>

          <h2 className="text-4xl md:text-5xl font-bold text-white mb-16 text-center">Nos Valeurs</h2>

          <div className="grid md:grid-cols-4 gap-8">
            {values.map((value, index) => (
              <div
                key={index}
                className="text-center group"
              >
                <div className="w-20 h-20 bg-red-600 bg-opacity-10 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500 group-hover:bg-red-600 group-hover:text-white transition-all duration-300 transform group-hover:scale-110">
                  {value.icon}
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">{value.title}</h3>
                <p className="text-gray-400">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 bg-gradient-to-br from-gray-900 to-black">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-8">Notre Vision</h2>
          <p className="text-xl text-gray-300 leading-relaxed">
            Être une référence régionale et internationale en matière de physiothérapie sportive et de performance physique, en alliant science, innovation et accompagnement humain.
          </p>
        </div>
      </section>
    </div>
  );
}
