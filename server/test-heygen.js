const axios = require('axios');

class HeyGenInteractiveService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseURL = 'https://api.heygen.com/v1/interactive_avatars';
    this.sessions = new Map();
  }

  // Create interactive avatar session
  async createSession(socketId, avatarId) {
    try {
      console.log('Creating interactive avatar session...');
      
      const response = await axios.post(
        `${this.baseURL}/sessions`,
        {
          avatar_id: avatarId,
          quality: 'high',
          version: 'v1'
        },
        {
          headers: {
            'x-api-key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      const sessionData = response.data.data;
      
      this.sessions.set(socketId, {
        sessionId: sessionData.session_id,
        iceServers: sessionData.ice_servers
      });

      console.log('Interactive session created:', sessionData.session_id);
      return sessionData;
      
    } catch (error) {
      console.error('Error creating interactive session:', error.response?.data || error.message);
      throw error;
    }
  }

  // Send chat message with emotion context
  async sendChatMessage(socketId, message, emotionContext) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) throw new Error('No session found');

      // Add emotion context to message
      let enhancedMessage = message;
      if (emotionContext && emotionContext.current.emotion !== 'neutral') {
        enhancedMessage = `[User emotion: ${emotionContext.current.emotion} at ${emotionContext.current.intensity}%] ${message}`;
      }

      const response = await axios.post(
        `${this.baseURL}/sessions/${session.sessionId}/chat`,
        {
          text: enhancedMessage,
          task_mode: 'chat'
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
      console.error('Error sending chat message:', error.response?.data || error.message);
      throw error;
    }
  }

  // Close session
  async closeSession(socketId) {
    try {
      const session = this.sessions.get(socketId);
      if (!session) return;

      await axios.delete(
        `${this.baseURL}/sessions/${session.sessionId}`,
        {
          headers: {
            'x-api-key': this.apiKey
          }
        }
      );

      this.sessions.delete(socketId);
      console.log('Interactive session closed');
      
    } catch (error) {
      console.error('Error closing session:', error);
    }
  }
}

module.exports = HeyGenInteractiveService;