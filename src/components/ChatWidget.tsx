import { useState, useEffect, useRef } from 'react';
import { X, Send, User, Phone, Mail, Loader2, MessageCircle } from 'lucide-react';
import { chatApi } from '../services/api';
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
  visitorName: string;
  visitorPhone: string;
  visitorEmail: string;
  status: number; 
  bitrixLeadId?: string;
}

export const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  
  
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [connStatus, setConnStatus] = useState<'offline' | 'connecting' | 'online'>('offline');
  
  const connectionRef = useRef<HubConnection | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  
  useEffect(() => {
    const savedConv = localStorage.getItem('keenenter_visitor_conversation');
    if (savedConv) {
      try {
        const parsed = JSON.parse(savedConv);
        setConversation(parsed);
        loadMessages(parsed.id);
      } catch (e) {
        localStorage.removeItem('keenenter_visitor_conversation');
      }
    }
  }, []);

  
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  
  useEffect(() => {
    if (!conversation) {
      cleanupConnection();
      return;
    }

    if (conversation.status === 1) { 
      setConnStatus('offline');
      cleanupConnection();
      return;
    }

    
    connectSignalR(conversation.id);

    return () => {
      cleanupConnection();
    };
  }, [conversation]);

  
  useEffect(() => {
    if (messages.length > 0 && !isOpen) {
      const lastMsg = messages[messages.length - 1];
      
      if (lastMsg.senderType === 1) {
        setHasUnread(true);
      }
    }
  }, [messages, isOpen]);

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

  const connectSignalR = async (convId: string) => {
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

        if (mappedMsg.conversationId.toLowerCase() === convId.toLowerCase()) {
          setMessages((prev) => {
            
            if (prev.some((m) => m.id === mappedMsg.id)) return prev;
            return [...prev, mappedMsg];
          });
        }
      });

      
      connection.onreconnecting(() => setConnStatus('connecting'));
      connection.onreconnected(() => {
        setConnStatus('online');
        
        connection.invoke('JoinConversation', convId).catch(console.error);
        loadMessages(convId);
      });
      connection.onclose(() => {
        setConnStatus('offline');
        startPolling(convId);
      });

      await connection.start();
      
      if (connection.state === HubConnectionState.Connected) {
        await connection.invoke('JoinConversation', convId);
        setConnStatus('online');
        
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      }
    } catch (err) {
      console.warn('SignalR connection failed, falling back to HTTP polling:', err);
      setConnStatus('offline');
      startPolling(convId);
    }
  };

  const startPolling = (convId: string) => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    
    
    pollingIntervalRef.current = setInterval(() => {
      loadMessages(convId);
      
      checkConversationStatus(convId);
    }, 5000);
  };

  const checkConversationStatus = async (convId: string) => {
    try {
      
      await chatApi.getMessages(convId);
    } catch (e) {
      
    }
  };

  const cleanupConnection = () => {
    if (connectionRef.current) {
      if (connectionRef.current.state === HubConnectionState.Connected) {
        if (conversation) {
          connectionRef.current.invoke('LeaveConversation', conversation.id).catch(() => {});
        }
      }
      connectionRef.current.stop();
      connectionRef.current = null;
    }
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    if (!name.trim()) newErrors.name = 'Name is required';
    if (!phone.trim()) newErrors.phone = 'Phone number is required';
    else if (!/^\+?[0-9\s-]{6,15}$/.test(phone)) newErrors.phone = 'Invalid phone number';
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Invalid email address';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleStartConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const response = await chatApi.startConversation({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        initialMessage: initialMessage.trim() || undefined
      });

      const conv: Conversation = {
        id: response.id || response.Id,
        visitorName: response.visitorName || response.VisitorName,
        visitorPhone: response.visitorPhone || response.VisitorPhone,
        visitorEmail: response.visitorEmail || response.VisitorEmail,
        status: response.status !== undefined ? response.status : response.Status,
        bitrixLeadId: response.bitrixLeadId || response.BitrixLeadId
      };

      setConversation(conv);
      localStorage.setItem('keenenter_visitor_conversation', JSON.stringify(conv));
      
      
      await loadMessages(conv.id);
      
      
      setInitialMessage('');
    } catch (err) {
      console.error('Failed to start conversation:', err);
      alert('Could not start conversation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !conversation) return;

    const content = inputMessage.trim();
    setInputMessage('');

    try {
      const response = await chatApi.sendVisitorMessage({
        conversationId: conversation.id,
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
    } catch (err: any) {
      console.error('Failed to send message:', err);
      
      if (err.response && err.response.data && err.response.data.message === 'Conversation is closed.') {
        const updated = { ...conversation, status: 1 };
        setConversation(updated);
        localStorage.setItem('keenenter_visitor_conversation', JSON.stringify(updated));
      } else {
        alert('Failed to send message. Please try again.');
      }
    }
  };

  const handleNewChat = () => {
    cleanupConnection();
    setConversation(null);
    setMessages([]);
    localStorage.removeItem('keenenter_visitor_conversation');
  };

  const toggleWidget = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setHasUnread(false);
    }
  };

  return (
    <div className="chat-widget-container">
      {}
      <button 
        className={`chat-trigger ${isOpen ? 'active' : ''}`}
        onClick={toggleWidget}
        aria-label="Open Chat"
      >
        {isOpen ? <X size={28} /> : <MessageCircle size={28} />}
        {hasUnread && <div className="chat-badge-alert">!</div>}
      </button>

      {}
      {isOpen && (
        <div className="chat-window glass-card">
          {}
          <div className="chat-header">
            <div className="chat-header-info">
              <div className={`status-indicator ${connStatus}`} title={`Status: ${connStatus}`} />
              <div>
                <div className="chat-header-title">Keenenter Support</div>
                <div className="chat-header-subtitle">
                  {conversation ? `Active Chat` : 'Typically replies in minutes'}
                </div>
              </div>
            </div>
            <button className="chat-close-btn" onClick={toggleWidget}>
              <X size={20} />
            </button>
          </div>

          {}
          {!conversation ? (
            
            <form className="chat-form-container" onSubmit={handleStartConversation}>
              <div className="chat-welcome-text">
                <h3>Start a Conversation</h3>
                <p>Please enter your details to connect with our team. A Lead will be automatically created in Bitrix24.</p>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visitor-name">Full Name *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="visitor-name"
                    type="text"
                    className="form-input"
                    style={{ width: '100%', paddingLeft: '2.5rem' }}
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <User size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                </div>
                {errors.name && <div className="form-error">{errors.name}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visitor-phone">Phone Number *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="visitor-phone"
                    type="tel"
                    className="form-input"
                    style={{ width: '100%', paddingLeft: '2.5rem' }}
                    placeholder="+1 234 567 8900"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                  <Phone size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                </div>
                {errors.phone && <div className="form-error">{errors.phone}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visitor-email">Email Address *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="visitor-email"
                    type="email"
                    className="form-input"
                    style={{ width: '100%', paddingLeft: '2.5rem' }}
                    placeholder="john@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <Mail size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                </div>
                {errors.email && <div className="form-error">{errors.email}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visitor-message">Message (Optional)</label>
                <textarea
                  id="visitor-message"
                  className="form-input form-textarea"
                  placeholder="How can we help you today?"
                  value={initialMessage}
                  onChange={(e) => setInitialMessage(e.target.value)}
                />
              </div>

              <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
                {loading ? <Loader2 className="spinner" size={18} /> : 'Start Chat'}
              </button>
            </form>
          ) : (
            
            <div className="chat-messages-container">
              <div className="chat-messages-scroll">
                {conversation.bitrixLeadId && (
                  <div className="chat-system-message">
                    Lead registered in CRM (ID: {conversation.bitrixLeadId})
                  </div>
                )}
                
                {messages.length === 0 && (
                  <div className="chat-system-message">
                    Starting chat... Send a message to start!
                  </div>
                )}

                {messages.map((msg) => {
                  const isVisitor = msg.senderType === 0;
                  return (
                    <div key={msg.id} className={`chat-message-row ${isVisitor ? 'visitor' : 'admin'}`}>
                      <div className="chat-bubble">
                        <div>{msg.content}</div>
                        <div className="chat-meta">
                          <span className="chat-sender-name">
                            {isVisitor ? 'You' : (msg.adminSenderName || 'Admin')}
                          </span>
                          <span className="chat-time">
                            {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                
                {conversation.status === 1 && (
                  <div className="chat-system-message" style={{ borderLeft: '3px solid var(--danger)', borderRadius: '4px' }}>
                    This conversation has been closed by the administrator. 
                    <button onClick={handleNewChat} className="admin-auth-link" style={{ fontSize: '0.75rem', marginTop: '0.4rem', display: 'block' }}>
                      Start a new chat
                    </button>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {}
              <div className="chat-footer">
                <form className="chat-input-form" onSubmit={handleSendMessage}>
                  <input
                    type="text"
                    className="chat-input"
                    placeholder={conversation.status === 1 ? "Conversation closed" : "Type a message..."}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    disabled={conversation.status === 1}
                  />
                  <button 
                    type="submit" 
                    className="chat-send-btn" 
                    disabled={!inputMessage.trim() || conversation.status === 1}
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default ChatWidget;
