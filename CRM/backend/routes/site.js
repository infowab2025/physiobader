const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getSiteContent,
  getPublicServices,
  getSiteSettings,
  updateSiteContent,
  createPublicService,
  updatePublicService,
  deletePublicService,
  updateSiteSettings
} = require('../controllers/siteContentController');

const router = express.Router();

// Routes publiques
router.get('/content', getSiteContent);
router.get('/services', getPublicServices);
router.get('/settings', getSiteSettings);

// Routes admin
router.put('/content/:section', [
  auth,
  authorize('admin'),
  body('title').notEmpty().withMessage('Le titre est requis')
], updateSiteContent);

router.post('/services', [
  auth,
  authorize('admin'),
  body('name').notEmpty().withMessage('Le nom est requis'),
  body('category').isIn(['reeducation', 'amincissement', 'cupping', 'cryotherapie', 'soins_visage', 'laser', 'drainage']).withMessage('Catégorie invalide'),
  body('shortDescription').notEmpty().withMessage('Description courte requise'),
  body('fullDescription').notEmpty().withMessage('Description complète requise'),
  body('price').isNumeric().withMessage('Prix invalide'),
  body('duration').isInt({ min: 15 }).withMessage('Durée invalide')
], createPublicService);

router.put('/services/:id', [
  auth,
  authorize('admin')
], updatePublicService);

router.delete('/services/:id', [
  auth,
  authorize('admin')
], deletePublicService);

router.put('/settings', [
  auth,
  authorize('admin')
], updateSiteSettings);

module.exports = router;