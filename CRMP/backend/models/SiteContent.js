const mongoose = require('mongoose');

const siteContentSchema = new mongoose.Schema({
  section: {
    type: String,
    required: true,
    unique: true,
    enum: [
      'header',
      'hero',
      'features', 
      'services',
      'testimonials',
      'contact',
      'footer',
      'about',
      'stats'
    ]
  },
  title: {
    type: String,
    required: true
  },
  subtitle: String,
  description: String,
  content: {
    type: mongoose.Schema.Types.Mixed // Pour stocker du contenu flexible
  },
  images: [{
    url: String,
    alt: String,
    caption: String
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  order: {
    type: Number,
    default: 0
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('SiteContent', siteContentSchema);