#!/bin/bash

echo "🚀 Déploiement complet de PhysioBader..."

# 1. Mettre à jour les configurations
echo "📝 Mise à jour des configurations..."
cp ~/physiobader/CRM/backend/.env ~/physiobader/CRM/backend/.env.backup
cp ~/physiobader/CRMP/backend/.env ~/physiobader/CRMP/backend/.env.backup

# 2. Arrêter les applications
echo "🛑 Arrêt des applications..."
pm2 stop all 2>/dev/null || true

# 3. Installer les dépendances
echo "📦 Installation des dépendances..."
cd ~/physiobader/CRM/backend && npm ci --only=production
cd ~/physiobader/CRMP/backend && npm ci --only=production
cd ~/physiobader/CRM/frontend && npm ci
cd ~/physiobader/CRMP/frontend && npm ci

# 4. Build des frontends (optionnel pour production)
echo "🔨 Build des applications frontend..."
cd ~/physiobader/CRM/frontend && npm run build
cd ~/physiobader/CRMP/frontend && npm run build

# 5. Configurer Nginx
echo "🌐 Configuration de Nginx..."
sudo cp ~/physiobader/nginx.conf /etc/nginx/sites-available/physiobader
sudo ln -sf /etc/nginx/sites-available/physiobader /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# 6. Tester Nginx
sudo nginx -t && sudo systemctl restart nginx

# 7. Démarrer les applications
echo "🚀 Démarrage des applications..."
cd ~/physiobader
pm2 delete all 2>/dev/null || true

# Backends
cd ~/physiobader/CRM/backend
pm2 start server.js --name "crm-backend" --log ~/physiobader/logs/crm-backend.log --error ~/physiobader/logs/crm-backend-error.log --output ~/physiobader/logs/crm-backend-out.log --time

cd ~/physiobader/CRMP/backend
pm2 start server.js --name "crmp-backend" --log ~/physiobader/logs/crmp-backend.log --error ~/physiobader/logs/crmp-backend-error.log --output ~/physiobader/logs/crmp-backend-out.log --time

# Frontends (mode développement)
cd ~/physiobader/CRM/frontend
pm2 start "npm run dev" --name "crm-frontend" --log ~/physiobader/logs/crm-frontend.log --error ~/physiobader/logs/crm-frontend-error.log --output ~/physiobader/logs/crm-frontend-out.log --time

cd ~/physiobader/CRMP/frontend
pm2 start "npm run dev" --name "crmp-frontend" --log ~/physiobader/logs/crmp-frontend.log --error ~/physiobader/logs/crmp-frontend-error.log --output ~/physiobader/logs/crmp-frontend-out.log --time

# 8. Sauvegarder PM2
pm2 save
pm2 startup

echo ""
echo "✅ Déploiement terminé !"
echo ""
echo "🌐 Applications disponibles :"
echo "   • CRM:  http://35.235.247.33/crm"
echo "   • CRMP: http://35.235.247.33/crmp"
echo ""
echo "📊 Vérification :"
curl -s http://35.235.247.33/crm/api/health | python3 -m json.tool || echo "CRM API non disponible"
curl -s http://35.235.247.33/crmp/api/health | python3 -m json.tool || echo "CRMP API non disponible"
