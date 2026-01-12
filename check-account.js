const axios = require('axios');
require('dotenv').config();

async function checkAccount() {
  console.log('Checking HeyGen account status...\n');
  
  const API_KEY = process.env.HEYGEN_API_KEY;
  
  if (!API_KEY) {
    console.error('No API key found');
    return;
  }
  
  // Test different endpoints to understand account status
  const tests = [
    {
      name: 'Check Remaining Quota',
      url: 'https://api.heygen.com/v1/remaining_quota',
      method: 'GET'
    },
    {
      name: 'Check User Info',
      url: 'https://api.heygen.com/v1/user.info',
      method: 'GET'
    },
    {
      name: 'List Active Sessions',
      url: 'https://api.heygen.com/v1/streaming.list',
      method: 'GET'
    },
    {
      name: 'Check Video Credits',
      url: 'https://api.heygen.com/v1/video_quota',
      method: 'GET'
    }
  ];
  
  for (const test of tests) {
    console.log(`\nTesting: ${test.name}`);
    console.log(`URL: ${test.url}`);
    
    try {
      const response = await axios({
        method: test.method,
        url: test.url,
        headers: {
          'x-api-key': API_KEY
        }
      });
      
      console.log('✅ Success!');
      console.log('Response:', JSON.stringify(response.data, null, 2));
      
    } catch (error) {
      console.log('❌ Failed');
      if (error.response) {
        console.log('Status:', error.response.status);
        console.log('Error:', error.response.data);
      } else {
        console.log('Error:', error.message);
      }
    }
  }
  
  // Try to force close any sessions
  console.log('\n\n=== Attempting to close all possible sessions ===');
  
  // Try different session IDs that might be stuck
  const possibleSessions = [
    'default',
    'session_1',
    'test_session'
  ];
  
  for (const sessionId of possibleSessions) {
    try {
      console.log(`\nTrying to close session: ${sessionId}`);
      
      await axios.post(
        'https://api.heygen.com/v1/streaming.stop',
        { session_id: sessionId },
        {
          headers: {
            'x-api-key': API_KEY,
            'Content-Type': 'application/json'
          }
        }
      );
      
      console.log('✅ Closed successfully');
      
    } catch (error) {
      // This is expected if session doesn't exist
      console.log('❌ Not found or already closed');
    }
  }
  
  console.log('\n\n=== RECOMMENDATIONS ===');
  console.log('1. If you see "Concurrent limit reached", you may need to:');
  console.log('   - Contact HeyGen support to clear stuck sessions');
  console.log('   - Wait up to 24 hours for sessions to auto-expire');
  console.log('   - Check your HeyGen dashboard for active sessions');
  console.log('\n2. Your Pro API plan includes:');
  console.log('   - Video Generation API ✅');
  console.log('   - Streaming Avatar API ✅');
  console.log('   - But only 1 concurrent streaming session');
  console.log('\n3. Alternative: Use Interactive Avatars instead of Streaming');
}

checkAccount();