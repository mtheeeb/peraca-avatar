// Import HeyGen Streaming Avatar SDK
import StreamingAvatar, { AvatarQuality, VoiceEmotion } from '@heygen/streaming-avatar';

// Global variables
let socket = null;
let userProfile = null;
let sessionTimer = null;
let sessionStartTime = null;
let faceDetectionInterval = null;
let currentTurnEmotions = [];
let video = null;
let faceApiLoaded = false;

// Streaming Avatar instance
let avatar = null;
let avatarStream = null;

// Current emotion state
let currentEmotionContext = {
  emotion: 'neutral',
  intensity: 50
};

// Initialize socket connection
function initSocket() {
  socket = io();

  socket.on('connect', () => {
    addLog('Connected to server', 'system');
  });

  socket.on('profile-saved', (data) => {
    if (data.success) {
      document.getElementById('profileSection').style.display = 'none';
      document.getElementById('mainInterface').style.display = 'block';
      startSession();
      initializeStreamingAvatar();
      initializeFaceDetection();
    }
  });

  socket.on('emotion-acknowledged', (data) => {
    addLog(`Emotion registered: ${data.received.emotion} (${data.received.intensity}%)`, 'emotion');
    currentEmotionContext = {
      emotion: data.received.emotion,
      intensity: data.received.intensity
    };
    updateOverallEmotionDisplay(data.received.emotion, data.received.intensity);
  });

  socket.on('message-response', (data) => {
    addLog('Emotion-aware response generated', 'system');
  });

  socket.on('session-insights', (data) => {
    displayInsights(data);
  });
}

// Initialize Streaming Avatar with SDK
async function initializeStreamingAvatar() {
  try {
    addLog('Initializing HeyGen Streaming Avatar...', 'system');
    
    // Get access token from server
    const tokenResponse = await fetch('/api/get-access-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (!tokenResponse.ok) {
      throw new Error('Failed to get access token');
    }
    
    const { token } = await tokenResponse.json();
    addLog('Access token received', 'system');
    
    // Initialize Streaming Avatar
    avatar = new StreamingAvatar({ token });
    
    // Set up event listeners
    avatar.on('stream-ready', (stream) => {
      addLog('Avatar stream ready', 'system');
      avatarStream = stream;
      
      // Attach stream to video element
      const avatarVideo = document.getElementById('avatarVideo');
      avatarVideo.srcObject = stream;
      avatarVideo.play();
      
      // Hide loading indicator
      document.querySelector('.avatar-overlay').style.display = 'none';
    });
    
    avatar.on('stream-disconnected', () => {
      addLog('Avatar stream disconnected', 'warning');
      showReconnectButton();
    });
    
    // Create avatar session with configuration
    const sessionConfig = {
      quality: AvatarQuality.High,
      avatarName: 'anna_public_3_20240108',
      voice: {
        voiceId: '077ab11b14f04ce0b49b5f6e5cc20979', // HeyGen voice ID
        rate: 1.0,
        emotion: VoiceEmotion.FRIENDLY
      }
    };
    
    await avatar.createStartAvatar(sessionConfig);
    addLog('Avatar session created successfully', 'system');
    
    // Send initial greeting
    const greeting = `Hello ${userProfile.nickname}! I'm your PERACA assistant. I can see and respond to your emotions in real-time. How are you feeling today?`;
    await speakWithEmotion(greeting, currentEmotionContext);
    
    enableChat();
    
  } catch (error) {
    console.error('Avatar initialization error:', error);
    addLog(`Avatar error: ${error.message}`, 'error');
    showReconnectButton();
  }
}

// Speak with emotion-adjusted voice
async function speakWithEmotion(text, emotionContext) {
  if (!avatar) return;
  
  try {
    // Adjust voice based on emotion
    const voiceConfig = getVoiceConfigForEmotion(emotionContext);
    
    await avatar.speak({
      text: text,
      voice: voiceConfig
    });
    
    addLog('Avatar speaking with emotion context', 'system');
    
  } catch (error) {
    console.error('Speaking error:', error);
    addLog(`Speaking error: ${error.message}`, 'error');
  }
}

