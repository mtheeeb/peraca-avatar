const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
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

// API endpoint to get API key (for other operations)
app.get('/api/get-api-key', (req, res) => {
  res.json({
    apiKey: process.env.HEYGEN_API_KEY
  });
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

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    const session = activeSessions.get(socket.id);
    if (session) {
      console.log('Session summary:', session.getSummary());
    }
    activeSessions.delete(socket.id);
  });

  // Store enhanced user profile
  socket.on('save-user-profile', (profile) => {
    const session = new UserSession(socket.id, profile);
    activeSessions.set(socket.id, session);
    console.log('Enhanced user profile saved:', profile.nickname);
    socket.emit('profile-saved', { success: true });
  });

  // Handle emotion data (from real face detection)
  socket.on('emotion-data', (data) => {
    const session = activeSessions.get(socket.id);
    if (!session) return;
    
    const emotionData = session.addEmotion(data.emotion, data.intensity, data.source || 'face-detection');
    
    // Generate sophisticated personalized response
    const response = generateEnhancedResponse(
      emotionData,
      session.profile,
      session.emotionPatterns,
      session.conversationHistory
    );
    
    session.addMessage('avatar', response.text, data.emotion);
    
    socket.emit('emotion-response', {
      emotion: data.emotion,
      intensity: data.intensity,
      response: response.text,
      insights: response.insights,
      timestamp: new Date().toISOString()
    });
  });

  // Handle user messages
  socket.on('user-message', (data) => {
    const session = activeSessions.get(socket.id);
    if (!session) return;
    
    session.addMessage('user', data.message);
    
    const contextualResponse = generateContextualResponse(
      data.message,
      session.profile,
      session.emotionPatterns,
      session.conversationHistory
    );
    
    socket.emit('message-response', contextualResponse);
  });

  // Get session insights
  socket.on('get-insights', () => {
    const session = activeSessions.get(socket.id);
    if (!session) return;
    
    socket.emit('session-insights', {
      summary: session.getSummary(),
      recommendations: generateRecommendations(session)
    });
  });
});

// Enhanced response generation
function generateEnhancedResponse(emotionData, profile, patterns, history) {
  const { emotion, intensity } = emotionData;
  const name = profile?.nickname || 'friend';
  
  // Get personality-based response style
  const primaryTrait = profile?.personality?.[0] || 'empathetic';
  const responseStyles = {
    optimistic: { tone: 'upbeat', approach: 'solution-focused' },
    analytical: { tone: 'thoughtful', approach: 'logical' },
    creative: { tone: 'imaginative', approach: 'metaphorical' },
    empathetic: { tone: 'warm', approach: 'validating' }
  };
  
  const style = responseStyles[primaryTrait] || responseStyles.empathetic;
  
  let response = '';
  let insights = {};
  
  // Check for recurring patterns
  if (patterns.dominant === emotion && patterns.frequency[emotion] > 3) {
    insights.pattern = `I've noticed ${emotion} appearing frequently`;
    response = generatePatternResponse(emotion, intensity, profile, style, patterns);
  } else {
    response = generateStandardResponse(emotion, intensity, profile, style);
  }
  
  // Add personalization based on profile
  if (profile?.stressLevel > 7 && (emotion === 'anger' || emotion === 'fear')) {
    response += ` I notice your stress level is high. Would you like to try some relaxation techniques?`;
  }
  
  if (profile?.interests && emotion === 'joy') {
    const interest = profile.interests[0];
    const interestResponses = {
      music: ' Music can amplify joy beautifully!',
      art: ' Your creative spirit is shining!',
      sports: ' That winning energy!',
      nature: ' Like sunshine breaking through!'
    };
    response += interestResponses[interest] || '';
  }
  
  return { text: response, insights };
}

// Generate pattern-based responses
function generatePatternResponse(emotion, intensity, profile, style, patterns) {
  const name = profile?.nickname || 'friend';
  const frequency = patterns.frequency[emotion];
  
  const responses = {
    sadness: {
      empathetic: `${name}, I've noticed sadness coming up ${frequency} times. It's okay to feel this way, and I'm here to support you through it.`,
      optimistic: `${name}, while sadness has appeared ${frequency} times, remember that acknowledging it is the first step toward feeling better.`,
      analytical: `${name}, there's a pattern of sadness. Let's explore what might be triggering these feelings.`,
      creative: `${name}, sadness seems to be visiting like waves. Let's find ways to surf them rather than sink.`
    },
    anger: {
      empathetic: `${name}, I've noticed anger surfacing ${frequency} times. Your feelings are valid, and I'm here to help you process them.`,
      optimistic: `${name}, this anger energy can be channeled into positive change. What would you like to transform?`,
      analytical: `${name}, anger appears to be recurring. Understanding the root cause can help us address it effectively.`,
      creative: `${name}, anger is like fire - it can destroy or forge. How can we use this heat constructively?`
    }
  };
  
  return responses[emotion]?.[style.approach] || 
    `${name}, I notice ${emotion} has come up ${frequency} times. Let's explore this together.`;
}

