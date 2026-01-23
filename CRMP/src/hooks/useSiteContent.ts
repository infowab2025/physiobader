import { useState, useEffect } from 'react';
import { apiClient } from '../contexts/AuthContext';

interface SiteContent {
  _id?: string;
  section: string;
  title: string;
  subtitle?: string;
  description?: string;
  content?: any;
  images?: Array<{
    url: string;
    alt: string;
    caption?: string;
  }>;
  isActive: boolean;
  order: number;
}

interface PublicService {
  _id?: string;
  name: string;
  slug: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  benefits: string[];
  price: number;
  originalPrice?: number;
  duration: number;
  images: Array<{
    url: string;
    alt: string;
    isPrimary: boolean;
  }>;
  icon: string;
  color: string;
  isActive: boolean;
  isFeatured: boolean;
  order: number;
}

interface SiteSettings {
  siteName: string;
  tagline: string;
  logo?: {
    url: string;
    alt: string;
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  contact: {
    address: {
      street: string;
      city: string;
      postalCode: string;
      country: string;
    };
    phone: string;
    email: string;
    hours?: any;
  };
  social?: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
  };
}

export const useSiteContent = () => {
  const [contents, setContents] = useState<SiteContent[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSiteData();
  }, []);

  const fetchSiteData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [contentRes, servicesRes, settingsRes] = await Promise.all([
        apiClient.get('/site/content'),
        apiClient.get('/site/services'),
        apiClient.get('/site/settings')
      ]);
      
      // Ensure contents is always an array
      setContents(Array.isArray(contentRes.data) ? contentRes.data : []);
      // Ensure services is always an array
      setServices(Array.isArray(servicesRes.data) ? servicesRes.data : []);
      setSettings(settingsRes.data);
    } catch (err: any) {
      const message = err.message === 'Network Error'
        ? 'API injoignable. Assurez-vous que le backend tourne sur http://154.146.250.249:9000.'
        : err.response?.data?.message || 'Erreur lors du chargement';
      setError(message);
      console.error('Erreur lors du chargement des données du site:', err);
      // Reset to empty arrays on error to prevent TypeError
      setContents([]);
      setServices([]);
    } finally {
      setLoading(false);
    }
  };

  const getContentBySection = (section: string): SiteContent | null => {
    return contents.find(content => content.section === section && content.isActive) || null;
  };

  const getServicesByCategory = (category?: string): PublicService[] => {
    let filteredServices = services.filter(service => service.isActive);
    
    if (category) {
      filteredServices = filteredServices.filter(service => service.category === category);
    }
    
    return filteredServices.sort((a, b) => a.order - b.order);
  };

  const getFeaturedServices = (): PublicService[] => {
    return services
      .filter(service => service.isActive && service.isFeatured)
      .sort((a, b) => a.order - b.order);
  };

  return {
    contents,
    services,
    settings,
    loading,
    error,
    getContentBySection,
    getServicesByCategory,
    getFeaturedServices,
    refetch: fetchSiteData
  };
};
