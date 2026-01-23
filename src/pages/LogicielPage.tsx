
import { Download } from 'lucide-react';

export default function LogicielPage() {
  return (
    <div className="pt-20 text-white bg-black">
      <div className="max-w-7xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-base font-semibold text-red-600 tracking-wide uppercase">Notre Solution</h2>
          <p className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
            CRM Cabinet Physiobader
          </p>
          <p className="mt-4 max-w-2xl mx-auto text-xl text-gray-400">
            Une application complète pour la gestion de notre cabinet. Suivi des patients, planification des rendez-vous, et bien plus encore, accessible partout.
          </p>
        </div>

        <div className="mt-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Web App */}
            <div className="bg-gray-900 rounded-lg shadow-lg p-8 flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
              <h3 className="text-2xl font-bold text-white mb-4">Application Web</h3>
              <p className="text-gray-400 mb-6">Accédez à notre CRM directement depuis votre navigateur. Aucune installation requise.</p>
              <a
                href="http://154.146.250.249:5173/" // Replace with actual URL
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto bg-red-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-red-700 transition-colors duration-300 flex items-center"
              >
                Lancer l'application
              </a>
            </div>

            {/* iOS App */}
            <div className="bg-gray-900 rounded-lg shadow-lg p-8 flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
              <h3 className="text-2xl font-bold text-white mb-4">iOS</h3>
              <p className="text-gray-400 mb-6">Téléchargez l'application pour votre iPhone ou iPad sur l'App Store.</p>
              <button
                disabled
                className="mt-auto bg-gray-700 text-gray-400 font-bold py-3 px-6 rounded-lg flex items-center cursor-not-allowed"
              >
                <Download className="mr-2" size={20} />
                Bientôt disponible
              </button>
            </div>

            {/* Android App */}
            <div className="bg-gray-900 rounded-lg shadow-lg p-8 flex flex-col items-center text-center transform hover:scale-105 transition-transform duration-300">
              <h3 className="text-2xl font-bold text-white mb-4">Android</h3>
              <p className="text-gray-400 mb-6">Téléchargez l'application pour votre appareil Android sur le Google Play Store.</p>
              <button
                disabled
                className="mt-auto bg-gray-700 text-gray-400 font-bold py-3 px-6 rounded-lg flex items-center cursor-not-allowed"
              >
                <Download className="mr-2" size={20} />
                Bientôt disponible
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
