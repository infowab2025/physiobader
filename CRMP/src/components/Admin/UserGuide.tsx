import React, { useState } from 'react';
import { 
  BookOpen, 
  Users, 
  Calendar, 
  FileText, 
  CreditCard,
  Wrench,
  MessageSquare,
  BarChart3,
  ChevronRight,
  Play,
  CheckCircle
} from 'lucide-react';

interface GuideSection {
  id: string;
  title: string;
  icon: React.ComponentType<any>;
  description: string;
  steps: string[];
  videoUrl?: string;
}

const guideSections: GuideSection[] = [
  {
    id: 'patients',
    title: 'Gestion des Patients',
    icon: Users,
    description: 'Apprenez à créer et gérer les fiches patients',
    steps: [
      'Créer une nouvelle fiche patient avec informations personnelles',
      'Ajouter des documents scannés (ordonnances, imageries)',
      'Assigner un kinésithérapeute au patient',
      'Gérer les documents non accordés avec système de validation'
    ]
  },
  {
    id: 'equipment',
    title: 'Matériel et Équipements',
    icon: Wrench,
    description: 'Gérez votre inventaire de matériel médical',
    steps: [
      'Ajouter un nouvel équipement avec image et description',
      'Associer le matériel aux séances et patients',
      'Suivre l\'utilisation et la maintenance',
      'Gérer les stocks et consommables'
    ]
  },
  {
    id: 'kines',
    title: 'Gestion des Kinésithérapeutes',
    icon: Calendar,
    description: 'Organisez le travail de votre équipe',
    steps: [
      'Créer un profil kinésithérapeute',
      'Attribuer des patients selon disponibilité',
      'Gérer l\'agenda et les indisponibilités',
      'Suivre les performances et statistiques'
    ]
  },
  {
    id: 'ordonnances',
    title: 'Demandes d\'Ordonnance',
    icon: FileText,
    description: 'Système de requêtes vers les médecins',
    steps: [
      'Créer une demande d\'ordonnance pour un patient',
      'Envoyer la requête au médecin rattaché',
      'Suivre le statut de la demande',
      'Gérer l\'historique des demandes'
    ]
  },
  {
    id: 'billing',
    title: 'Facturation Automatique',
    icon: CreditCard,
    description: 'Génération automatique des factures',
    steps: [
      'Configuration des tarifs par séance et matériel',
      'Génération automatique basée sur les séances',
      'Export PDF des factures',
      'Suivi des paiements et relances'
    ]
  },
  {
    id: 'communication',
    title: 'Communication',
    icon: MessageSquare,
    description: 'Envoi de documents et messages',
    steps: [
      'Envoyer des documents aux patients',
      'Créer des messages personnalisés',
      'Assigner des documents du médecin aux patients',
      'Gérer les notifications'
    ]
  }
];

export const UserGuide: React.FC = () => {
  const [activeSection, setActiveSection] = useState<string>('patients');
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());

  const toggleStepCompletion = (sectionId: string, stepIndex: number) => {
    const stepId = `${sectionId}-${stepIndex}`;
    const newCompleted = new Set(completedSteps);
    
    if (newCompleted.has(stepId)) {
      newCompleted.delete(stepId);
    } else {
      newCompleted.add(stepId);
    }
    
    setCompletedSteps(newCompleted);
  };

  const activeGuide = guideSections.find(section => section.id === activeSection);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Guide d'Utilisation</h1>
          <p className="text-secondary-600">Apprenez à utiliser toutes les fonctionnalités du CRM Phsiobader Performance</p>
        </div>
        <div className="flex items-center space-x-2 bg-green-50 text-green-700 px-4 py-2 rounded-lg">
          <BookOpen className="w-5 h-5" />
          <span className="font-medium">Guide Interactif</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Navigation */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
            <h2 className="font-semibold text-secondary-900 mb-4">Sections</h2>
            <nav className="space-y-2">
              {guideSections.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                
                return (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={`w-full flex items-center space-x-3 p-3 rounded-lg text-left transition-colors ${
                      isActive 
                        ? 'bg-primary-50 text-primary-700 border border-primary-200' 
                        : 'hover:bg-gray-50 text-secondary-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{section.title}</span>
                    {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Contenu principal */}
        <div className="lg:col-span-3">
          {activeGuide && (
            <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="flex items-start space-x-4 mb-6">
                <div className="bg-primary-100 p-3 rounded-lg">
                  <activeGuide.icon className="w-6 h-6 text-primary-600" />
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-bold text-secondary-900 mb-2">
                    {activeGuide.title}
                  </h2>
                  <p className="text-secondary-600">
                    {activeGuide.description}
                  </p>
                </div>
              </div>

              {/* Vidéo de démonstration */}
              {activeGuide.videoUrl && (
                <div className="mb-6">
                  <div className="bg-gray-100 rounded-lg p-8 text-center">
                    <Play className="w-12 h-12 text-primary-500 mx-auto mb-4" />
                    <h3 className="font-semibold text-secondary-900 mb-2">Vidéo de Démonstration</h3>
                    <p className="text-secondary-600 mb-4">
                      Regardez cette vidéo pour une démonstration complète
                    </p>
                    <button className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors">
                      Lancer la vidéo
                    </button>
                  </div>
                </div>
              )}

              {/* Étapes */}
              <div>
                <h3 className="font-semibold text-secondary-900 mb-4">Étapes à suivre</h3>
                <div className="space-y-3">
                  {activeGuide.steps.map((step, index) => {
                    const stepId = `${activeGuide.id}-${index}`;
                    const isCompleted = completedSteps.has(stepId);
                    
                    return (
                      <div
                        key={index}
                        className={`flex items-start space-x-3 p-4 rounded-lg border transition-colors ${
                          isCompleted 
                            ? 'bg-green-50 border-green-200' 
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <button
                          onClick={() => toggleStepCompletion(activeGuide.id, index)}
                          className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                            isCompleted
                              ? 'bg-green-500 border-green-500 text-white'
                              : 'border-gray-300 hover:border-primary-500'
                          }`}
                        >
                          {isCompleted && <CheckCircle className="w-4 h-4" />}
                          {!isCompleted && <span className="text-xs font-medium">{index + 1}</span>}
                        </button>
                        <div className="flex-1">
                          <p className={`${isCompleted ? 'text-green-800 line-through' : 'text-secondary-900'}`}>
                            {step}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Progression */}
              <div className="mt-6 p-4 bg-primary-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-primary-700">Progression</span>
                  <span className="text-sm text-primary-600">
                    {Array.from(completedSteps).filter(id => id.startsWith(activeGuide.id)).length} / {activeGuide.steps.length}
                  </span>
                </div>
                <div className="w-full bg-primary-200 rounded-full h-2">
                  <div 
                    className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                    style={{ 
                      width: `${(Array.from(completedSteps).filter(id => id.startsWith(activeGuide.id)).length / activeGuide.steps.length) * 100}%` 
                    }}
                  ></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Aide supplémentaire */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <div className="flex items-start space-x-4">
          <div className="bg-blue-100 p-2 rounded-lg">
            <MessageSquare className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-blue-900 mb-2">Besoin d'aide supplémentaire ?</h3>
            <p className="text-blue-700 mb-4">
              Si vous avez des questions ou rencontrez des difficultés, n'hésitez pas à nous contacter.
            </p>
            <div className="flex space-x-3">
              <button className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors">
                Contacter le Support
              </button>
              <button className="border border-blue-300 text-blue-700 px-4 py-2 rounded-lg hover:bg-blue-100 transition-colors">
                Documentation Complète
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
