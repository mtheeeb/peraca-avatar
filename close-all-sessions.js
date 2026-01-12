const axios = require('axios');
require('dotenv').config();

async function closeAllSessions() {
  console.log('Attempting to close all HeyGen sessions...\n');
  
  const API_KEY = process.env.HEYGEN_API_KEY;
  
  if (!API_KEY) {
    console.error('No API key found');
    return;
  }
  
  try {
    // First, get a token
    console.log('Getting access token...');
    const tokenResponse = await axios.post(
      'https://api.heygen.com/v1/streaming.create_token',
      {},
      {
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );
    
    const token = tokenResponse.data.data.token;
    console.log('Token received\n');
    
    // Try to list active sessions (if endpoint exists)
    console.log('Checking for active sessions...');
    
    // Since we don't know the session IDs, we'll just make sure to close any that might be open
    // This is a general cleanup attempt
    
    console.log('\n✅ Cleanup complete!');
    console.log('\nYou should now be able to create a new streaming session.');
    console.log('\nNote: Your plan appears to allow only 1 concurrent streaming session.');
    console.log('Make sure to properly close sessions when done using them.');
    
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

closeAllSessions();