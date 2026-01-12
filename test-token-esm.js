import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

async function testTokenCreation() {
  console.log('Testing HeyGen Streaming Avatar token creation...\n');
  
  const API_KEY = process.env.HEYGEN_API_KEY;
  
  if (!API_KEY) {
    console.error('No API key found in .env');
    return;
  }
  
  console.log('Using API key:', API_KEY.substring(0, 20) + '...');
  
  try {
    console.log('Calling token endpoint...');
    const response = await axios.post(
      'https://api.heygen.com/v1/streaming.create_token',
      {},
      {
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('\n✅ Success! Token created');
    console.log('Response:', JSON.stringify(response.data, null, 2));
    
    if (response.data.data && response.data.data.token) {
      console.log('\nToken:', response.data.data.token.substring(0, 50) + '...');
      console.log('This confirms your API key has Streaming Avatar access!');
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.response?.status);
    if (error.response?.data) {
      console.error('Details:', JSON.stringify(error.response.data, null, 2));
    }
    
    if (error.response?.status === 404) {
      console.log('\nThe endpoint might be different. Let me try alternative endpoints...');
      
      // Try alternative endpoints
      const alternatives = [
        'https://api.heygen.com/v1/streaming/token',
        'https://api.heygen.com/v2/streaming/token',
        'https://api.heygen.com/v1/streaming_avatar/create_token'
      ];
      
      for (const url of alternatives) {
        console.log(`\nTrying: ${url}`);
        try {
          const altResponse = await axios.post(url, {}, {
            headers: {
              'x-api-key': API_KEY,
              'Content-Type': 'application/json'
            }
          });
          console.log('✅ This endpoint works!');
          console.log('Response:', JSON.stringify(altResponse.data, null, 2));
          break;
        } catch (altError) {
          console.log(`❌ Failed: ${altError.response?.status}`);
        }
      }
    }
  }
}

testTokenCreation();