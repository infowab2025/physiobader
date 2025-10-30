const mongoose = require('mongoose');

const siteSettingsSchema = new mongoose.Schema({
  siteName: {
    type: String,
    required: true,
    default: 'KinéCare'
  },
  tagline: {
    type: String,
    default: 'Centre de Kinésithérapie et Bien-être'
  },
  logo: {
    url: String,
    alt: String
  },
  favicon: String,
  colors: {
    primary: { type: String, default: '#0A3A9C' },
    secondary: { type: String, default: '#303030' },
    accent: { type: String, default: '#C2784B' }
  },
  contact: {
    address: {
      street: String,
      city: String,
      postalCode: String,
      country: String
    },
    phone: String,
    email: String,
    hours: {
      monday: { start: String, end: String, isOpen: Boolean },
      tuesday: { start: String, end: String, isOpen: Boolean },
      wednesday: { start: String, end: String, isOpen: Boolean },
      thursday: { start: String, end: String, isOpen: Boolean },
      friday: { start: String, end: String, isOpen: Boolean },
      saturday: { start: String, end: String, isOpen: Boolean },
      sunday: { start: String, end: String, isOpen: Boolean }
    }
  },
  social: {
    facebook: String,
    instagram: String,
    linkedin: String,
    twitter: String
  },
  analytics: {
    googleAnalyticsId: String,
    facebookPixelId: String
  },
  seo: {
    defaultMetaTitle: String,
    defaultMetaDescription: String,
    keywords: [String]
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);