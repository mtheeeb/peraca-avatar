const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const FormData = require('form-data');
const { Readable } = require('stream'); // ADD THIS LINE
const upload = multer({ storage: multer.memoryStorage() });
const { Server } = require('socket.io');
const http = require('http');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// API endpoint to get HeyGen access token
app.post('/api/get-access-token', async (req, res) => {
  try {
    const response = await fetch('https://api.heygen.com/v1/streaming.create_token', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.HEYGEN_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('HeyGen token error:', error);
      return res.status(response.status).json({
        error: 'Failed to get access token',
        details: error.message || 'Unknown error'
      });
    }

    const data = await response.json();
    
    res.json({
      token: data.data.token,
      expiration: data.data.expire_time
    });

  } catch (error) {
    console.error('Token request error:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
});

// OpenAI API key route
app.post('/api/get-openai-key', (req, res) => {
  try {
    const openaiKey = process.env.OPENAI_API_KEY;
    
    if (!openaiKey) {
      return res.status(500).json({ 
        success: false, 
        error: 'OPENAI_API_KEY not found in environment variables' 
      });
    }
    
    res.json({ 
      success: true, 
      key: openaiKey 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});


// ============================================
// NEW: GPT-4o Chat Completion Endpoint
// ============================================
app.post('/api/gpt-chat', async (req, res) => {
  try {
    const { messages, model = 'gpt-4o', temperature = 0.7, max_tokens = 150 } = req.body;
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({
        success: false,
        error: 'Messages array is required'
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'OpenAI API key not configured'
      });
    }

    console.log(`📡 GPT-${model} request with ${messages.length} messages`);

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        temperature: temperature,
        max_tokens: max_tokens
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('OpenAI API error:', errorData);
      return res.status(response.status).json({
        success: false,
        error: 'OpenAI API error',
        details: errorData
      });
    }

    const data = await response.json();
    
    console.log(`✅ GPT-${model} response:`, data.choices[0].message.content.substring(0, 100));

    res.json({
      success: true,
      response: data.choices[0].message.content,
      model: data.model,
      usage: data.usage
    });

  } catch (error) {
    console.error('GPT chat error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
      details: error.message
    });
  }
});

// API endpoint to get API key (for other operations)
app.get('/api/get-api-key', (req, res) => {
  res.json({
    apiKey: process.env.HEYGEN_API_KEY
  });
});


const axios = require('axios');

// Add this route if not already present
app.get('/whisper-enhanced-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-whisper-enhanced-emotion.html'));
});

// WORKING Whisper endpoint (replace any existing ones)
app.post('/api/whisper-transcribe', upload.single('audio'), async (req, res) => {
  try {
    console.log('=== WHISPER REQUEST ===');
    
    if (!req.file) {
      return res.status(400).json({ 
        error: 'No audio file provided',
        success: false 
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ 
        error: 'OpenAI API key not configured',
        success: false
      });
    }

    const FormData = require('form-data');
    const formData = new FormData();
    
    // Convert buffer to stream
    const { Readable } = require('stream');
    const bufferStream = new Readable();
    bufferStream.push(req.file.buffer);
    bufferStream.push(null);
    
    formData.append('file', bufferStream, {
      filename: 'audio.webm',
      contentType: req.file.mimetype
    });
    formData.append('model', 'whisper-1');

    console.log('Sending with axios...');
    
    const response = await axios.post('https://api.openai.com/v1/audio/transcriptions', formData, {
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        ...formData.getHeaders()
      }
    });

    console.log('SUCCESS! Transcription:', response.data.text);
    
    res.json({
      text: response.data.text,
      success: true,
      source: 'whisper-api'
    });

  } catch (error) {
    console.error('Axios error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Server error',
      details: error.response?.data || error.message,
      success: false
    });
  }
});


