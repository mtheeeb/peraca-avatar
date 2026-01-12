// Your encoded API key from the .env file
const encodedKey = "MDIxZDNlMzU2ZWNkNDZlNGExZmI0NGI4MGU0MmI5OWUtMTc0NzUzMjc1MA==";

// Decode it
const decodedKey = Buffer.from(encodedKey, 'base64').toString('utf-8');

console.log('Original (base64):', encodedKey);
console.log('Decoded:', decodedKey);
console.log('\nUpdate your .env file with:');
console.log(`HEYGEN_API_KEY=${decodedKey}`);
console.log('PORT=3000');