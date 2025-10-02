import React, { useState, useEffect } from 'react';
import { Activity, Target, TrendingUp, Users, ChevronRight } from 'lucide-react';

const images = [
  '/public/image1.jpg',
  '/public/image2.jpg',
  '/public/image3.jpg',
];

const ImageCarousel: React.FC = () => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 5000); // Change image every 5 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="carousel-container relative w-full h-screen overflow-hidden">
      {images.map((image, index) => (
        <img
          key={image}
          src={image}
          alt={`Carousel Image ${index + 1}`}
          className={`carousel-image absolute top-0 left-0 w-full h-full object-cover transition-opacity duration-1000 ${
            index === currentImageIndex ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mb-8 inline-block">
            <div className="inline-flex items-center space-x-2 bg-red-950 bg-opacity-50 border border-red-800 rounded-full px-6 py-2 backdrop-blur-sm">
              <Users className="w-4 h-4 text-red-500" />
              <span className="text-red-400 text-sm font-medium">Centre d'Excellence</span>
            </div>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold mb-6 text-white leading-tight">
            Physio Bader
            <span className="block text-red-600 mt-2">Performance Physique</span>
          </h1>

          <p className="text-xl md:text-2xl text-gray-300 mb-4 max-w-3xl mx-auto font-light">
            Science, Santé, Excellence
          </p>

          <p className="text-lg text-gray-400 mb-12 max-w-2xl mx-auto">
            Découvrez le centre où physiothérapie de pointe et performance sportive se rencontrent
          </p>

          <button className="group bg-red-600 hover:bg-red-700 text-white px-8 py-4 rounded-lg text-lg font-semibold transition-all duration-300 transform hover:scale-105 hover:shadow-xl hover:shadow-red-900/50 inline-flex items-center space-x-2">
            <span>Réservez votre bilan personnalisé</span>
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default function HomePage() {
  const services = [
    {
      icon: <Activity className="w-8 h-8" />,
      title: 'Performance sportive',
      description: 'Préparation physique personnalisée, suivi des athlètes'
    },
    {
      icon: <Target className="w-8 h-8" />,
      title: 'Physiothérapie & rééducation',
      description: 'Soins, récupération et retour au sport'
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      title: 'Innovation & diagnostic',
      description: 'Tests biomécaniques, analyse corporelle, suivi digital'
    }
  ];

  const testimonials = [
    {
      text: "Grâce à Physio Bader, j'ai retrouvé ma puissance après blessure",
      author: 'Athlète professionnel'
    },
    {
      text: "Un centre d'exception où science et performance se rencontrent",
      author: 'Coach sportif'
    }
  ];

  return (
    <div className="pt-20">
      <ImageCarousel />

      <section className="py-24 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">Notre Vision</h2>
            <p className="text-xl text-gray-400 max-w-4xl mx-auto leading-relaxed">
              Repousser les limites humaines grâce à l'alliance de la science, du mouvement et de l'innovation.
              Chez Physio Bader, chaque athlète, chaque patient et chaque sportif amateur bénéficie d'un
              accompagnement sur-mesure.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {services.map((service, index) => (
              <div
                key={index}
                className="group bg-gradient-to-br from-gray-900 to-black border border-gray-800 hover:border-red-600 rounded-xl p-8 transition-all duration-300 hover:transform hover:scale-105 hover:shadow-2xl hover:shadow-red-900/20"
              >
                <div className="w-16 h-16 bg-red-600 bg-opacity-10 rounded-lg flex items-center justify-center mb-6 text-red-500 group-hover:bg-red-600 group-hover:text-white transition-all duration-300">
                  {service.icon}
                </div>
                <h3 className="text-xl font-bold text-white mb-3">{service.title}</h3>
                <p className="text-gray-400 leading-relaxed">{service.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 bg-gradient-to-br from-red-950 via-gray-900 to-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-12 text-center">Témoignages</h2>

          <div className="grid md:grid-cols-2 gap-8">
            {testimonials.map((testimonial, index) => (
              <div
                key={index}
                className="bg-black bg-opacity-40 backdrop-blur-sm border border-red-900 rounded-xl p-8 hover:border-red-600 transition-all duration-300"
              >
                <p className="text-xl text-gray-300 mb-4 italic leading-relaxed">"{testimonial.text}"</p>
                <p className="text-red-500 font-semibold">— {testimonial.author}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
