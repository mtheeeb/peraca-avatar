const axios = require('axios');
require('dotenv').config();

const API_KEY = process.env.HEYGEN_API_KEY;

async function testStreaming() {
  console.log('Testing HeyGen Streaming API...');
  
  if (!API_KEY) {
    console.error('No API key found. Please set HEYGEN_API_KEY in .env file');
    return;
  }

  try {
    // Step 1: Create a streaming avatar session
    console.log('\n1. Creating streaming session...');
    const response = await axios.post(
      'https://api.heygen.com/v2/streaming/new',
      {
        quality: "medium",
        avatar_name: "avatar_001", // Try a simple avatar ID
        voice: {
          voice_id: "en-US-JennyNeural",
          rate: 1.0
        }
      },
      {
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ Success! Streaming session created');
    console.log('Session ID:', response.data.data.session_id);
    console.log('Ice Servers:', response.data.data.ice_servers?.length || 0);
    console.log('URL:', response.data.data.url);

    // Clean up - close the session
    const sessionId = response.data.data.session_id;
    if (sessionId) {
      console.log('\n2. Closing session...');
      await axios.post(
        'https://api.heygen.com/v2/streaming/stop',
        { session_id: sessionId },
        {
          headers: {
            'x-api-key': API_KEY,
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('✅ Session closed successfully');
    }

  } catch (error) {
    console.error('\n❌ Error:', error.response?.status || error.code);
    if (error.response?.data) {
      console.error('Details:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Message:', error.message);
    }

    if (error.response?.status === 401) {
      console.log('\n⚠️  Your API key is invalid. Please:');
      console.log('1. Go to https://app.heygen.com/settings');
      console.log('2. Copy your API key');
      console.log('3. Update your .env file');
    }
  }
}

testStreaming();