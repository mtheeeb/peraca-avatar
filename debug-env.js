console.log('=== Environment Debug ===');
console.log('Current directory:', process.cwd());
console.log('Node version:', process.version);

// Try to load dotenv
try {
  const dotenv = require('dotenv');
  const result = dotenv.config();
  
  if (result.error) {
    console.log('Error loading .env:', result.error);
  } else {
    console.log('.env file loaded successfully');
    console.log('Parsed values:', result.parsed);
  }
} catch (e) {
  console.log('Error requiring dotenv:', e.message);
}

// Check environment variables
console.log('\n=== Environment Variables ===');
console.log('HEYGEN_API_KEY exists:', !!process.env.HEYGEN_API_KEY);
console.log('HEYGEN_API_KEY length:', process.env.HEYGEN_API_KEY ? process.env.HEYGEN_API_KEY.length : 0);
console.log('HEYGEN_API_KEY first 10 chars:', process.env.HEYGEN_API_KEY ? process.env.HEYGEN_API_KEY.substring(0, 10) + '...' : 'NOT SET');
console.log('PORT:', process.env.PORT);

// Check all env vars
console.log('\n=== All Environment Variables ===');
Object.keys(process.env).forEach(key => {
  if (key.includes('API') || key === 'PORT') {
    console.log(`${key}: ${process.env[key]?.substring(0, 20)}...`);
  }
});