// Get voice configuration based on emotion
function getVoiceConfigForEmotion(emotionContext) {
  const { emotion, intensity } = emotionContext;
  
  let voiceConfig = {
    rate: 1.0,
    emotion: VoiceEmotion.FRIENDLY
  };
  
  switch (emotion) {
    case 'joy':
      voiceConfig.rate = 1.1;
      voiceConfig.emotion = VoiceEmotion.EXCITED;
      break;
    case 'sadness':
      voiceConfig.rate = 0.9;
      voiceConfig.emotion = VoiceEmotion.SOOTHING;
      break;
    case 'anger':
      voiceConfig.rate = 0.95;
      voiceConfig.emotion = VoiceEmotion.SERIOUS;
      break;
    case 'fear':
      voiceConfig.rate = 0.95;
      voiceConfig.emotion = VoiceEmotion.SOOTHING;
      break;
    case 'surprise':
      voiceConfig.rate = 1.05;
      voiceConfig.emotion = VoiceEmotion.EXCITED;
      break;
    default:
      voiceConfig.emotion = VoiceEmotion.FRIENDLY;
  }
  
  // Adjust based on intensity
  if (intensity > 80) {
    voiceConfig.rate *= 1.05;
  } else if (intensity < 30) {
    voiceConfig.rate *= 0.95;
  }
  
  return voiceConfig;
}

// Initialize face detection
async function initializeFaceDetection() {
  try {
    addLog('Initializing face detection...', 'system');
    
    // Load face-api.js models
    await faceapi.nets.tinyFaceDetector.loadFromUri('https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights');
    await faceapi.nets.faceExpressionNet.loadFromUri('https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights');
    
    // Get video element
    video = document.getElementById('webcamVideo');
    
    // Request webcam access
    const stream = await navigator.mediaDevices.getUserMedia({ 
      video: { width: 640, height: 480 },
      audio: false 
    });
    
    video.srcObject = stream;
    
    video.addEventListener('loadedmetadata', () => {
      addLog('Webcam initialized successfully', 'system');
      faceApiLoaded = true;
      startEmotionDetection();
    });
    
  } catch (error) {
    addLog(`Face detection initialization failed: ${error.message}`, 'error');
    console.error('Face detection error:', error);
  }
}

// Start continuous emotion detection
function startEmotionDetection() {
  addLog('Starting continuous emotion detection', 'system');
  
  faceDetectionInterval = setInterval(async () => {
    const detectedEmotion = await detectFaceEmotion();
    
    // Update display
    updateEmotionDisplay(detectedEmotion.emotion, detectedEmotion.intensity);
    
    // Send to server
    socket.emit('emotion-detected', {
      emotion: detectedEmotion.emotion,
      intensity: detectedEmotion.intensity,
      source: 'face-detection'
    });
    
    // If significant emotion change, avatar responds
    if (Math.abs(detectedEmotion.intensity - currentEmotionContext.intensity) > 30) {
      const response = getEmotionAcknowledgment(detectedEmotion);
      await speakWithEmotion(response, detectedEmotion);
    }
    
  }, 2000); // Every 2 seconds
}

// Get emotion acknowledgment
function getEmotionAcknowledgment(emotionData) {
  const { emotion, intensity } = emotionData;
  const name = userProfile.nickname || 'friend';
  
  if (intensity > 70) {
    const responses = {
      joy: `${name}, your happiness is contagious! I love seeing you smile.`,
      sadness: `${name}, I notice you're feeling down. I'm here for you.`,
      anger: `${name}, I can see you're frustrated. Let's work through this together.`,
      fear: `${name}, I sense some anxiety. Remember, you're safe here with me.`,
      surprise: `Oh! ${name}, something surprised you! Tell me what happened.`
    };
    
    return responses[emotion] || `${name}, I notice your emotion has changed. How are you feeling?`;
  }
  
  return null;
}

