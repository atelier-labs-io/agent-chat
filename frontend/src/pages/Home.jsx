import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Shield, Zap, MessageSquare, Sparkles, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBranding } from '@/context/BrandingContext';


const CHAT_SCRIPT = [
  { role: 'bot', text: 'Olá! Sou o seu assistente. Como posso ajudar hoje?' },
  { role: 'user', text: 'Podes resumir os dados do último relatório?' },
  { role: 'bot', text: 'Claro. O relatório indica um aumento de 12% nos pedidos no último trimestre, com maior crescimento na região norte. Posso detalhar por categoria se quiser.' },
  { role: 'user', text: 'Sim, mostra os principais destaques.' },
  { role: 'bot', text: 'Os três principais destaques são: aumento de 18% em pedidos recorrentes, redução de 7% no tempo médio de resposta e melhoria de 9% na satisfação dos utilizadores.' },
];

const TYPING_DURATION = 1400;
const PAUSE_BETWEEN_MESSAGES = 1200;
const PAUSE_BEFORE_RESTART = 4000;

const useAnimatedChat = () => {
  const [messages, setMessages] = useState([]);
  const [typingRole, setTypingRole] = useState(null);
  const timeoutRef = useRef(null);

  useEffect(() => {
    let scriptIndex = 0;
    let cancelled = false;

    const showNextMessage = () => {
      if (cancelled) return;
      const msg = CHAT_SCRIPT[scriptIndex];

      setTypingRole(msg.role);

      timeoutRef.current = setTimeout(() => {
        if (cancelled) return;
        setTypingRole(null);
        setMessages((prev) => [...prev, msg]);
        scriptIndex++;

        if (scriptIndex < CHAT_SCRIPT.length) {
          timeoutRef.current = setTimeout(showNextMessage, PAUSE_BETWEEN_MESSAGES);
        } else {
          timeoutRef.current = setTimeout(() => {
            if (cancelled) return;
            setMessages([]);
            scriptIndex = 0;
            showNextMessage();
          }, PAUSE_BEFORE_RESTART);
        }
      }, TYPING_DURATION);
    };

    timeoutRef.current = setTimeout(showNextMessage, 600);

    return () => {
      cancelled = true;
      clearTimeout(timeoutRef.current);
    };
  }, []);

  return { messages, typingRole };
};

