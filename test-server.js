const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const axios = require('axios');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

console.log('Starting test server...');
console.log('API Key present:', !!process.env.HEYGEN_API_KEY);
console.log('API Key length:', process.env.HEYGEN_API_KEY ? process.env.HEYGEN_API_KEY.length : 0);

// Test endpoint
app.get('/test', (req, res) => {
  res.json({ 
    message: 'Server is working!',
    apiKeyPresent: !!process.env.HEYGEN_API_KEY
  });
});

// Get API key endpoint (for testing)
app.get('/api/get-api-key', (req, res) => {
  res.json({ apiKey: process.env.HEYGEN_API_KEY });
});

// Token endpoint
app.post('/api/get-access-token', async (req, res) => {
  console.log('Token endpoint called');
  
  if (!process.env.HEYGEN_API_KEY) {
    console.error('No API key in environment');
    return res.status(500).json({ 
      error: 'No API key configured',
      details: 'HEYGEN_API_KEY not found in environment variables'
    });
  }
  
  try {
    console.log('Calling HeyGen API...');
    const response = await axios.post(
      'https://api.heygen.com/v1/streaming.create_token',
      {},
      {
        headers: {
          'x-api-key': process.env.HEYGEN_API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('Token created successfully');
    res.json({ 
      token: response.data.data.token,
      expiration: response.data.data.expiration 
    });
    
  } catch (error) {
    console.error('Token creation error:', error.response?.status, error.response?.data);
    res.status(500).json({ 
      error: 'Failed to create token',
      status: error.response?.status,
      details: error.response?.data || error.message 
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Test server running on http://localhost:${PORT}`);
  console.log(`Test the server at: http://localhost:${PORT}/test`);
  console.log(`Test the simple avatar at: http://localhost:${PORT}/simple-test.html`);
});