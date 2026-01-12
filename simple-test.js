console.log('Script started');

const axios = require('axios');
require('dotenv').config();

console.log('Modules loaded');
console.log('API Key present:', !!process.env.HEYGEN_API_KEY);

async function test() {
  console.log('Test function called');
  
  if (!process.env.HEYGEN_API_KEY) {
    console.log('ERROR: No API key found in environment');
    console.log('Make sure .env file exists and contains HEYGEN_API_KEY=your_key_here');
    return;
  }
  
  console.log('Making API request...');
  
  try {
    const response = await axios.get(
      'https://api.heygen.com/v2/avatars',
      {
        headers: {
          'x-api-key': process.env.HEYGEN_API_KEY
        }
      }
    );
    console.log('Success! Response:', response.data);
  } catch (error) {
    console.log('Error:', error.response?.status, error.response?.data || error.message);
  }
}

test().then(() => {
  console.log('Test completed');
}).catch(err => {
  console.log('Test failed:', err);
});