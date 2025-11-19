# PhysioBader CRM – Notifications WhatsApp

Cette itération ajoute une intégration complète avec l'API WhatsApp Business de Twilio pour la confirmation et le rappel automatique des rendez-vous. Elle introduit également un suivi opérationnel côté admin pour relancer ou clôturer les notifications en échec.

## 1. Prérequis

- Node.js >= 18
- Compte Twilio (accès WhatsApp Business API)
- Identifiants MongoDB (local ou hébergé)

## 2. Variables d'environnement

Fichier `backend/.env` (les valeurs ci-dessous sont des exemples) :

```ini
# Server Configuration
PORT=9000
NODE_ENV=production
MONGODB_URI=mongodb://15.237.107.242:27017/rdvapp

# Twilio WhatsApp Configuration
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886

# Scheduler
REMINDER_WORKER_INTERVAL_MS=60000
DEFAULT_COUNTRY_CODE=+212
# Basculement optionnel
USE_IN_MEMORY_DB=false
SEED_DATABASE=false
ENSURE_BASELINE_DATA=true
# (optionnel) personnaliser les relances automatiques
# NOTIFICATION_RETRY_BACKOFF_MINUTES=5,15,30
# NOTIFICATION_MAX_RETRIES=3
```

Front (Vite) : ajouter les variables dans `src/.env` ou `.env.local` si nécessaire :

```ini
VITE_API_URL=http://15.237.107.242:9000/api
VITE_DEFAULT_COUNTRY_CODE=+212
```

## 3. Configuration Twilio

1. Activer WhatsApp dans la [console Twilio](https://console.twilio.com/).
2. Créer un numéro expéditeur WhatsApp (mode Sandbox possible pour dev).
3. Associer le numéro expéditeur à `TWILIO_WHATSAPP_FROM` (format `whatsapp:+1...`).
4. Récupérer `Account SID` et `Auth Token` dans la console et les placer dans `.env`.
5. (Sandbox) Ajouter vos numéros de test via le code fourni par Twilio.

Au démarrage, l’API tente une requête `client.api.accounts(...).fetch()` pour vérifier les identifiants ; en cas d’échec, un message d’avertissement est logué mais l’application reste fonctionnelle.

## 4. Flux de notifications

- **Confirmation immédiate** : après la création d’un rendez-vous, un message personnalisé est envoyé au patient. Les numéros sont automatiquement normalisés au format international (`DEFAULT_COUNTRY_CODE`).
- **Rappel automatique** : une notification est planifiée 1 heure avant le rendez-vous. Si la date est trop proche, l’envoi est reprogrammé dans la minute suivante.
- **Réessais** : jusqu’à 3 tentatives automatiques avec backoff progressif (5, 15, 30 minutes par défaut). Les relances peuvent être ajustées via `NOTIFICATION_RETRY_BACKOFF_MINUTES`.
- **Réclamations** : après les relances automatiques, une notification de type `claim` est générée pour informer le patient et signaler l’échec dans l’interface admin.

Toutes les notifications sont stockées dans `Notification` avec leurs métadonnées (type, statut, SID Twilio, message, erreurs, nombre de relances, etc.).

## 5. Worker de rappel

Le fichier `backend/services/reminderScheduler.js` lance un cycle toutes les `REMINDER_WORKER_INTERVAL_MS` (60s par défaut) dès que MongoDB est connecté. Il traite toutes les notifications WhatsApp dont le statut est `pending` ou `retried` et dont la date planifiée est échue.

## 6. API REST ajoutée

| Méthode | Route                                   | Description                                                      |
|---------|-----------------------------------------|------------------------------------------------------------------|
| GET     | `/api/notifications?channel=whatsapp`   | Liste filtrable par statut / type / téléphone (admin).           |
| POST    | `/api/notifications/:id/retry`          | Relance immédiate d’une notification en échec (admin).           |
| PATCH   | `/api/notifications/:id/resolve`        | Marque une notification comme traitée avec note facultative.     |
| POST    | `/api/appointments/:id/notify`          | Relance manuelle (confirmation) pour un rendez-vous donné.       |

Les anciennes notifications applicatives restent disponibles via `channel=app`.

## 7. Interface React

- **Gestion des rendez-vous** (`src/components/Appointments/AppointmentManagement.tsx`)
  - Affiche un résumé par type (`confirmation`, `reminder`).
  - L’historique complet des envois est visible dans la modale de détails.
  - Le bouton "Envoyer WhatsApp" reflète immédiatement l’état du dernier envoi.
- **Tableau admin "Notifications WhatsApp"** (`/admin/whatsapp-notifications`)
  - Filtrage par statut, type et numéro de téléphone.
  - Actions rapides : relancer l’envoi, marquer comme résolu.
  - Vue synthétique des erreurs et du nombre de relances.

## 8. Lancement

```bash
# Installer les dépendances
npm run install-all

# (optionnel) injecter les données démo (admin/kine/patient/services)
cd backend
SEED_DATABASE=true node seedData.js
cd ..

# Démarrer backend + frontend (port 9000 pour l'API, 5173 pour le front)
npm run dev
```

Le worker de rappel démarre automatiquement avec le serveur backend.

## 9. Vérifications & tests

- `npm run lint` (frontend) : la base comporte déjà de nombreuses infractions originales. Les nouveaux fichiers respectent les mêmes conventions ; corrigez les erreurs existantes si un lint strict est nécessaire.
- Logs backend : surveiller la console pour vérifier la connexion Twilio et la planification des rappels.

## 10. Points d’attention

- En production, remplacer le numéro sandbox par un numéro WhatsApp Business validé.
- Chaque changement d’heure/date sur un rendez-vous re-planifie automatiquement la notification de rappel.
- En cas d’indisponibilité Twilio, les notifications passent en `failed` et apparaissent dans la vue admin pour reprise manuelle.
- Le seeding automatique est désactivé par défaut (`SEED_DATABASE=false`). Activez-le seulement pour une base vierge ou pour des tests locaux.
- Un contrôle automatique (`ENSURE_BASELINE_DATA=true`) s’assure qu’un admin/kine/patient ainsi qu’un jeu minimal de services, matériel, salles et contenu vitrine existent toujours.
