import axios from 'axios';


export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5276').replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('keenenter_admin_user');

      window.dispatchEvent(new Event('keenenter_unauthorized'));
    }
    return Promise.reject(error);
  }
);


export const authApi = {
  login: async (dto: any) => {
    const response = await api.post('/Auth/login', dto);
    return response.data;
  },
  registerAdmin: async (dto: any) => {
    const response = await api.post('/Auth/register-admin', dto);
    return response.data;
  },
  logout: async () => {
    const response = await api.post('/Auth/logout');
    return response.data;
  },
};


export const chatApi = {
  
  startConversation: async (dto: { name: string; phone: string; email: string; initialMessage?: string }) => {
    const response = await api.post('/Chat/start', dto);
    return response.data;
  },
  sendVisitorMessage: async (dto: { conversationId: string; content: string }) => {
    const response = await api.post('/Chat/visitor-message', dto);
    return response.data;
  },
  getMessages: async (conversationId: string) => {
    const response = await api.get(`/Chat/${conversationId}/messages`);
    return response.data;
  },

  
  getActiveConversations: async () => {
    const response = await api.get('/Chat/conversations/active');
    return response.data;
  },
  getAllConversations: async () => {
    const response = await api.get('/Chat/conversations');
    return response.data;
  },
  getConversation: async (id: string) => {
    const response = await api.get(`/Chat/conversations/${id}`);
    return response.data;
  },
  sendAdminMessage: async (dto: { conversationId: string; content: string }) => {
    const response = await api.post('/Chat/admin-message', dto);
    return response.data;
  },
  closeConversation: async (id: string) => {
    const response = await api.post(`/Chat/conversations/${id}/close`);
    return response.data;
  },
  markAsRead: async (id: string) => {
    const response = await api.post(`/Chat/conversations/${id}/read`);
    return response.data;
  },
};

export default api;
