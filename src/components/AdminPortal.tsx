import { useState, useEffect, useRef } from 'react';
import { User, Lock, Mail, Loader2, LogOut, Search, MessageSquare, Phone, CheckCircle, UserCheck, Send, ArrowLeft } from 'lucide-react';
import { authApi, chatApi } from '../services/api';
import { createSignalRConnection } from '../services/signalr';
import { HubConnection, HubConnectionState } from '@microsoft/signalr';

interface Message {
  id: string;
  conversationId: string;
  senderType: number; 
  content: string;
  sentAt: string;
  adminSenderName?: string;
}

interface Conversation {
  id: string;
  visitorId: string;
  visitorName: string;
  visitorPhone: string;
  visitorEmail: string;
  bitrixLeadId?: string;
  status: number; 
  createdAt: string;
  closedAt?: string;
  assignedAdminId?: string;
  assignedAdminName?: string;
  unreadCount: number;
  lastMessage?: Message;
}

export const AdminPortal: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [adminUser, setAdminUser] = useState<any>(null);

  
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'active' | 'all'>('active');
  const [connStatus, setConnStatus] = useState<'offline' | 'connecting' | 'online'>('offline');

  const connectionRef = useRef<HubConnection | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const conversationsRef = useRef<Conversation[]>([]); 
  const selectedConvRef = useRef<Conversation | null>(null);

  
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    selectedConvRef.current = selectedConversation;
  }, [selectedConversation]);

  
  useEffect(() => {
    const handleUnauthorized = () => {
      setIsAuthenticated(false);
      setAdminUser(null);
      cleanupConnection();
    };
    window.addEventListener('keenenter_unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('keenenter_unauthorized', handleUnauthorized);
    };
  }, []);

  
  useEffect(() => {
    const userStr = localStorage.getItem('keenenter_admin_user');
    if (userStr) {
      try {
        setAdminUser(JSON.parse(userStr));
        setIsAuthenticated(true);
      } catch (e) {
        handleLogout();
      }
    }
  }, []);

  
  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    }
  }, [isAuthenticated, filterTab]);

  
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  
  useEffect(() => {
    if (!isAuthenticated) return;

    connectSignalR();

    return () => {
      cleanupConnection();
    };
  }, [isAuthenticated]);

  const loadConversations = async () => {
    try {
      let data = [];
      if (filterTab === 'active') {
        data = await chatApi.getActiveConversations();
      } else {
        data = await chatApi.getAllConversations();
      }

      
      const mapped: Conversation[] = data.map((c: any) => ({
        id: c.id || c.Id,
        visitorId: c.visitorId || c.VisitorId,
        visitorName: c.visitorName || c.VisitorName,
        visitorPhone: c.visitorPhone || c.VisitorPhone,
        visitorEmail: c.visitorEmail || c.VisitorEmail,
        bitrixLeadId: c.bitrixLeadId || c.BitrixLeadId,
        status: c.status !== undefined ? c.status : c.Status,
        createdAt: c.createdAt || c.CreatedAt,
        closedAt: c.closedAt || c.ClosedAt,
        assignedAdminId: c.assignedAdminId || c.AssignedAdminId,
        assignedAdminName: c.assignedAdminName || c.AssignedAdminName,
        unreadCount: c.unreadCount !== undefined ? c.unreadCount : c.UnreadCount,
        lastMessage: c.lastMessage || c.LastMessage
      }));

      setConversations(mapped);

      
      if (connectionRef.current && connectionRef.current.state === HubConnectionState.Connected) {
        mapped.forEach((c) => {
          connectionRef.current?.invoke('JoinConversation', c.id).catch(console.error);
        });
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  };

  const loadMessages = async (convId: string) => {
    try {
      const data = await chatApi.getMessages(convId);
      const mapped = data.map((m: any) => ({
        id: m.id || m.Id,
        conversationId: m.conversationId || m.ConversationId,
        senderType: m.senderType !== undefined ? m.senderType : m.SenderType,
        content: m.content || m.Content,
        sentAt: m.sentAt || m.SentAt,
        adminSenderName: m.adminSenderName || m.AdminSenderName
      }));
      setMessages(mapped);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  };

  const connectSignalR = async () => {
    setConnStatus('connecting');
    try {
      const connection = createSignalRConnection();
      connectionRef.current = connection;

      connection.on('ReceiveMessage', (msg: any) => {
        const mappedMsg: Message = {
          id: msg.id || msg.Id,
          conversationId: msg.conversationId || msg.ConversationId,
          senderType: msg.senderType !== undefined ? msg.senderType : msg.SenderType,
          content: msg.content || msg.Content,
          sentAt: msg.sentAt || msg.SentAt,
          adminSenderName: msg.adminSenderName || msg.AdminSenderName
        };

        
        if (selectedConvRef.current && selectedConvRef.current.id.toLowerCase() === mappedMsg.conversationId.toLowerCase()) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === mappedMsg.id)) return prev;
            return [...prev, mappedMsg];
          });
          if (mappedMsg.senderType === 0) {
            chatApi.markAsRead(mappedMsg.conversationId).catch(console.error);
          }
        }

        
        setConversations((prev) => {
          return prev.map((c) => {
            if (c.id.toLowerCase() === mappedMsg.conversationId.toLowerCase()) {
              const isCurrentlySelected = selectedConvRef.current && selectedConvRef.current.id.toLowerCase() === c.id.toLowerCase();
              return {
                ...c,
                lastMessage: mappedMsg,
                unreadCount: (isCurrentlySelected || mappedMsg.senderType === 1) ? c.unreadCount : c.unreadCount + 1
              };
            }
            return c;
          });
        });
      });

      connection.onreconnecting(() => setConnStatus('connecting'));
      connection.onreconnected(() => {
        setConnStatus('online');
        
        conversationsRef.current.forEach((c) => {
          connection.invoke('JoinConversation', c.id).catch(console.error);
        });
      });
      connection.onclose(() => setConnStatus('offline'));

      await connection.start();
      
      if (connection.state === HubConnectionState.Connected) {
        setConnStatus('online');
        
        conversationsRef.current.forEach((c) => {
          connection.invoke('JoinConversation', c.id).catch(console.error);
        });
      }
    } catch (err) {
      console.warn('Admin SignalR connection failed:', err);
      setConnStatus('offline');
    }
  };

  const cleanupConnection = () => {
    if (connectionRef.current) {
      connectionRef.current.stop();
      connectionRef.current = null;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    try {
      const response = await authApi.login({ email, password });
      
      const user = {
        userId: response.userId,
        email: response.email,
        fullName: response.fullName,
        expiresAt: response.expiresAt
      };
      
      localStorage.setItem('keenenter_admin_user', JSON.stringify(user));
      setAdminUser(user);
      setIsAuthenticated(true);
      
      setEmail('');
      setPassword('');
    } catch (err: any) {
      console.error(err);
      setAuthError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    try {
      const response = await authApi.registerAdmin({ fullName, email, password });
      
      const user = {
        userId: response.userId,
        email: response.email,
        fullName: response.fullName,
        expiresAt: response.expiresAt
      };

      localStorage.setItem('keenenter_admin_user', JSON.stringify(user));
      setAdminUser(user);
      setIsAuthenticated(true);
      
      setFullName('');
      setEmail('');
      setPassword('');
    } catch (err: any) {
      console.error(err);
      setAuthError(err.response?.data?.message || 'Registration failed. Check password rules (must include uppercase, lowercase, digit, and min 6 characters).');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    cleanupConnection();
    try {
      await authApi.logout();
    } catch (e) {
      console.warn('Logout API call failed:', e);
    }
    localStorage.removeItem('keenenter_admin_user');
    setIsAuthenticated(false);
    setAdminUser(null);
    setConversations([]);
    setSelectedConversation(null);
    setMessages([]);
  };

  const handleSelectConversation = async (conv: Conversation) => {
    setSelectedConversation(conv);
    await loadMessages(conv.id);

    try {
      await chatApi.markAsRead(conv.id);
    } catch (e) {
      console.warn('Failed to mark messages as read:', e);
    }

    setConversations((prev) => 
      prev.map((c) => c.id === conv.id ? { ...c, unreadCount: 0 } : c)
    );

    if (connectionRef.current && connectionRef.current.state === HubConnectionState.Connected) {
      connectionRef.current.invoke('JoinConversation', conv.id).catch(console.error);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedConversation) return;

    const content = replyText.trim();
    setReplyText('');

    try {
      const response = await chatApi.sendAdminMessage({
        conversationId: selectedConversation.id,
        content
      });

      const mappedMsg: Message = {
        id: response.id || response.Id,
        conversationId: response.conversationId || response.ConversationId,
        senderType: response.senderType !== undefined ? response.senderType : response.SenderType,
        content: response.content || response.Content,
        sentAt: response.sentAt || response.SentAt,
        adminSenderName: response.adminSenderName || response.AdminSenderName
      };

      setMessages((prev) => {
        if (prev.some((m) => m.id === mappedMsg.id)) return prev;
        return [...prev, mappedMsg];
      });

      
      setConversations((prev) =>
        prev.map((c) => c.id === selectedConversation.id ? { ...c, lastMessage: mappedMsg } : c)
      );
    } catch (err: any) {
      console.error('Failed to send reply:', err);
      alert(err.response?.data?.message || 'Failed to send message. Please try again.');
    }
  };

  const handleCloseConversation = async () => {
    if (!selectedConversation) return;
    if (!window.confirm(`Are you sure you want to close the conversation with ${selectedConversation.visitorName}?`)) return;

    try {
      await chatApi.closeConversation(selectedConversation.id);
      
      
      const updated = { ...selectedConversation, status: 1 };
      setSelectedConversation(updated);
      
      setConversations((prev) => 
        prev.map((c) => c.id === selectedConversation.id ? { ...c, status: 1 } : c)
      );

      
      if (filterTab === 'active') {
        setConversations((prev) => prev.filter((c) => c.id !== selectedConversation.id));
        setSelectedConversation(null);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to close conversation:', err);
      alert('Failed to close conversation.');
    }
  };

  
  const filteredConversations = conversations.filter((c) => {
    const query = searchQuery.toLowerCase();
    return (
      c.visitorName.toLowerCase().includes(query) ||
      c.visitorPhone.toLowerCase().includes(query) ||
      c.visitorEmail.toLowerCase().includes(query) ||
      (c.bitrixLeadId && c.bitrixLeadId.toLowerCase().includes(query))
    );
  });

  if (!isAuthenticated) {
    return (
      <div className="admin-auth-wrapper">
        <div className="admin-auth-card glass-card">
          <div className="admin-auth-header">
            <h2>{authView === 'login' ? 'Admin Login' : 'Admin Register'}</h2>
            <p>{authView === 'login' ? 'Sign in to access your chat workspace' : 'Create an administrative account'}</p>
          </div>

          {authError && (
            <div style={{ background: 'rgba(235, 87, 87, 0.1)', border: '1px solid var(--danger)', color: 'var(--danger)', padding: '0.8rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}>
              {authError}
            </div>
          )}

          <form className="admin-auth-form" onSubmit={authView === 'login' ? handleLogin : handleRegister}>
            {authView === 'register' && (
              <div className="form-group">
                <label className="form-label" htmlFor="fullName">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="fullName"
                    type="text"
                    className="form-input"
                    style={{ width: '100%', paddingLeft: '2.5rem' }}
                    placeholder="Administrator"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                  <User size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="email"
                  type="email"
                  className="form-input"
                  style={{ width: '100%', paddingLeft: '2.5rem' }}
                  placeholder="admin@keenenter.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Mail size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  type="password"
                  className="form-input"
                  style={{ width: '100%', paddingLeft: '2.5rem' }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Lock size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              </div>
            </div>

            <button type="submit" className="admin-auth-submit" disabled={loading}>
              {loading ? <Loader2 className="spinner" size={18} style={{ margin: '0 auto' }} /> : (authView === 'login' ? 'Login' : 'Register')}
            </button>
          </form>

          <div className="admin-auth-footer">
            {authView === 'login' ? (
              <>
                Need an account? 
                <button className="admin-auth-link" onClick={() => setAuthView('register')}>
                  Register admin
                </button>
              </>
            ) : (
              <>
                Already have an account? 
                <button className="admin-auth-link" onClick={() => setAuthView('login')}>
                  Log in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`admin-dashboard ${selectedConversation ? 'has-selection' : ''}`}>
      {}
      <div className="admin-sidebar">
        <div className="admin-sidebar-header">
          <div className="admin-user-info">
            <div className="admin-user-details">
              <h4>{adminUser?.fullName}</h4>
              <p>{adminUser?.email}</p>
            </div>
            <button className="btn-logout" onClick={handleLogout} title="Logout">
              <LogOut size={16} />
            </button>
          </div>

          {}
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              className="form-input"
              style={{ width: '100%', paddingLeft: '2.3rem', height: '38px', borderRadius: '50px' }}
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>

          {}
          <div className="admin-filter-tabs">
            <button
              className={`admin-tab-btn ${filterTab === 'active' ? 'active' : ''}`}
              onClick={() => { setFilterTab('active'); setSelectedConversation(null); setMessages([]); }}
            >
              Active Chats
            </button>
            <button
              className={`admin-tab-btn ${filterTab === 'all' ? 'active' : ''}`}
              onClick={() => { setFilterTab('all'); setSelectedConversation(null); setMessages([]); }}
            >
              All History
            </button>
          </div>
        </div>

        {}
        <div className="admin-chat-list">
          {filteredConversations.length === 0 ? (
            <div className="chat-list-empty">
              <MessageSquare size={36} />
              <p>No conversations found</p>
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = selectedConversation?.id === c.id;
              const initials = c.visitorName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .substring(0, 2);
              
              const isConvActive = c.status === 0;

              return (
                <div
                  key={c.id}
                  className={`admin-chat-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleSelectConversation(c)}
                >
                  <div className={`chat-card-avatar ${isConvActive ? 'active-indicator' : ''}`}>
                    {initials || 'V'}
                  </div>
                  
                  <div className="chat-card-content">
                    <div className="chat-card-top">
                      <div className="chat-card-name">{c.visitorName}</div>
                      {c.lastMessage && (
                        <div className="chat-card-time">
                          {new Date(c.lastMessage.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      )}
                    </div>
                    
                    <div className="chat-card-preview">
                      {c.lastMessage ? c.lastMessage.content : 'No messages yet'}
                    </div>

                    <div className="chat-card-badges">
                      {c.unreadCount > 0 && (
                        <span className="badge-unread">{c.unreadCount} unread</span>
                      )}
                      <span className={`badge-status ${isConvActive ? 'active' : 'closed'}`}>
                        {isConvActive ? 'Active' : 'Closed'}
                      </span>
                      {c.bitrixLeadId && (
                        <span className="bitrix-lead-badge" style={{ padding: '0 0.2rem', fontSize: '0.6rem' }}>
                          LID: {c.bitrixLeadId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {}
      <div className="admin-chat-pane">
        {selectedConversation ? (
          <>
            {}
            <div className="admin-pane-header">
              <button className="btn-back-sidebar" onClick={() => setSelectedConversation(null)} title="Back to list">
                <ArrowLeft size={20} />
              </button>
              <div className="visitor-profile-info">
                <div className="visitor-profile-name">{selectedConversation.visitorName}</div>
                <div className="visitor-meta-row">
                  <div className="meta-item">
                    <Mail size={12} />
                    <a href={`mailto:${selectedConversation.visitorEmail}`}>{selectedConversation.visitorEmail}</a>
                  </div>
                  <div className="meta-item">
                    <Phone size={12} />
                    <a href={`tel:${selectedConversation.visitorPhone}`}>{selectedConversation.visitorPhone}</a>
                  </div>
                  {selectedConversation.bitrixLeadId && (
                    <div className="meta-item">
                      <span className="bitrix-lead-badge">Bitrix24 Lead: {selectedConversation.bitrixLeadId}</span>
                    </div>
                  )}
                  {selectedConversation.assignedAdminName && (
                    <div className="meta-item" style={{ color: 'var(--accent)' }}>
                      <UserCheck size={12} />
                      <span>Assigned to: {selectedConversation.assignedAdminName}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="admin-pane-actions">
                <div className={`status-indicator ${connStatus}`} title={`SignalR Status: ${connStatus}`} style={{ marginRight: '1rem' }} />
                
                {selectedConversation.status === 0 && (
                  <button className="btn-close-chat" onClick={handleCloseConversation}>
                    <CheckCircle size={16} />
                    Close Chat
                  </button>
                )}
              </div>
            </div>

            {}
            <div className="admin-pane-messages">
              {selectedConversation.bitrixLeadId && (
                <div className="chat-system-message">
                  Lead registered in CRM (ID: {selectedConversation.bitrixLeadId}). Conversations sync to Bitrix Lead Comments.
                </div>
              )}

              {messages.map((msg) => {
                const isAdmin = msg.senderType === 1;
                return (
                  <div key={msg.id} className={`chat-message-row ${isAdmin ? 'visitor' : 'admin'}`}>
                    <div className="chat-bubble">
                      <div>{msg.content}</div>
                      <div className="chat-meta">
                        <span className="chat-sender-name">
                          {isAdmin ? (msg.adminSenderName || 'You') : selectedConversation.visitorName}
                        </span>
                        <span className="chat-time">
                          {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {selectedConversation.status === 1 && (
                <div className="chat-system-message" style={{ borderLeft: '3px solid var(--text-muted)' }}>
                  This conversation was closed at {selectedConversation.closedAt ? new Date(selectedConversation.closedAt).toLocaleString() : ''}.
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {}
            {selectedConversation.status === 0 ? (
              <div className="admin-pane-footer">
                <form className="chat-input-form" onSubmit={handleSendReply}>
                  <input
                    type="text"
                    className="chat-input"
                    placeholder="Type a reply to visitor..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  <button type="submit" className="chat-send-btn" disabled={!replyText.trim()}>
                    <Send size={18} />
                  </button>
                </form>
              </div>
            ) : (
              <div className="admin-pane-footer" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Conversation is closed. Replies are disabled.
              </div>
            )}
          </>
        ) : (
          <div className="admin-pane-empty">
            <MessageSquare size={48} />
            <h3>Select a Conversation</h3>
            <p>Choose a visitor chat from the sidebar to view details and reply.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPortal;
