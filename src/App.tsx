import { useState } from 'react';
import { Shield, Layers, Zap, ArrowRight, CheckCircle } from 'lucide-react';
import ChatWidget from './components/ChatWidget';
import AdminPortal from './components/AdminPortal';

function App() {
  const [currentView, setCurrentView] = useState<'visitor' | 'admin'>('visitor');

  return (
    <div className="app-container">
      <header className="main-header glass-card" style={{ margin: '1rem 2rem', borderRadius: '50px' }}>
        <div className="logo" onClick={() => setCurrentView('visitor')}>
          <span className="logo-dot"></span>
          <span>Keenenter</span>
        </div>
        
        
        <nav className="nav-links">
          <button 
            className={`btn-nav ${currentView === 'visitor' ? 'active' : ''}`}
            onClick={() => setCurrentView('visitor')}
          >
            Visitor Site
          </button>
          <button 
            className={`btn-nav ${currentView === 'admin' ? 'active' : ''}`}
            onClick={() => setCurrentView('admin')}
          >
            Admin Dashboard
          </button>
        </nav>
      </header>

      {currentView === 'visitor' ? (
        
        <>
          <main className="landing-page">
            <section className="hero-section">
              <div className="hero-content">
                <div className="hero-badge">Next-Gen Tech Partners</div>
                <h1 className="hero-title">
                  Elevating Your <span className="accent-text">Digital Ambitions</span>
                </h1>
                <p className="hero-desc">
                  We design and construct premium web applications, bespoke clean architectures, 
                  and automated CRM workflows with Bitrix24. 
                </p>
                <div className="hero-actions">

                  <button 
                    className="btn-primary"
                    onClick={() => {
                      const bubbleBtn = document.querySelector('.chat-trigger') as HTMLButtonElement;
                      if (bubbleBtn) bubbleBtn.click();
                    }}
                  >
                    <span>Talk to an Expert</span>
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>

              <div className="hero-visual">
                <div className="glowing-globe"></div>

                <div className="mock-ui-card glass-card">
                  <div className="card-header">
                    <div className="avatar-mock">B24</div>
                    <div>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 700 }}>CRM Synchronization</h4>
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Lead Status: Synchronized</p>
                    </div>
                  </div>
                  <div className="card-line medium" style={{ background: 'var(--accent)' }}></div>
                  <div className="card-line" style={{ width: '90%' }}></div>
                  <div className="card-line short"></div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', fontSize: '0.75rem', color: 'var(--success)', fontWeight: 'bold' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <CheckCircle size={14} /> Webchat online
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>100% Secure</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="features-section">
              <h2 className="section-title">What We Do Best</h2>
              <div className="features-grid">
                
                <div className="feature-card glass-card">
                  <div className="feature-icon-wrapper">
                    <Layers size={24} />
                  </div>
                  <h3>Clean Architectures</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Standardized, highly testable decoupled architectures (like DDD, Clean Architecture) that grow seamlessly with your team.
                  </p>
                </div>

                <div className="feature-card glass-card">
                  <div className="feature-icon-wrapper">
                    <Shield size={24} />
                  </div>
                  <h3>CRM Integrations</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Automatic Lead generation, synchronization, comments logging, and status tracking using Bitrix24 open API integrations.
                  </p>
                </div>

                <div className="feature-card glass-card">
                  <div className="feature-icon-wrapper">
                    <Zap size={24} />
                  </div>
                  <h3>Real-time Channels</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Instant messaging backend via ASP.NET Core SignalR hub, guaranteeing sub-second response times on both client and agent panels.
                  </p>
                </div>

              </div>
            </section>
          </main>

          <ChatWidget />
        </>
      ) : (
        
        <AdminPortal />
      )}
    </div>
  );
}

export default App;