// Face emotion detection
async function detectFaceEmotion() {
  if (!faceApiLoaded || !video) {
    return { emotion: 'neutral', intensity: 50 };
  }
  
  try {
    const detections = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceExpressions();
    
    if (detections && detections.expressions) {
      const expressions = detections.expressions;
      
      let dominantExpression = 'neutral';
      let maxScore = 0;
      
      for (const [expression, score] of Object.entries(expressions)) {
        if (score > maxScore) {
          maxScore = score;
          dominantExpression = expression;
        }
      }
      
      const emotionMap = {
        'happy': 'joy',
        'sad': 'sadness',
        'angry': 'anger',
        'fearful': 'fear',
        'surprised': 'surprise',
        'neutral': 'neutral',
        'disgusted': 'anger'
      };
      
      return {
        emotion: emotionMap[dominantExpression] || 'neutral',
        intensity: Math.round(maxScore * 100)
      };
    }
    
    return { emotion: 'neutral', intensity: 50 };
    
  } catch (error) {
    return { emotion: 'neutral', intensity: 50 };
  }
}

// Send message
async function sendMessage() {
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  
  if (!message || !avatar) return;
  
  addMessage('user', message);
  input.value = '';
  
  // Generate emotion-aware response
  const response = generateResponse(message, currentEmotionContext);
  
  // Avatar speaks the response with appropriate emotion
  await speakWithEmotion(response, currentEmotionContext);
  
  addMessage('avatar', response);
  
  // Send to server for logging
  socket.emit('user-message', { 
    message: message,
    emotionContext: currentEmotionContext 
  });
}

// Generate response based on message and emotion
function generateResponse(message, emotionContext) {
  const { emotion, intensity } = emotionContext;
  const name = userProfile.nickname || 'friend';
  
  let response = '';
  
  // Add emotion acknowledgment if high intensity
  if (intensity > 60) {
    switch (emotion) {
      case 'joy':
        response = `I'm glad to see you're in such a good mood, ${name}! `;
        break;
      case 'sadness':
        response = `${name}, I can see this is difficult for you. `;
        break;
      case 'anger':
        response = `I understand your frustration, ${name}. `;
        break;
      case 'fear':
        response = `${name}, let's take a deep breath together. `;
        break;
    }
  }
  
  // Add response to their message
  response += `Regarding your message about "${message}", let me help you with that.`;
  
  // Add support based on their goal
  if (userProfile.goal) {
    response += ` Remember, we're working together on your ${userProfile.goal} journey.`;
  }
  
  return response;
}

// Test avatar with specific message
async function testAvatar() {
  const testMessage = "You look so beautiful today, I think you look like Brad Pitt!";
  addLog('Testing avatar with specific message...', 'system');
  
  if (avatar) {
    await avatar.speak({ text: testMessage });
    addLog(`Avatar said: "${testMessage}"`, 'success');
  } else {
    addLog('Avatar not initialized', 'error');
  }
}

// Rest of the UI functions remain the same...
function updateEmotionDisplay(emotion, intensity) {
  document.querySelectorAll('.emotion-item').forEach(item => {
    item.classList.remove('active');
  });
  
  const emotionItem = document.querySelector(`[data-emotion="${emotion}"]`);
  if (emotionItem) {
    emotionItem.classList.add('active');
    
    const fillBar = emotionItem.querySelector('.emotion-fill');
    fillBar.style.width = `${intensity}%`;
    
    const valueEl = emotionItem.querySelector('.emotion-value');
    valueEl.textContent = `${intensity}%`;
  }
}

function updateOverallEmotionDisplay(emotion, intensity) {
  const overallDiv = document.getElementById('overallEmotion');
  if (overallDiv) {
    overallDiv.innerHTML = `
      <strong>Current Emotion:</strong> ${emotion.charAt(0).toUpperCase() + emotion.slice(1)} 
      (${intensity}%)
    `;
    overallDiv.className = `overall-emotion ${emotion}`;
  }
}