const Home = () => {
  const { messages, typingRole } = useAnimatedChat();
  const { appName, logos } = useBranding();
  const chatContainerRef = useRef(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, typingRole]);

  return (
    <main className="home-page min-h-screen w-full">
      {/* Navbar */}
      <nav className="relative z-20 w-full px-6 py-5 border-b border-white/10 overflow-visible">
        <div className="max-w-6xl mx-auto flex items-center justify-center sm:justify-between">
          <img
            src={logos.dark}
            alt={appName}
            className="h-40 w-auto -my-8"
          />
          <div className="hidden sm:flex items-center gap-4">
            <Link
              to="/login"
              className="text-base text-gray-300 hover:text-white transition-colors"
            >
              Iniciar Sessão
            </Link>
          </div>
        </div>
      </nav>

      {/* CTA mobile — abaixo da navbar */}
      <div className="flex justify-center py-6 sm:hidden">
        <Link to="/login">
          <Button className="futuristic-button px-8 py-6 text-base">
            Começar Agora
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Hero Section — split layout */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 pt-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left — Text content */}
          <div>
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm text-primary backdrop-blur-sm">
              <Sparkles className="h-4 w-4" />
              <span>Assistente inteligente para a sua equipa</span>
            </div>

            {/* Heading */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.1] mb-4">
              Conversas inteligentes para o seu dia a dia
            </h1>

            {/* Description */}
            <p className="text-lg text-gray-400 leading-relaxed mb-8 max-w-lg">
              Agentes especializados num único assistente. Foco em otimizar processos, responder a questões e apoiar decisões — adaptável a qualquer área da sua organização.
            </p>

            {/* Category tags */}
            <div className="flex flex-wrap gap-2 mb-8">
              {['Suporte', 'Operações', 'Análise', 'Automação'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-gray-300 backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* CTA */}
            <Link to="/login" className="hidden sm:inline-block">
              <Button className="futuristic-button px-8 py-6 text-base">
                Começar Agora
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>

          {/* Right — Chat preview card (light theme) */}
          <div className="relative">
            <div className="rounded-2xl border border-gray-200 bg-white p-2 shadow-2xl shadow-black/10">
              <div className="rounded-xl bg-gray-50 p-5 sm:p-6">
                {/* Mock nav bar */}
                <div className="flex items-center gap-3 mb-5 pb-4 border-b border-gray-200">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100">
                    <img src={logos.icon} alt={appName} loading="lazy" className="h-8 w-8 shrink-0 rounded-full" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    <img
                      src={logos.light}
                      alt={appName}
                      loading="lazy"
                      className="h-20 w-auto -my-3"
                    />
                  </span>
                  <div className="flex gap-1.5 ml-auto">
                    <div className="h-2.5 w-2.5 rounded-full bg-slate-400"></div>
                    <div className="h-2.5 w-2.5 rounded-full bg-yellow-400"></div>
                    <div className="h-2.5 w-2.5 rounded-full bg-red-400"></div>
                  </div>
                </div>

                {/* Animated chat messages */}
                <div ref={chatContainerRef} className="space-y-4 h-[260px] overflow-y-auto chat-scroll">
                  {messages.map((msg, i) => (
                    <ChatBubble key={i} role={msg.role} text={msg.text} />
                  ))}

                  {/* Typing indicator (dots) */}
                  {typingRole && (
                    <div className={`flex items-start gap-3 ${typingRole === 'user' ? 'justify-end' : ''}`}>
                      {typingRole === 'bot' && (
                        <img src={logos.icon} alt={appName} className="h-8 w-8 shrink-0 rounded-full" />
                      )}
                      <div className={`rounded-lg px-4 py-3 text-sm ${
                        typingRole === 'bot'
                          ? 'bg-gray-100 rounded-bl-sm'
                          : 'bg-primary rounded-br-sm'
                      }`}>
                        <span className="typing-dots flex gap-1">
                          <span className={`h-1.5 w-1.5 rounded-full animate-bounce ${typingRole === 'bot' ? 'bg-gray-400' : 'bg-white/70'}`} style={{ animationDelay: '0ms' }}></span>
                          <span className={`h-1.5 w-1.5 rounded-full animate-bounce ${typingRole === 'bot' ? 'bg-gray-400' : 'bg-white/70'}`} style={{ animationDelay: '150ms' }}></span>
                          <span className={`h-1.5 w-1.5 rounded-full animate-bounce ${typingRole === 'bot' ? 'bg-gray-400' : 'bg-white/70'}`} style={{ animationDelay: '300ms' }}></span>
                        </span>
                      </div>
                    </div>
                  )}

</div>

                {/* Mock input */}
                <div className="mt-5 flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3">
                  <MessageSquare className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-400">Pergunte ao {appName}...</span>
                  <div className="ml-auto flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                    <Send className="h-3.5 w-3.5 text-white" />
                  </div>
                </div>
              </div>
            </div>

            {/* Decorative glow behind the card */}
            <div className="absolute -inset-4 rounded-3xl bg-primary/20 blur-2xl -z-10"></div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 px-6 py-16 border-t border-white/10">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-white text-center mb-12">
            Desbloqueie o futuro da sua equipa
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Bot className="h-6 w-6 text-primary" />}
              title="IA Conversacional"
              description="Agentes inteligentes especializados para diferentes áreas da sua organização."
            />
            <FeatureCard
              icon={<Shield className="h-6 w-6 text-primary" />}
              title="Seguro e Privado"
              description="Autenticação robusta e controlo de acesso por utilizador."
            />
            <FeatureCard
              icon={<Zap className="h-6 w-6 text-primary" />}
              title="Rápido e Eficiente"
              description="Respostas instantâneas para otimizar o seu fluxo de trabalho diário."
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-8 text-center text-sm text-gray-500 border-t border-white/10">
        {appName} &copy; {new Date().getFullYear()}. Todos os direitos reservados.
      </footer>
    </main>
  );
};

const ChatBubble = ({ role, text }) => {
  const { appName, logos } = useBranding();
  return (
  <div className={`flex items-start gap-3 ${role === 'user' ? 'justify-end' : ''} animate-[fadeSlideIn_0.3s_ease-out]`}>
    {role === 'bot' && (
      <img src={logos.icon} alt={appName} className="h-8 w-8 shrink-0 rounded-full" />
    )}
    {role === 'user' && (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white text-xs font-bold order-last">
        U
      </div>
    )}
    <div className={`rounded-lg px-4 py-3 text-sm max-w-[85%] ${
      role === 'bot'
        ? 'bg-gray-100 text-gray-900 rounded-bl-sm'
        : 'bg-primary text-white rounded-br-sm'
    }`}>
      {text}
    </div>
  </div>
  );
};

const FeatureCard = ({ icon, title, description }) => (
  <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm p-6 transition-all hover:border-primary/30 hover:bg-white/[0.07] hover:-translate-y-1">
    <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-primary/10 p-2.5">
      {icon}
    </div>
    <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
    <p className="text-sm text-gray-400 leading-relaxed">{description}</p>
  </div>
);

export default Home;
