#!/bin/bash

echo "🌐 Configuration de Nginx pour PhysioBader..."

# Arrêter Nginx temporairement
sudo systemctl stop nginx

# Sauvegarder l'ancienne configuration
sudo cp /etc/nginx/sites-available/default /etc/nginx/sites-available/default.backup 2>/dev/null || true

# Supprimer les anciennes configurations
sudo rm -f /etc/nginx/sites-enabled/default
sudo rm -f /etc/nginx/sites-enabled/physiobader 2>/dev/null

# Copier la nouvelle configuration
sudo cp /tmp/physiobader-nginx.conf /etc/nginx/sites-available/physiobader

# Activer la configuration
sudo ln -sf /etc/nginx/sites-available/physiobader /etc/nginx/sites-enabled/

# Tester la configuration
echo "🔍 Test de la configuration Nginx..."
sudo nginx -t

if [ $? -eq 0 ]; then
    # Redémarrer Nginx
    echo "✅ Configuration valide. Redémarrage de Nginx..."
    sudo systemctl start nginx
    sudo systemctl enable nginx
    
    echo ""
    echo "🎉 Nginx configuré avec succès !"
    echo ""
    echo "📊 Applications disponibles :"
    echo "   • CRM:  http://35.235.247.33/crm"
    echo "   • CRMP: http://35.235.247.33/crmp"
    echo ""
    echo "🔧 Vérification du statut :"
    sudo systemctl status nginx --no-pager
    
    echo ""
    echo "📋 Logs Nginx :"
    echo "   sudo tail -f /var/log/nginx/access.log"
    echo "   sudo tail -f /var/log/nginx/error.log"
else
    echo "❌ Erreur dans la configuration Nginx. Vérifiez les logs."
    exit 1
fi