// Profile form handling
document.getElementById('profileForm').addEventListener('submit', (e) => {
  e.preventDefault();
  
  const personality = [];
  document.querySelectorAll('input[name="personality"]:checked').forEach(cb => {
    personality.push(cb.value);
  });
  
  const interests = [];
  document.querySelectorAll('input[name="interests"]:checked').forEach(cb => {
    interests.push(cb.value);
  });
  
  const emotionFrequencies = {};
  document.querySelectorAll('select[name="emotionFreq"]').forEach(select => {
    emotionFrequencies[select.dataset.emotion] = select.value;
  });
  
  userProfile = {
    nickname: document.getElementById('nickname').value,
    ageRange: document.getElementById('ageRange').value,
    occupation: document.getElementById('occupation').value,
    goal: document.getElementById('goal').value,
    objectives: document.getElementById('objectives').value,
    challenge: document.getElementById('challenge').value,
    stressLevel: parseInt(document.getElementById('stressLevel').value),
    personality: personality,
    interests: interests,
    communicationStyle: document.getElementById('communicationStyle').value,
    emotionFrequencies: emotionFrequencies,
    copingStrategies: document.getElementById('copingStrategies').value
  };
  
  socket.emit('save-user-profile', userProfile);
  addLog('User profile saved successfully', 'system');
});

// Utility functions
function enableChat() {
  document.getElementById('chatInput').disabled = false;
  document.getElementById('sendBtn').disabled = false;
  
  // Add test button
  const controlsDiv = document.querySelector('.avatar-controls');
  if (!document.getElementById('testAvatarBtn')) {
    const testBtn = document.createElement('button');
    testBtn.id = 'testAvatarBtn';
    testBtn.className = 'control-btn test-btn';
    testBtn.textContent = '🧪 Test Avatar';
    testBtn.onclick = testAvatar;
    controlsDiv.appendChild(testBtn);
  }
}

function addMessage(sender, text) {
  const chatMessages = document.getElementById('chatMessages');
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender}-message`;
  
  const label = document.createElement('strong');
  label.textContent = sender === 'user' ? 'You:' : sender === 'avatar' ? 'Avatar:' : 'System:';
  
  messageDiv.appendChild(label);
  messageDiv.appendChild(document.createTextNode(' ' + text));
  
  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addLog(text, type = '') {
  const logContent = document.getElementById('logContent');
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  
  logContent.appendChild(entry);
  logContent.scrollTop = logContent.scrollHeight;
  
  while (logContent.children.length > 100) {
    logContent.removeChild(logContent.firstChild);
  }
}

function startSession() {
  sessionStartTime = new Date();
  updateSessionTimer();
  sessionTimer = setInterval(updateSessionTimer, 60000);
}

function updateSessionTimer() {
  if (!sessionStartTime) return;
  
  const duration = Math.floor((new Date() - sessionStartTime) / 1000 / 60);
  document.getElementById('sessionDuration').textContent = `Session: ${duration} min`;
}

function showReconnectButton() {
  document.getElementById('reconnectBtn').style.display = 'inline-block';
}

// Event listeners
document.getElementById('reconnectBtn').addEventListener('click', async () => {
  document.getElementById('reconnectBtn').style.display = 'none';
  await initializeStreamingAvatar();
});

document.getElementById('chatInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    sendMessage();
  }
});

// Initialize on load
window.addEventListener('load', () => {
  initSocket();
  addLog('System initialized - Please complete your profile to begin', 'system');
});

// Cleanup on unload
window.addEventListener('beforeunload', async () => {
  if (avatar) {
    await avatar.stopAvatar();
  }
  if (faceDetectionInterval) {
    clearInterval(faceDetectionInterval);
  }
  if (video && video.srcObject) {
    video.srcObject.getTracks().forEach(track => track.stop());
  }
});