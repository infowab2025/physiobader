const mongoose = require('mongoose');

const publicServiceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true
  },
  category: {
    type: String,
    required: true,
    enum: ['reeducation', 'amincissement', 'cupping', 'cryotherapie', 'soins_visage', 'laser', 'drainage']
  },
  shortDescription: {
    type: String,
    required: true,
    maxlength: 200
  },
  fullDescription: {
    type: String,
    required: true
  },
  benefits: [String],
  price: {
    type: Number,
    required: true,
    min: 0
  },
  originalPrice: Number,
  duration: {
    type: Number,
    required: true,
    min: 15
  },
  images: [{
    url: String,
    alt: String,
    isPrimary: { type: Boolean, default: false }
  }],
  icon: {
    type: String,
    default: 'Heart'
  },
  color: {
    type: String,
    default: 'bg-blue-500'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    default: 0
  },
  seo: {
    metaTitle: String,
    metaDescription: String,
    keywords: [String]
  }
}, {
  timestamps: true
});

// Générer automatiquement le slug
publicServiceSchema.pre('save', function(next) {
  if (this.isModified('name')) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  next();
});

module.exports = mongoose.model('PublicService', publicServiceSchema);