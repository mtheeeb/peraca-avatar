const axios = require('axios');
require('dotenv').config();

console.log('=== HeyGen API Key Checker ===\n');

const apiKey = process.env.HEYGEN_API_KEY;

if (!apiKey) {
  console.error('No API key found in environment');
  process.exit(1);
}

console.log('API Key details:');
console.log('- Length:', apiKey.length);
console.log('- First 10 chars:', apiKey.substring(0, 10));
console.log('- Last 5 chars:', apiKey.substring(apiKey.length - 5));
console.log('- Contains spaces:', apiKey.includes(' '));
console.log('- Contains newlines:', apiKey.includes('\n'));

// Try different endpoints to see which work
async function tryEndpoints() {
  const endpoints = [
    {
      name: 'Get User Info',
      method: 'GET',
      url: 'https://api.heygen.com/v1/user.info'
    },
    {
      name: 'List Avatars (v2)',
      method: 'GET',
      url: 'https://api.heygen.com/v2/avatars'
    },
    {
      name: 'List Interactive Avatars',
      method: 'GET',
      url: 'https://api.heygen.com/v1/interactive_avatars'
    },
    {
      name: 'List Videos',
      method: 'GET',
      url: 'https://api.heygen.com/v1/video.list'
    }
  ];

  console.log('\n=== Testing Endpoints ===\n');

  for (const endpoint of endpoints) {
    console.log(`Testing: ${endpoint.name}`);
    console.log(`URL: ${endpoint.url}`);
    
    try {
      const response = await axios({
        method: endpoint.method,
        url: endpoint.url,
        headers: {
          'x-api-key': apiKey,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ Success!');
      console.log('Response:', JSON.stringify(response.data, null, 2).substring(0, 200) + '...\n');
    } catch (error) {
      console.log('❌ Failed');
      console.log('Status:', error.response?.status);
      console.log('Error:', error.response?.data || error.message);
      console.log('');
    }
  }
}

// Also try with different header formats
async function tryHeaderFormats() {
  console.log('\n=== Testing Header Formats ===\n');
  
  const headerFormats = [
    { 'x-api-key': apiKey },
    { 'X-API-Key': apiKey },
    { 'X-Api-Key': apiKey },
    { 'Authorization': `Bearer ${apiKey}` },
    { 'api-key': apiKey }
  ];
  
  for (let i = 0; i < headerFormats.length; i++) {
    console.log(`Format ${i + 1}:`, Object.keys(headerFormats[i])[0]);
    
    try {
      const response = await axios.get('https://api.heygen.com/v1/user.info', {
        headers: {
          ...headerFormats[i],
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ This format works!');
      console.log('User info:', response.data);
      break;
    } catch (error) {
      console.log('❌ Failed\n');
    }
  }
}

async function main() {
  await tryEndpoints();
  await tryHeaderFormats();
  
  console.log('\n=== Suggestions ===');
  console.log('1. If all requests fail with 401, your API key is invalid or expired');
  console.log('2. Check your HeyGen dashboard at https://app.heygen.com/api-key');
  console.log('3. Make sure you have the correct plan (Streaming API requires specific plans)');
  console.log('4. Try regenerating your API key in the HeyGen dashboard');
}

main();