// Voice Chat API proxy routes - FIXED VERSION
app.post('/api/start-voice-chat', async (req, res) => {
  try {
    console.log('Start voice chat request received:', req.body);
    const { session_id } = req.body;
    
    if (!session_id) {
      return res.status(400).json({
        error: 'Missing session_id',
        details: 'session_id is required'
      });
    }

    if (!process.env.HEYGEN_API_KEY) {
      return res.status(500).json({
        error: 'Missing API key',
        details: 'HEYGEN_API_KEY not configured'
      });
    }

    console.log('Making request to HeyGen API...');
    const response = await fetch('https://api.heygen.com/v1/streaming.start_voice_chat', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.HEYGEN_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        session_id: session_id,
        use_silence_prompt: true
      })
    });

    console.log('HeyGen API response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('HeyGen API error response:', errorText);
      
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch (e) {
        errorData = { error: 'Invalid response from HeyGen', details: errorText };
      }
      
      return res.status(response.status).json(errorData);
    }

    const data = await response.json();
    console.log('Voice chat started successfully:', data);
    res.json(data);

  } catch (error) {
    console.error('Start voice chat error:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
});

app.post('/api/stop-voice-chat', async (req, res) => {
  try {
    console.log('Stop voice chat request received:', req.body);
    const { session_id } = req.body;
    
    if (!session_id) {
      return res.status(400).json({
        error: 'Missing session_id',
        details: 'session_id is required'
      });
    }

    console.log('Making stop request to HeyGen API...');
    const response = await fetch('https://api.heygen.com/v1/streaming.stop_voice_chat', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.HEYGEN_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        session_id: session_id
      })
    });

    console.log('HeyGen API stop response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('HeyGen API stop error response:', errorText);
      
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch (e) {
        errorData = { error: 'Invalid response from HeyGen', details: errorText };
      }
      
      return res.status(response.status).json(errorData);
    }

    const data = await response.json();
    console.log('Voice chat stopped successfully:', data);
    res.json(data);

  } catch (error) {
    console.error('Stop voice chat error:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
});

// Enhanced user session management
class UserSession {
  constructor(socketId, profile) {
    this.socketId = socketId;
    this.profile = profile;
    this.emotions = [];
    this.conversationHistory = [];
    this.emotionPatterns = {
      dominant: null,
      frequency: {},
      averageIntensity: {}
    };
    this.lastEmotionTime = null;
    this.sessionStart = new Date();
  }

  addEmotion(emotion, intensity, source = 'avatar') {
    const emotionData = {
      emotion,
      intensity,
      source,
      timestamp: new Date()
    };
    
    this.emotions.push(emotionData);
    this.lastEmotionTime = new Date();
    this.updateEmotionPatterns();
    
    return emotionData;
  }

  addMessage(sender, message, emotion = null) {
    this.conversationHistory.push({
      sender,
      message,
      emotion,
      timestamp: new Date()
    });
  }

  updateEmotionPatterns() {
    const recentEmotions = this.emotions.slice(-20);
    
    // Calculate frequency
    this.emotionPatterns.frequency = {};
    recentEmotions.forEach(e => {
      this.emotionPatterns.frequency[e.emotion] = 
        (this.emotionPatterns.frequency[e.emotion] || 0) + 1;
    });
    
    // Find dominant emotion
    let maxFreq = 0;
    for (const [emotion, freq] of Object.entries(this.emotionPatterns.frequency)) {
      if (freq > maxFreq) {
        maxFreq = freq;
        this.emotionPatterns.dominant = emotion;
      }
    }
  }

  getSummary() {
    const duration = (new Date() - this.sessionStart) / 1000 / 60;
    return {
      duration: Math.round(duration),
      totalEmotions: this.emotions.length,
      totalMessages: this.conversationHistory.length,
      emotionPatterns: this.emotionPatterns,
      profile: this.profile
    };
  }
}

// Store active sessions
const activeSessions = new Map();


// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    activeSessions: activeSessions.size
  });
});

// Serve the fixed test page
app.get('/simple-test-fixed', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/simple-avatar-test-fixed.html'));
});

// Serve the direct API test page
app.get('/direct-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/direct-api-test.html'));
});

// Serve the working avatar test page
app.get('/working-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/working-avatar-test.html'));
});

// Serve the interactive avatar test page
app.get('/interactive-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/interactive-avatar-test.html'));
});

app.get('/real-interactive', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-interactive-avatar.html'));
});

app.get('/true-interactive', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/true-interactive-avatar.html'));
});

app.get('/working-conversation', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/working-conversation-avatar.html'));
});

app.get('/real-conversation', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-conversation-avatar.html'));
});

app.get('/final-working', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/final-working-avatar.html'));
});

app.get('/correct-interactive', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/correct-interactive-avatar.html'));
});

