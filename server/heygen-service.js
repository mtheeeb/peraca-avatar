const axios = require('axios');

class HeyGenService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseURL = 'https://api.heygen.com/v2/streaming';
    this.sessions = new Map();
  }

  // Create a new streaming avatar session
  async createStreamingAvatar(sessionInfo) {
    try {
      console.log('Creating HeyGen streaming avatar...');
      
      const response = await axios.post(
        `${this.baseURL}/new`,
        {
          quality: "high",
          avatar_name: sessionInfo.avatarId,
          voice: {
            voice_id: this.getVoiceForAvatar(sessionInfo.avatarId),
            rate: 1.0,  // Speaking rate
            emotion: "friendly"
          }
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      const sessionData = response.data.data;
      
      // Store session info
      this.sessions.set(sessionInfo.socketId, {
        sessionId: sessionData.session_id,
        access_token: sessionData.access_token,
        url: sessionData.url,
        ice_servers: sessionData.ice_servers,
        avatarId: sessionInfo.avatarId
      });

      console.log('Streaming avatar created successfully:', sessionData.session_id);
      return sessionData;
      
    } catch (error) {
      console.error('Error creating streaming avatar:', error.response?.data || error.message);
      throw error;
    }
  }

  // Start avatar session (begin streaming)
  async startAvatarSession(socketId, sdp) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) throw new Error('No session found');

      const response = await axios.post(
        `${this.baseURL}/start`,
        {
          session_id: session.sessionId,
          sdp: {
            type: "answer",
            sdp: sdp
          }
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Avatar session started');
      return response.data.data;
      
    } catch (error) {
      console.error('Error starting avatar session:', error.response?.data || error.message);
      throw error;
    }
  }

  // Make avatar speak with emotion context
  async makeAvatarSpeak(socketId, text, emotionContext = null) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) throw new Error('No session found');

      // Adjust voice parameters based on emotion
      const voiceParams = this.getVoiceParamsForEmotion(emotionContext);

      const response = await axios.post(
        `${this.baseURL}/task`,
        {
          session_id: session.sessionId,
          text: text,
          task_type: "talk",
          voice: voiceParams
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Avatar speaking:', text.substring(0, 50) + '...');
      return response.data.data;
      
    } catch (error) {
      console.error('Error making avatar speak:', error.response?.data || error.message);
      throw error;
    }
  }

  // Stop avatar from speaking
  async stopAvatarSpeaking(socketId) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) return;

      const response = await axios.post(
        `${this.baseURL}/task`,
        {
          session_id: session.sessionId,
          task_type: "stop"
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.data;
      
    } catch (error) {
      console.error('Error stopping avatar:', error.response?.data || error.message);
    }
  }

  // Close streaming session
  async closeSession(socketId) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) return;

      await axios.post(
        `${this.baseURL}/stop`,
        {
          session_id: session.sessionId
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      this.sessions.delete(socketId);
      console.log('Session closed');
      
    } catch (error) {
      console.error('Error closing session:', error.response?.data || error.message);
    }
  }

  // Get appropriate voice for avatar
  getVoiceForAvatar(avatarId) {
    const voiceMap = {
      'Marianne_public_2_20240108': 'en-US-JennyNeural',
      'public_seminar_speaker_female_001': 'en-US-AriaNeural',
      'josh_lite3_20230714': 'en-US-GuyNeural'
    };
    return voiceMap[avatarId] || 'en-US-JennyNeural';
  }

  // Adjust voice parameters based on detected emotion
  getVoiceParamsForEmotion(emotionContext) {
    if (!emotionContext || !emotionContext.current) {
      return {
        voice_id: 'en-US-JennyNeural',
        rate: 1.0,
        emotion: "friendly"
      };
    }

    const { emotion, intensity } = emotionContext.current;
    let voiceParams = {
      voice_id: 'en-US-JennyNeural',
      rate: 1.0,
      emotion: "friendly"
    };

    // Adjust voice based on emotion
    switch (emotion) {
      case 'joy':
        voiceParams.rate = 1.1; // Slightly faster
        voiceParams.emotion = "cheerful";
        break;
      case 'sadness':
        voiceParams.rate = 0.9; // Slower
        voiceParams.emotion = "empathetic";
        break;
      case 'anger':
        voiceParams.rate = 0.95;
        voiceParams.emotion = "calm"; // Stay calm when user is angry
        break;
      case 'fear':
        voiceParams.rate = 0.95;
        voiceParams.emotion = "soothing";
        break;
      case 'surprise':
        voiceParams.rate = 1.05;
        voiceParams.emotion = "excited";
        break;
      default:
        voiceParams.emotion = "friendly";
    }

    // Adjust pitch based on intensity (if supported by voice)
    if (intensity > 70) {
      voiceParams.pitch = 1.1; // Higher pitch for high intensity
    } else if (intensity < 30) {
      voiceParams.pitch = 0.9; // Lower pitch for low intensity
    }

    return voiceParams;
  }

  // Get session info
  getSession(socketId) {
    return this.sessions.get(socketId);
  }

  // Generate emotion-aware responses
  generateEmotionAwareResponse(message, profile, emotionContext) {
    const { emotion, intensity } = emotionContext.current;
    const name = profile.nickname || 'friend';
    
    let response = '';

    // High-intensity emotional responses
    if (intensity > 70) {
      switch (emotion) {
        case 'joy':
          response = `${name}, your happiness is contagious! I can see you're feeling great. `;
          break;
        case 'sadness':
          response = `${name}, I notice you're feeling down. I'm here for you, and it's okay to feel this way. `;
          break;
        case 'anger':
          response = `${name}, I can sense your frustration. Let's take a moment to work through this together. `;
          break;
        case 'fear':
          response = `${name}, I understand you're feeling anxious. You're safe here with me. Let's breathe together. `;
          break;
        case 'surprise':
          response = `${name}, something unexpected happened! Tell me more about what surprised you. `;
          break;
      }
    }

    // Add context about their goals
    if (profile.goal) {
      response += `Remember, you're working on ${profile.goal}, and every step counts. `;
    }

    // Add specific support based on emotion patterns
    if (emotionContext.dominant === emotion && emotionContext.pattern[emotion] > 3) {
      response += `I've noticed you've been feeling ${emotion} frequently. Would you like to talk about what's been on your mind? `;
    }

    // Always end with actionable support
    response += this.getActionableSupport(emotion, profile);

    return response;
  }

  // Get actionable support based on emotion
  getActionableSupport(emotion, profile) {
    const supportMap = {
      joy: "Let's channel this positive energy into your goals! What would you like to accomplish today?",
      sadness: "Sometimes talking helps. Would you like to share what's weighing on you, or shall we try a mood-lifting activity?",
      anger: "Let's find a constructive way to address what's bothering you. What specific issue can we tackle together?",
      fear: "Let's break down what's worrying you into manageable pieces. What's the first thing we can address?",
      surprise: "Life is full of surprises! How can we adapt to this new situation?",
      neutral: "I'm here to support you. What would you like to focus on today?"
    };

    return supportMap[emotion] || supportMap.neutral;
  }
}

module.exports = HeyGenService;