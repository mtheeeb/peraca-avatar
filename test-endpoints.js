const axios = require('axios');
require('dotenv').config();

const API_KEY = process.env.HEYGEN_API_KEY;

async function testAllEndpoints() {
  console.log('Testing all HeyGen endpoints to find what works...\n');
  
  if (!API_KEY) {
    console.error('No API key found');
    return;
  }

  const endpoints = [
    // Video Generation APIs (most common)
    { name: 'List Videos', method: 'GET', url: 'https://api.heygen.com/v1/video.list' },
    { name: 'Get Remaining Quota', method: 'GET', url: 'https://api.heygen.com/v1/remaining_quota' },
    { name: 'List Templates', method: 'GET', url: 'https://api.heygen.com/v1/template.list' },
    { name: 'List Avatars (v1)', method: 'GET', url: 'https://api.heygen.com/v1/avatar.list' },
    { name: 'List Voices', method: 'GET', url: 'https://api.heygen.com/v1/voice.list' },
    
    // Streaming/Interactive APIs (requires special access)
    { name: 'Streaming New (v2)', method: 'POST', url: 'https://api.heygen.com/v2/streaming/new', body: {} },
    { name: 'Interactive Avatar List', method: 'GET', url: 'https://api.heygen.com/v1/interactive_avatars' },
    { name: 'Streaming Avatar List', method: 'GET', url: 'https://api.heygen.com/v1/streaming_avatar/list' },
    
    // New Interactive Avatar API
    { name: 'New Token (Interactive)', method: 'POST', url: 'https://api.heygen.com/v1/interactive_avatars/new_token', body: {} },
  ];

  const workingEndpoints = [];
  const failedEndpoints = [];

  for (const endpoint of endpoints) {
    process.stdout.write(`Testing ${endpoint.name}... `);
    
    try {
      const config = {
        method: endpoint.method,
        url: endpoint.url,
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json'
        }
      };
      
      if (endpoint.body) {
        config.data = endpoint.body;
      }
      
      const response = await axios(config);
      console.log('✅ WORKS!');
      workingEndpoints.push({
        ...endpoint,
        sample: JSON.stringify(response.data).substring(0, 100) + '...'
      });
    } catch (error) {
      const status = error.response?.status;
      const message = error.response?.data?.message || error.response?.data?.error?.message || 'Unknown error';
      console.log(`❌ Failed (${status}: ${message})`);
      failedEndpoints.push({
        ...endpoint,
        error: `${status}: ${message}`
      });
    }
  }

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('SUMMARY');
  console.log('='.repeat(50));
  
  if (workingEndpoints.length > 0) {
    console.log('\n✅ WORKING ENDPOINTS:');
    workingEndpoints.forEach(ep => {
      console.log(`\n- ${ep.name}`);
      console.log(`  URL: ${ep.url}`);
      console.log(`  Sample response: ${ep.sample}`);
    });
  } else {
    console.log('\n❌ No working endpoints found!');
  }

  // Determine what type of access you have
  console.log('\n' + '='.repeat(50));
  console.log('ANALYSIS');
  console.log('='.repeat(50));
  
  const hasVideoAPI = workingEndpoints.some(ep => ep.url.includes('video') || ep.url.includes('avatar.list'));
  const hasStreamingAPI = workingEndpoints.some(ep => ep.url.includes('streaming'));
  const hasInteractiveAPI = workingEndpoints.some(ep => ep.url.includes('interactive'));
  
  if (hasStreamingAPI) {
    console.log('✅ You have Streaming API access!');
  } else if (hasInteractiveAPI) {
    console.log('✅ You have Interactive Avatar API access!');
  } else if (hasVideoAPI) {
    console.log('⚠️  You only have Video Generation API access');
    console.log('   Streaming/Interactive avatars require a different plan');
  } else {
    console.log('❌ No valid API access found. Check your API key.');
  }
  
  console.log('\nRecommendations:');
  if (!hasStreamingAPI && !hasInteractiveAPI) {
    console.log('1. Your current plan doesn\'t include real-time avatar features');
    console.log('2. Options:');
    console.log('   a) Upgrade to a plan with Streaming/Interactive API');
    console.log('   b) Use the embedded avatar approach (knowledge base)');
    console.log('   c) Use video generation API to create avatar videos');
  }
}

testAllEndpoints();