// Add route for the CORS-fixed version
app.get('/cors-fixed', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/correct-interactive-avatar-cors-fixed.html'));
});

app.get('/working-voice', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/correct-interactive-avatar-working-voice.html'));
});

app.get('/emotion-detection', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/correct-interactive-avatar-emotion-detection.html'));
});

// Add this route after your existing routes
app.get('/advanced-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-advanced-emotion-detection.html'));
});

// Add route for the improved demo
app.get('/demo-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/advanced-multimodal-emotion-demo.html'));
});

app.get('/working-demo', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/lightweight-emotion-working.html'));
});

app.get('/complete-demo', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/complete-emotion-detection-working.html'));
});

app.get('/working-system', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/working-emotion-detection-system.html'));
});

app.get('/self-contained', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/self-contained-emotion-system.html'));
});


app.get('/fixed-system', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/fixed-emotion-detection-system.html'));
});


app.get('/real-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-multimodal-emotion-detection.html'));
});

app.get('/accurate-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-multimodal-emotion-detection-fixed.html'));
});


app.get('/working-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-multimodal-emotion-detection-fixed.html'));
});

app.get('/real-working-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-multimodal-emotion-detection-working.html'));
});

app.get('/real-emotion-fixed', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/real-emotion-detection-fixed.html'));
});

app.get('/enhanced-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/improved-emotion-detection.html'));
});

// Add route for enhanced emotion page
app.get('/enhanced-emotion', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion.html'));
});



// Serve enhanced emotion page
app.get('/enhanced-emotion-v2', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v3', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v2.html'));
});


// Serve enhanced emotion page
app.get('/enhanced-emotion-v4', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v4.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v5', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v5.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v6', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v6.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v7', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v7.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v8', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v8.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v9', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v9.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v10', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v10.html'));
});

// Serve Whisper enhanced page
app.get('/whisper-enhanced', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/simple_whisper.html'));
});

// Simple Whisper test page
app.get('/simple-whisper-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/simple-whisper-test.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v11', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v11.html'));
});


// Serve enhanced emotion page
app.get('/enhanced-emotion-v12', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v12.html'));
});

// Add this route after your existing routes
app.get('/nonverbal-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-non-verbal.html'));
});

// Serve enhanced emotion page
app.get('/enhanced-emotion-v13', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v13.html'));
});


// Simple RoBERTa test page
app.get('/simple-RoBERTa-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-RoBERTa.html'));
});


app.get('/non-verbal-test2', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/non-verbal-test.html'));
});
// Serve enhanced emotion page
app.get('/enhanced-emotion-v14', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v14.html'));
});

// Serve enhanced emotion with paralanguastic
app.get('/enhanced-emotion-v15', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v15.html'));
});


// WebSucket
app.get('/test_web_socket', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/test-websocket.html'));
});


// Serve enhanced emotion with paralanguastic
app.get('/enhanced-emotion-v16', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-enhanced-emotion-v16.html'));
});

// only personalization
// http://localhost:3000/peraca-avatar-personalization
app.get('/peraca-avatar-personalization', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-personalization.html'));
});

// only empathic avatar
// http://localhost:3000/peraca-avatar-empathy
app.get('/peraca-avatar-empathy', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-empathy.html'));
});


// Control avatar (no empathy/personalization)
app.get('/peraca-avatar-control', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-control.html'));
});

// Control avatar with GPT-4o
app.get('/peraca-avatar-control-gpt4o', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/peraca-avatar-control-gpt4o.html'));
});


// Health check with enhanced info
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    features: {
      enhancedConversationLogging: true,
      multimodalEmotionDetection: true,
      realTimeEmpathy: true,
      advancedAnalytics: true,
      whisperIntegration: true
    },
    version: '3.0.0-whisper-enhanced'
  });
});


// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Enhanced PERACA Server with Whisper running on http://localhost:${PORT}`);
  console.log(`📝 Whisper Enhanced emotion page: http://localhost:${PORT}/whisper-enhanced-emotion`);
  console.log(`📊 Original advanced emotion page: http://localhost:${PORT}/advanced-emotion`);
  console.log('✨ Features: Whisper transcription, Extended speech timing, Enhanced empathy');
  console.log('Press Ctrl+C to stop the server');
});