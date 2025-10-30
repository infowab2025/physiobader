const { validationResult } = require('express-validator');
const SiteContent = require('../models/SiteContent');
const PublicService = require('../models/PublicService');
const SiteSettings = require('../models/SiteSettings');

// @desc    Get all site content
// @route   GET /api/site/content
// @access  Public
const getSiteContent = async (req, res) => {
  try {
    const { section } = req.query;
    const filter = { isActive: true };
    
    if (section) filter.section = section;

    const content = await SiteContent.find(filter).sort({ order: 1 });
    res.json(content);
  } catch (error) {
    console.error('Get site content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get public services for site vitrine
// @route   GET /api/site/services
// @access  Public
const getPublicServices = async (req, res) => {
  try {
    const { category, featured } = req.query;
    const filter = { isActive: true };
    
    if (category) filter.category = category;
    if (featured === 'true') filter.isFeatured = true;

    const services = await PublicService.find(filter).sort({ order: 1, createdAt: -1 });
    res.json(services);
  } catch (error) {
    console.error('Get public services error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get site settings
// @route   GET /api/site/settings
// @access  Public
const getSiteSettings = async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    
    if (!settings) {
      // Créer des paramètres par défaut
      settings = new SiteSettings({
        siteName: 'KinéCare',
        tagline: 'Centre de Kinésithérapie et Bien-être',
        contact: {
          address: {
            street: '123 Avenue de la Santé',
            city: 'Paris',
            postalCode: '75000',
            country: 'France'
          },
          phone: '01 23 45 67 89',
          email: 'contact@kinecare.fr',
          hours: {
            monday: { start: '08:00', end: '19:00', isOpen: true },
            tuesday: { start: '08:00', end: '19:00', isOpen: true },
            wednesday: { start: '08:00', end: '19:00', isOpen: true },
            thursday: { start: '08:00', end: '19:00', isOpen: true },
            friday: { start: '08:00', end: '19:00', isOpen: true },
            saturday: { start: '09:00', end: '17:00', isOpen: true },
            sunday: { start: '10:00', end: '16:00', isOpen: false }
          }
        }
      });
      await settings.save();
    }
    
    res.json(settings);
  } catch (error) {
    console.error('Get site settings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update site content
// @route   PUT /api/site/content/:section
// @access  Private (Admin only)
const updateSiteContent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { section } = req.params;
    const updateData = req.body;

    const content = await SiteContent.findOneAndUpdate(
      { section },
      updateData,
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      message: 'Contenu mis à jour avec succès',
      content
    });
  } catch (error) {
    console.error('Update site content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create or Update a public service (upsert)
// @route   POST /api/site/services
// @access  Private (Admin only)
const createPublicService = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, slug, ...serviceData } = req.body;

  try {
    const searchKey = slug ? { slug } : { name };
    
    const existingService = await PublicService.findOne(searchKey);

    if (existingService) {
      // Update existing service
      const updatedService = await PublicService.findByIdAndUpdate(
        existingService._id,
        { name, ...serviceData },
        { new: true, runValidators: true }
      );
      return res.json({
        message: 'Service mis à jour avec succès',
        service: updatedService
      });
    } else {
      // Create new service
      const newService = new PublicService({ name, slug, ...serviceData });
      await newService.save();
      return res.status(201).json({
        message: 'Service créé avec succès',
        service: newService
      });
    }
  } catch (error) {
    console.error('Upsert public service error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update public service
// @route   PUT /api/site/services/:id
// @access  Private (Admin only)
const updatePublicService = async (req, res) => {
  try {
    const service = await PublicService.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!service) {
      return res.status(404).json({ message: 'Service non trouvé' });
    }

    res.json({
      message: 'Service mis à jour avec succès',
      service
    });
  } catch (error) {
    console.error('Update public service error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete public service
// @route   DELETE /api/site/services/:id
// @access  Private (Admin only)
const deletePublicService = async (req, res) => {
  try {
    const service = await PublicService.findByIdAndDelete(req.params.id);
    
    if (!service) {
      return res.status(404).json({ message: 'Service non trouvé' });
    }

    res.json({ message: 'Service supprimé avec succès' });
  } catch (error) {
    console.error('Delete public service error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update site settings
// @route   PUT /api/site/settings
// @access  Private (Admin only)
const updateSiteSettings = async (req, res) => {
  try {
    const settings = await SiteSettings.findOneAndUpdate(
      {},
      req.body,
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      message: 'Paramètres mis à jour avec succès',
      settings
    });
  } catch (error) {
    console.error('Update site settings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getSiteContent,
  getPublicServices,
  getSiteSettings,
  updateSiteContent,
  createPublicService,
  updatePublicService,
  deletePublicService,
  updateSiteSettings
};