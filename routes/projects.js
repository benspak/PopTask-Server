const express = require('express');
const router = express.Router();

// In-memory storage for projects (replace with database in production)
let projects = [
  {
    id: 'marketing',
    name: 'Marketing',
    description: 'Campaign management & analytics',
    color: '#3182CE',
    createdAt: new Date().toISOString()
  },
  {
    id: 'techdev',
    name: 'TechDev',
    description: 'Development & technical tasks',
    color: '#38A169',
    createdAt: new Date().toISOString()
  },
  {
    id: 'design',
    name: 'Design',
    description: 'UI/UX & creative work',
    color: '#D69E2E',
    createdAt: new Date().toISOString()
  },
  {
    id: 'sales',
    name: 'Sales',
    description: 'Client relations & deals',
    color: '#E53E3E',
    createdAt: new Date().toISOString()
  }
];

// Get all projects
router.get('/', (req, res) => {
  try {
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get project by ID
router.get('/:id', (req, res) => {
  try {
    const project = projects.find(p => p.id === req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }
    res.json({
      success: true,
      data: project
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Create new project
router.post('/', (req, res) => {
  try {
    const { id, name, description, color } = req.body;

    if (!id || !name) {
      return res.status(400).json({
        success: false,
        error: 'Project ID and name are required'
      });
    }

    // Check if project already exists
    if (projects.find(p => p.id === id)) {
      return res.status(400).json({
        success: false,
        error: 'Project with this ID already exists'
      });
    }

    const newProject = {
      id,
      name,
      description: description || '',
      color: color || '#3182CE',
      createdAt: new Date().toISOString()
    };

    projects.push(newProject);

    res.status(201).json({
      success: true,
      data: newProject,
      message: 'Project created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update project
router.put('/:id', (req, res) => {
  try {
    const projectIndex = projects.findIndex(p => p.id === req.params.id);
    if (projectIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    const { name, description, color } = req.body;

    projects[projectIndex] = {
      ...projects[projectIndex],
      name: name || projects[projectIndex].name,
      description: description !== undefined ? description : projects[projectIndex].description,
      color: color || projects[projectIndex].color
    };

    res.json({
      success: true,
      data: projects[projectIndex],
      message: 'Project updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete project
router.delete('/:id', (req, res) => {
  try {
    const projectIndex = projects.findIndex(p => p.id === req.params.id);
    if (projectIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    const deletedProject = projects.splice(projectIndex, 1)[0];

    res.json({
      success: true,
      data: deletedProject,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