// Generate standard emotional responses
function generateStandardResponse(emotion, intensity, profile, style) {
  const name = profile?.nickname || 'friend';
  const level = intensity > 70 ? 'high' : intensity > 40 ? 'medium' : 'low';
  
  const baseResponses = {
    happy: {
      high: `${name}, your joy is absolutely radiant! What's bringing you such happiness?`,
      medium: `${name}, lovely to see you happy! Tell me what's brightening your day.`,
      low: `${name}, I see a spark of happiness. Every bit of joy matters!`
    },
    sad: {
      high: `${name}, I can see this is really tough for you. I'm here to listen and support you.`,
      medium: `${name}, I notice you're feeling down. Would you like to talk about it?`,
      low: `${name}, something seems to be on your mind. I'm here if you need me.`
    },
    angry: {
      high: `${name}, I understand you're really frustrated. Let's work through this together.`,
      medium: `${name}, I can see you're upset. Your feelings are valid.`,
      low: `${name}, I sense some frustration. What's bothering you?`
    },
    fearful: {
      high: `${name}, I can see you're really worried. Remember, you're not alone in this.`,
      medium: `${name}, it's natural to feel anxious. Let's address your concerns together.`,
      low: `${name}, feeling a bit uneasy? I'm here to help.`
    },
    surprised: {
      high: `${name}, wow! That was quite unexpected! How are you processing this?`,
      medium: `${name}, life certainly keeps us on our toes! Tell me more.`,
      low: `${name}, something caught your attention? I'm curious!`
    },
    neutral: {
      high: `${name}, I'm here and ready to support you with your ${profile?.goal || 'personal'} journey.`,
      medium: `${name}, how can I help you today?`,
      low: `${name}, I'm listening whenever you're ready.`
    }
  };
  
  // Add style variations
  let response = baseResponses[emotion]?.[level] || `${name}, I sense ${emotion} at ${intensity}% intensity.`;
  
  // Add communication style preferences
  if (profile?.communicationStyle === 'motivational' && emotion !== 'sadness') {
    response += ' You\'ve got this!';
  } else if (profile?.communicationStyle === 'detailed') {
    response += ` Based on your profile, I can offer specific strategies for ${profile.goal}.`;
  }
  
  return response;
}

// Generate contextual responses for messages
function generateContextualResponse(message, profile, patterns, history) {
  const sentiment = analyzeMessageSentiment(message);
  let response = { text: '', suggestedAction: null };
  
  // Check if message relates to user's goals or challenges
  if (profile?.goal && message.toLowerCase().includes(profile.goal.toLowerCase())) {
    response.text = `I see this relates to your ${profile.goal} journey. `;
    response.suggestedAction = 'goal-focused discussion';
  }
  
  if (profile?.challenge && (message.includes('difficult') || message.includes('hard'))) {
    response.text += `Given your work on ${profile.challenge}, I understand this feels challenging. `;
  }
  
  // Add personality-appropriate ending
  const endings = {
    optimistic: 'I believe we can find a positive path forward!',
    analytical: 'Let\'s break this down step by step.',
    creative: 'What if we looked at this from a different angle?',
    empathetic: 'I\'m here to support you through this.'
  };
  
  response.text += endings[profile?.personality?.[0]] || endings.empathetic;
  
  return response;
}

// Analyze message sentiment
function analyzeMessageSentiment(message) {
  const positive = ['good', 'great', 'happy', 'excited', 'wonderful'];
  const negative = ['bad', 'sad', 'angry', 'frustrated', 'worried'];
  
  const lower = message.toLowerCase();
  
  for (const word of positive) {
    if (lower.includes(word)) return 'positive';
  }
  
  for (const word of negative) {
    if (lower.includes(word)) return 'negative';
  }
  
  return 'neutral';
}

// Generate recommendations
function generateRecommendations(session) {
  const { emotionPatterns, profile } = session;
  const recommendations = [];
  
  // Emotion-based recommendations
  if (emotionPatterns.dominant === 'sadness' || emotionPatterns.dominant === 'anger') {
    recommendations.push({
      type: 'emotional support',
      suggestion: 'Consider mindfulness or breathing exercises',
      reason: `High frequency of ${emotionPatterns.dominant} detected`
    });
  }
  
  // Goal-based recommendations
  const goalRecs = {
    'career advancement': 'Set specific career milestones',
    'personal growth': 'Try daily journaling',
    'health and fitness': 'Create a consistent routine',
    'education': 'Break learning into daily tasks',
    'relationships': 'Practice active listening'
  };
  
  if (profile?.goal && goalRecs[profile.goal]) {
    recommendations.push({
      type: 'goal support',
      suggestion: goalRecs[profile.goal],
      reason: 'Aligned with your stated goal'
    });
  }
  
  // Stress-based recommendations
  if (profile?.stressLevel > 7) {
    recommendations.push({
      type: 'stress management',
      suggestion: 'Try progressive muscle relaxation or guided meditation',
      reason: 'High stress level indicated'
    });
  }
  
  return recommendations;
}

// Serve the simple test page
app.get('/simple-test', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/simple-avatar-test.html'));
});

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

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Simple test page: http://localhost:${PORT}/simple-test`);
  console.log(`CORS fixed page: http://localhost:${PORT}/cors-fixed`);
  console.log('Press Ctrl+C to stop the server');
});