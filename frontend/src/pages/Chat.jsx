import React, { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { Send, RefreshCw, AlertCircle, Sparkles, ChevronDown, X, ArrowUp, Bot, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';

import { useAuth } from '@/context/AuthContext';
import { useAgent } from '@/context/AgentContext';
import { useBranding } from '@/context/BrandingContext';
import { apiChatService } from '@/services/apiChat';
import { apiService } from '@/services/api';
import LeftSidebar from '@/components/layout/LeftSidebar';
import ChangePasswordDialog from '@/components/auth/ChangePasswordDialog';
import LinkPreview from '@/components/chat/LinkPreview';
import CodeBlock from '@/components/chat/CodeBlock';
// Lazy: o recharts é pesado e só é preciso quando uma mensagem traz um gráfico.
const ChartBlock = lazy(() => import('@/components/chat/ChartBlock'));
import MessageActions from '@/components/chat/MessageActions';
import ImagePreview from '@/components/chat/ImagePreview';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const MAX_CHARS = 2000;

const Chat = () => {
  const { user } = useAuth();
  const { agents, selectedAgent, selectAgent, suggestions } = useAgent();
  const { appName, logos } = useBranding();
  const AI = logos.icon;
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [loadingHistoryMessage, setLoadingHistoryMessage] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [sessionInfo, setSessionInfo] = useState({ sessionId: '', shortSessionId: '' });
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const [feedbackByRef, setFeedbackByRef] = useState({});
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (user?.must_change_password) {
      setShowPasswordDialog(true);
    }
  }, [user?.must_change_password]);

  // Dynamic titles
  const dynamicTitles = [
    "Vamos conversar, {first_name}!",
    "Como você está hoje, {first_name}?",
    "Bem-vindo de volta, {first_name}!",
    "Olá {first_name}, posso ajudar?",
    "Pronto para conversar, {first_name}?",
    "Seja bem-vindo, {first_name}!",
    "Conte comigo hoje, {first_name}!",
    "Posso te ajudar, {first_name}?",
    "Estou aqui para você, {first_name}!"
  ];

  const dynamicMessages = [
    "pensando...", "processando...", "refletindo...", "analisando...",
    "conectando as peças...", "organizando os pensamentos...",
    "compilando a resposta...", "verificando informações...",
    "elaborando a resposta...", "calibrando...",
    "um momento...", "trabalhando...", "em andamento...",
    "formulando a resposta..."
  ];

  const getRandomTitle = useCallback(() => {
    const idx = Math.floor(Math.random() * dynamicTitles.length);
    return dynamicTitles[idx].replace('{first_name}', user?.first_name || 'Usuário');
  }, [user?.first_name]);

  const getRandomMessage = useCallback(() => {
    return dynamicMessages[Math.floor(Math.random() * dynamicMessages.length)];
  }, []);

  const [currentTitle, setCurrentTitle] = useState('');
  const [currentMessage, setCurrentMessage] = useState('');
  const [currentLoadingMessage, setCurrentLoadingMessage] = useState('');

  // Salutation based on time of day
  const getSalutation = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 19) return 'Boa tarde';
    return 'Boa noite';
  };

  const focusTextarea = (force = false) => {
    setTimeout(() => {
      if (textareaRef.current && (force || document.activeElement === document.body)) {
        textareaRef.current.focus();
      }
    }, 100);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 180) + 'px';
  }, [newMessage]);

  const handleSessionSelect = async (selectedSessionId) => {
    try {
      setIsLoadingHistory(true);
      setLoadingHistoryMessage('Carregando conversa...');
      setError('');
      setCurrentTitle(getRandomTitle());
      setSessionInfo({ sessionId: selectedSessionId, shortSessionId: selectedSessionId.substring(0, 8) });
      apiChatService.sessionId = selectedSessionId;
      apiChatService.isInitialized = true;
      setIsConnected(true);

      const sessionEvents = await apiChatService.getSessionEvents(selectedSessionId);
      const historyMessages = sessionEvents.messages.map((msg, index) => ({
        id: `history_${msg.id || index}`,
        text: msg.text,
        sender: msg.sender,
        timestamp: msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString('pt-BR', { hour12: false, hour: '2-digit', minute: '2-digit' }) : '',
        isMarkdown: msg.isMarkdown || false
      }));

      setMessages(historyMessages);
      setShowSuggestions(historyMessages.length === 0);
      setSidebarOpen(false);
      focusTextarea();
    } catch (err) {
      setError(`Erro ao carregar sessão: ${err.message}`);
      setIsConnected(false);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    const initializeChat = async () => {
      try {
        setIsLoadingHistory(true);
        setLoadingHistoryMessage('Iniciando nova sessão...');
        setError('');
        setCurrentTitle(getRandomTitle());
        setCurrentMessage(getRandomMessage());
        setShowSuggestions(true);

        const sessionId = await apiChatService.initializeSession();
        const sessionStatus = apiChatService.getSessionStatus();
        setSessionInfo({ sessionId, shortSessionId: sessionStatus.shortSessionId });
        setIsConnected(true);
        setMessages([]);
        focusTextarea();
      } catch (err) {
        setError(`Erro ao conectar: ${err.message}`);
        setIsConnected(false);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    if (selectedAgent?.agent?.id) initializeChat();
  }, [selectedAgent, getRandomTitle, getRandomMessage]);

  const handleResetSession = async () => {
    try {
      setIsLoadingHistory(true);
      setLoadingHistoryMessage('Iniciando nova sessão...');
      setError('');
      setCurrentTitle(getRandomTitle());
      setShowSuggestions(true);

      const sessionId = await apiChatService.resetSession();
      const sessionStatus = apiChatService.getSessionStatus();
      setSessionInfo({ sessionId, shortSessionId: sessionStatus.shortSessionId });
      setIsConnected(true);
      setMessages([]);
      focusTextarea();
    } catch (err) {
      setError(`Erro ao reiniciar sessão: ${err.message}`);
      setIsConnected(false);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setNewMessage(suggestion);
    setShowSuggestions(false);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(suggestion.length, suggestion.length);
      }
    }, 50);
  };

  const callAgent = async (messageText) => {
    setIsLoading(true);
    setError('');
    try {
      const response = await apiChatService.sendMessage(messageText);
      const apiMessage = {
        id: Date.now() + 1,
        text: response.agent_response || response.message || response.answer || "Mensagem processada com sucesso!",
        sender: "contact",
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour12: false, hour: '2-digit', minute: '2-digit' }),
        isMarkdown: !!response.agent_response
      };
      setMessages(prev => [...prev, apiMessage]);
    } catch (err) {
      setError(`Erro ao enviar mensagem: ${err.message}`);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: `Erro ao processar mensagem: ${err.message}`,
        sender: "contact",
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour12: false, hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || isLoading || isLoadingHistory || !isConnected) return;
    if (messages.length === 0) setShowSuggestions(false);

    const messageText = newMessage.trim();
    const userMessage = {
      id: Date.now(),
      text: messageText,
      sender: "user",
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour12: false, hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    setNewMessage('');
    await callAgent(messageText);
  };

  const handleRegenerate = async (aiMessageIndex) => {
    if (isLoading || isLoadingHistory || !isConnected) return;
    // Find the last user message before this AI response
    const userMsg = [...messages].slice(0, aiMessageIndex).reverse().find(m => m.sender === 'user');
    if (!userMsg) return;
    // Remove the AI message and re-call
    setMessages(prev => prev.filter((_, i) => i !== aiMessageIndex));
    await callAgent(userMsg.text);
  };

  // messageRef estável por mensagem AI (independente de Date.now / history_*).
  // Permite persistência de feedback entre reloads.
  const messageRefByIndex = useMemo(() => {
    const refs = new Array(messages.length).fill(null);
    let aiCount = 0;
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].sender === 'contact') {
        refs[i] = `assistant_${aiCount}`;
        aiCount += 1;
      }
    }
    return refs;
  }, [messages]);

  // Carrega feedback persistido quando a sessão muda
  useEffect(() => {
    if (!sessionInfo.sessionId) {
      setFeedbackByRef({});
      return;
    }
    let cancelled = false;
    apiService.feedback
      .listForSession(sessionInfo.sessionId)
      .then((res) => {
        if (cancelled) return;
        // backend retorna "thumbs_up"/"thumbs_down"; UI usa "up"/"down".
        const normalized = {};
        Object.entries(res.data || {}).forEach(([ref, action]) => {
          if (action === 'thumbs_up') normalized[ref] = 'up';
          else if (action === 'thumbs_down') normalized[ref] = 'down';
        });
        setFeedbackByRef(normalized);
      })
      .catch((err) => {
        console.warn('feedback.listForSession failed', err?.message || err);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionInfo.sessionId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.scrollTo({ top: canvasRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  // Refocus after loading
  useEffect(() => {
    if (!isLoading && messages.length > 0) {
      setTimeout(() => focusTextarea(true), 200);
    }
  }, [isLoading, messages.length]);

  // Cycling loading messages
  useEffect(() => {
    let intervalId;
    if (isLoading && !isLoadingHistory && messages.length > 0) {
      setCurrentLoadingMessage(dynamicMessages[0]);
      intervalId = setInterval(() => {
        setCurrentLoadingMessage(prev => {
          const idx = dynamicMessages.indexOf(prev);
          return dynamicMessages[(idx + 1) % dynamicMessages.length];
        });
      }, 2000);
    }
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [isLoading, isLoadingHistory, messages.length]);

  const initials = (user?.first_name?.[0] || 'U').toUpperCase();
  const isEmpty = messages.length === 0;

  // Suggestion cards for welcome view
  const suggestionCards = suggestions.slice(0, 4).map((s, i) => {
    const hints = [
      'Informação rápida',
      'Consultar dados',
      'Ajuda operacional',
      'Pesquisa'
    ];
    return { title: s, hint: hints[i] || 'Perguntar', prompt: s };
  });

  return (
    <div className="gc-shell">
      {/* Ambient lines */}
      <div className="gc-bg">
        <div className="gc-line gc-line-1" />
        <div className="gc-line gc-line-2" />
        <div className="gc-line gc-line-3" />
      </div>

      {/* Password dialog */}
      <ChangePasswordDialog open={showPasswordDialog} onClose={() => setShowPasswordDialog(false)} />

      {/* Sidebar */}
      <LeftSidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onNewChat={handleResetSession}
        onSessionSelect={handleSessionSelect}
        currentSessionId={sessionInfo.sessionId}
        isLoading={isLoading || isLoadingHistory}
      />

      {/* Main chat area */}
      <div className="gc-main">
        {/* Top bar */}
        <div className="gc-topbar">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            <button className="gc-icon-btn gc-mobile-toggle" onClick={() => setSidebarOpen(true)} style={{ flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
            {agents && agents.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="gc-model-pill" style={{ minWidth: 0, maxWidth: '100%' }}>
                    <Sparkles size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span style={{ fontWeight: 500, flexShrink: 0 }}>{appName}</span>
                    {selectedAgent?.agent?.name && (
                      <span style={{ color: 'var(--foreground-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>· {selectedAgent.agent.name}</span>
                    )}
                    <ChevronDown size={13} style={{ flexShrink: 0 }} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={8}
                  collisionPadding={16}
                  className="gc-agent-dropdown"
                >
                  <DropdownMenuLabel className="px-3 py-2 text-xs uppercase tracking-wider text-foreground-subtle font-semibold">
                    Agentes disponíveis
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="gc-menu-separator" />
                  {agents.map((a) => (
                    <DropdownMenuItem
                      key={a.agent_id}
                      onClick={() => selectAgent(a.agent?.id)}
                      className="gc-menu-item cursor-pointer"
                    >
                      <Bot size={15} style={{ color: 'var(--foreground-muted)' }} />
                      <span style={{ flex: 1 }}>{a.agent?.name}</span>
                      {a.agent?.id === selectedAgent?.agent?.id && (
                        <Check size={14} style={{ color: 'var(--primary)' }} />
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="gc-model-pill" style={{ minWidth: 0, maxWidth: '100%', cursor: 'default' }}>
                <Sparkles size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <span style={{ fontWeight: 500, flexShrink: 0 }}>{appName}</span>
                {selectedAgent?.agent?.name && (
                  <span style={{ color: 'var(--foreground-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>· {selectedAgent.agent.name}</span>
                )}
              </div>
            )}
          </div>
          <div className="gc-topbar-right">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--foreground-subtle)' }}>
              <div style={{ width: 7, height: 7, borderRadius: 999, background: isConnected ? 'var(--success)' : 'var(--danger)' }} />
              {isConnected ? 'Conectado' : 'Desconectado'}
            </div>
          </div>
        </div>

        {/* Canvas */}
        <div className="gc-canvas" ref={canvasRef}>
          {isEmpty ? (
            /* Welcome state */
            <div className="gc-welcome">
              <img src={AI} alt={appName} className="gc-logo-big" />
              <div>
                <h1 className="gc-hello">{currentTitle || `${getSalutation()}, ${user?.first_name || 'Usuário'}`}</h1>
                <p className="gc-subhello" style={{ marginTop: 10 }}>Como posso ajudar hoje?</p>
              </div>

              {/* Loading */}
              {(isLoading || isLoadingHistory) && (
                <div style={{
                  padding: '10px 16px', borderRadius: 12,
                  background: 'color-mix(in oklab, var(--primary) 10%, transparent)',
                  border: '1px solid color-mix(in oklab, var(--primary) 20%, transparent)',
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13,
                }}>
                  <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
                  <span style={{ color: 'var(--primary)' }}>
                    {isLoadingHistory ? loadingHistoryMessage : (currentMessage || 'Iniciando sessão...')}
                  </span>
                </div>
              )}

              {/* Error */}
              {error && (
                <div style={{
                  padding: '10px 16px', borderRadius: 12, width: '100%', maxWidth: 640,
                  background: 'oklch(0.96 0.06 27 / 0.15)',
                  border: '1px solid oklch(0.62 0.23 27 / 0.3)',
                  display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13,
                }}>
                  <AlertCircle size={14} style={{ color: 'var(--danger)', marginTop: 2 }} />
                  <span style={{ flex: 1, color: 'var(--danger)' }}>{error}</span>
                  <button onClick={() => setError('')} style={{ background: 'none', border: 0, color: 'var(--danger)', cursor: 'pointer' }}>
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Suggestion cards */}
              {showSuggestions && suggestionCards.length > 0 && (
                <div className="gc-suggestions">
                  {suggestionCards.map(s => (
                    <button key={s.title} className="gc-suggest"
                      onClick={() => handleSuggestionClick(s.prompt)}
                      disabled={isLoading || isLoadingHistory || !isConnected}
                    >
                      <span className="gc-suggest-title">{s.title}</span>
                      <span className="gc-suggest-hint">{s.hint}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Thread */
            <div className="gc-thread">
              {messages.map((message, idx) => {
                const previousUserPrompt = message.sender === 'contact'
                  ? messages.slice(0, idx).reverse().find((m) => m.sender === 'user')?.text
                  : undefined;
                const stableRef = messageRefByIndex[idx];
                return (
                <div key={message.id} className="gc-msg" data-role={message.sender === 'user' ? 'user' : 'ai'}>
                  <div className="gc-msg-row">
                    <div className="gc-msg-avatar">
                      {message.sender === 'user'
                        ? initials
                        : <img src={AI} alt={appName} />
                      }
                    </div>
                    <div className="gc-bubble">
                      {message.sender === 'contact' && message.isMarkdown ? (
                        <div className="markdown-content">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            rehypePlugins={[rehypeSanitize]}
                            components={{
                              h1: (props) => <h1 className="text-lg font-bold mb-2" {...props} />,
                              h2: (props) => <h2 className="text-base font-bold mb-2" {...props} />,
                              h3: (props) => <h3 className="text-sm font-bold mb-1" {...props} />,
                              p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                              strong: (props) => <strong className="font-bold" {...props} />,
                              em: (props) => <em className="italic" {...props} />,
                              code: ({ className, children, ...props }) => {
                                const match = /language-(\w+)/.exec(className || '');
                                if (match) {
                                  const lang = match[1].toLowerCase();
                                  if (lang === 'recharts' || lang === 'chart') {
                                    return (
                                      <Suspense fallback={<div className="gc-chart-block" style={{ height: 280 }} />}>
                                        <ChartBlock>{children}</ChartBlock>
                                      </Suspense>
                                    );
                                  }
                                  return <CodeBlock language={match[1]}>{children}</CodeBlock>;
                                }
                                return (
                                  <code style={{ background: 'color-mix(in oklab, var(--foreground) 10%, transparent)', padding: '1px 6px', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: 13 }} {...props}>{children}</code>
                                );
                              },
                              pre: ({ children }) => <>{children}</>,
                              ul: (props) => <ul className="list-disc list-inside mb-2" {...props} />,
                              ol: (props) => <ol className="list-decimal list-inside mb-2" {...props} />,
                              li: (props) => <li className="mb-1" {...props} />,
                              a: ({ href, children }) => {
                                const isImage = /\.(jpg|jpeg|png|gif|webp|svg|avif)(\?.*)?$/i.test(href || '');
                                if (isImage) {
                                  return (
                                    <ImagePreview
                                      src={href}
                                      alt={typeof children === 'string' ? children : 'imagem'}
                                    />
                                  );
                                }
                                return <LinkPreview href={href}>{children}</LinkPreview>;
                              },
                              img: ({ src, alt }) => (
                                <ImagePreview src={src} alt={alt || 'imagem'} />
                              ),
                              table: ({ children }) => (
                                <div className="markdown-table-wrap">
                                  <table>{children}</table>
                                </div>
                              ),
                            }}
                          >
                            {message.text}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p>{message.text}</p>
                      )}
                    </div>
                  </div>
                  <div className="gc-msg-footer">
                    {message.sender === 'contact' ? (
                      <MessageActions
                        text={message.text}
                        canRegenerate={!String(message.id).startsWith('history_')}
                        onRegenerate={() => handleRegenerate(idx)}
                        agentId={selectedAgent?.agent?.id}
                        sessionId={sessionInfo.sessionId}
                        messageRef={stableRef}
                        userPrompt={previousUserPrompt}
                        feedback={feedbackByRef[stableRef] || null}
                        onFeedbackChange={(next) => setFeedbackByRef(prev => {
                          const copy = { ...prev };
                          if (next) copy[stableRef] = next;
                          else delete copy[stableRef];
                          return copy;
                        })}
                      />
                    ) : null}
                    <div className="gc-time">{message.timestamp}</div>
                  </div>
                </div>
                );
              })}

              {/* Typing indicator */}
              {isLoading && (
                <div className="gc-msg" data-role="ai">
                  <div className="gc-msg-row">
                    <div className="gc-msg-avatar"><img src={AI} alt="AI" /></div>
                    <div className="gc-bubble" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <span className="gc-typing"><span /><span /><span /></span>
                      <span style={{ color: 'var(--foreground-muted)', fontSize: 14, fontStyle: 'italic' }}>
                        {currentLoadingMessage || 'pensando...'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Error in thread */}
              {error && (
                <div style={{
                  padding: '10px 16px', borderRadius: 12, maxWidth: 620,
                  background: 'oklch(0.96 0.06 27 / 0.15)',
                  border: '1px solid oklch(0.62 0.23 27 / 0.3)',
                  display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13,
                }}>
                  <AlertCircle size={14} style={{ color: 'var(--danger)', marginTop: 2 }} />
                  <span style={{ flex: 1, color: 'var(--danger)' }}>{error}</span>
                  <button onClick={() => setError('')} style={{ background: 'none', border: 0, color: 'var(--danger)', cursor: 'pointer' }}>
                    <X size={14} />
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Floating composer */}
        <div className="gc-composer-wrap">
          <div className={`gc-composer gc-glass${composerFocused ? ' is-focused' : ''}`}>
            <div className="gc-composer-row">
              <textarea
                ref={textareaRef}
                value={newMessage}
                onChange={e => setNewMessage(e.target.value.slice(0, MAX_CHARS))}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                placeholder={isConnected ? `Pergunte ao ${appName}…` : "Aguardando conexão..."}
                rows={1}
                disabled={isLoading || isLoadingHistory || !isConnected}
              />
              <button
                className="gc-send"
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || isLoading || isLoadingHistory || !isConnected}
                aria-label="Enviar"
              >
                <ArrowUp size={16} strokeWidth={2.4} />
              </button>
            </div>
            <div className="gc-composer-foot">
              <div className="gc-foot-left">
                <span><span className="gc-kbd">↵</span> enviar</span>
                <span><span className="gc-kbd">shift + ↵</span> nova linha</span>
              </div>
              <span>{newMessage.length}/{MAX_CHARS}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Chat;
