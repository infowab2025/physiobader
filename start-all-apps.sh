#!/bin/bash

echo "🚀 Démarrage de toutes les applications PhysioBader..."

# Arrêter tous les processus existants
pm2 delete all 2>/dev/null

echo "📦 Installation des dépendances..."

# Backends
echo "Installing CRM backend dependencies..."
cd ~/physiobader-v0/CRM/backend && npm install --quiet

echo "Installing CRMP backend dependencies..."
cd ~/physiobader-v0/CRMP/backend && npm install --quiet

# Frontends
echo "Installing CRM frontend dependencies..."
cd ~/physiobader-v0/CRM/frontend && npm install --quiet

echo "Installing CRMP frontend dependencies..."
cd ~/physiobader-v0/CRMP/frontend && npm install --quiet

echo "🔧 Démarrage des backends..."

# Démarrer le backend CRM (port 9000)
cd ~/physiobader-v0/CRM/backend
pm2 start server.js --name "crm-backend" \
  --log-date-format "YYYY-MM-DD HH:mm:ss" \
  --log "~/physiobader/logs/crm-backend.log" \
  --error "~/physiobader/logs/crm-backend-error.log" \
  --output "~/physiobader/logs/crm-backend-out.log" \
  --time

# Démarrer le backend CRMP (port 7000)
cd ~/physiobader-v0/CRMP/backend
pm2 start server.js --name "crmp-backend" \
  --log-date-format "YYYY-MM-DD HH:mm:ss" \
  --log "~/physiobader/logs/crmp-backend.log" \
  --error "~/physiobader/logs/crmp-backend-error.log" \
  --output "~/physiobader/logs/crmp-backend-out.log" \
  --time

echo "⚛️  Démarrage des frontends..."

# Démarrer le frontend CRM (port 3000)
cd ~/physiobader-v0/CRM/frontend
pm2 start "npm run dev" --name "crm-frontend" \
  --log-date-format "YYYY-MM-DD HH:mm:ss" \
  --log "~/physiobader/logs/crm-frontend.log" \
  --error "~/physiobader/logs/crm-frontend-error.log" \
  --output "~/physiobader/logs/crm-frontend-out.log" \
  --time

# Démarrer le frontend CRMP (port 4000)
cd ~/physiobader-v0/CRMP/frontend
pm2 start "npm run dev" --name "crmp-frontend" \
  --log-date-format "YYYY-MM-DD HH:mm:ss" \
  --log "~/physiobader/logs/crmp-frontend.log" \
  --error "~/physiobader/logs/crmp-frontend-error.log" \
  --output "~/physiobader/logs/crmp-frontend-out.log" \
  --time

echo ""
echo "✅ Toutes les applications sont démarrées !"
echo ""
echo "📊 Statut des applications :"
pm2 list
echo ""
echo "🌐 Accès aux applications :"
echo "   • CRM Frontend:  http://154.146.250.249:3000"
echo "   • CRM Backend:   http://154.146.250.249:9000/api/health"
echo "   • CRMP Frontend: http://154.146.250.249:4000"
echo "   • CRMP Backend:  http://154.146.250.249:7000/api/health"
echo ""
echo "📋 Commandes utiles :"
echo "   pm2 logs                      # Voir tous les logs"
echo "   pm2 monit                     # Monitor en temps réel"
echo "   pm2 restart all               # Redémarrer toutes les applications"
echo "   pm2 save                      # Sauvegarder la configuration"
echo ""
echo "📁 Logs disponibles dans : ~/physiobader/logs/"
