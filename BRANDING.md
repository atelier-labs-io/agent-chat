# BRANDING — Pontos de customização do whitelabel

Este documento lista todos os pontos onde a marca neutra "Agent Chat" deve ser substituída pela identidade do seu cliente. A base já vem com placeholders genéricos (logos SVG, paleta slate-blue, copy neutra em pt-PT).

## 1. Nome da aplicação (texto exibido)

Procure e substitua **"Agent Chat"** por o seu nome:

| Arquivo | O que aparece |
|---|---|
| `frontend/index.html` | `<title>`, `og:title`, `twitter:title`, JSON-LD `Organization`/`WebApplication` |
| `frontend/src/pages/Home.jsx` | Hero copy, footer, mock chat |
| `frontend/src/pages/Chat.jsx` | Pill do agente, placeholder do composer |
| `frontend/src/components/auth/LoginForm.jsx` | Subtítulo do login, footer |
| `frontend/.env.example` | `VITE_APP_NAME` |
| `backend/app/main.py` | `title=`, `description=`, mensagens de `/health` e `/` |
| `backend/app/admin/__init__.py` | `title=` do SQLAdmin |
| `backend/app/admin/templates/sqladmin/index.html` | Cabeçalho do dashboard |
| `backend/app/services/email.py` | Assuntos e corpo dos e-mails transacionais (assinatura, recuperação, ativação) |
| `backend/app/__init__.py` | `__author__` |
| `backend/app/pyproject.toml` | `name`, `description`, `authors` |

## 2. Logos / favicon / app icon

Os ficheiros são **SVGs placeholder** com glyph genérico de chat. Para customizar, **substitua o conteúdo** mantendo os nomes:

| Caminho | Onde aparece |
|---|---|
| `frontend/src/assets/logo-light.svg` | Login, Setup password, Forgot password, Header, Sidebar (modo claro), Home (mock) |
| `frontend/src/assets/logo-dark.svg` | Sidebar (modo escuro), Home (navbar) |
| `frontend/src/assets/bot-avatar.svg` | Avatar do assistente no chat e na mock landing |
| `frontend/src/assets/app-icon.svg` | (não referenciado por imports — disponível para uso) |
| `frontend/public/app-icon.svg` | Favicon e apple-touch-icon (referenciado em `index.html`) |
| `backend/app/admin/statics/logo-light.svg` | Login do SQLAdmin |
| `backend/app/admin/statics/logo-dark.svg` | Header do SQLAdmin |
| `backend/app/admin/statics/app-icon.svg` | Favicon do SQLAdmin |

Os SVGs usam `currentColor` para o glyph, por isso herdam a cor do contexto. Se preferir PNGs, substitua e atualize os imports correspondentes em `frontend/src/components/**/*.jsx` e `frontend/src/pages/**/*.jsx`.

## 3. Paleta de cores (tema)

A base atual é **slate-blue** (`oklch(0.55 0.05 250)` no light, `oklch(0.65 0.06 250)` no dark) — neutra, segura como default. Para trocar:

### CSS principal

`frontend/src/global.css` — bloco `:root` e `.dark` definem todos os tokens shadcn/ui (`--primary`, `--primary-hover`, `--ring`, `--sidebar-primary`, etc.) e tokens estendidos. Procure por `oklch(... ... 250)` e ajuste:
- O 1º número é luminosidade (light theme: ~0.50–0.55; dark theme: ~0.65–0.75).
- O 2º número é croma (saturação) — aumente para mais "brand color", mantenha baixo (≤ 0.10) para neutro.
- O 3º é o matiz (hue): 163 = emerald, 250 = slate-blue, 30 = laranja, 0 = vermelho, 130 = verde-claro, 280 = roxo, etc.

### Hex / rgba "hardcoded"

Ainda no `global.css`, há valores em hex/rgba para gradientes e efeitos de fundo (classes `.futuristic-background`, `.home-page`, `.neon-border`). Substitua:
- `#475569`, `#334155`, `#1e293b`, `#0f172a` → cores da sua marca
- `rgba(148, 163, 184, …)`, `rgba(100, 116, 139, …)` → variantes RGBA

### Theme-color do navegador

`frontend/index.html`:
```html
<meta name="theme-color" content="#475569">
```

### Classes Tailwind (`slate-*`)

`frontend/src/pages/Home.jsx` e `ChangePasswordDialog.jsx` usam classes literais `slate-300`, `slate-500`, `slate-600`, etc. Se você trocar a paleta para outra cor, ajuste estas classes (ou use as variáveis CSS via `text-primary`, `bg-primary` quando possível).

## 4. URLs / domínios

| Arquivo | Placeholder atual |
|---|---|
| `frontend/index.html` | `https://example.com/` (canonical, OG, Twitter, JSON-LD) |
| `frontend/index.html` | `https://example.com/og-image.png`, `https://example.com/logo.svg` |
| `.env.example` | `EMAIL_LOGO_URL=https://example.com/logo.png` |
| `backend/app/pyproject.toml` | `dev@example.com` (autor) |

## 5. E-mails transacionais

`backend/app/services/email.py` — três tipos:
- **Senha temporária** (`send_password_email`): assunto e corpo
- **Ativação de conta** (`send_activation_email`): convite com link
- **Recuperação de palavra-passe** (`send_recovery_email`)

Ajuste o **`FOOTER`** para incluir a sua URL/contacto e o conteúdo dos textos. O idioma default é **pt-PT**.

## 6. Texto da landing (Home)

`frontend/src/pages/Home.jsx` tem:
- Mock de chat (`CHAT_SCRIPT`) — exemplos de Q&A genéricos sobre relatórios. Adapte para o seu domínio.
- Hero: badge ("Assistente inteligente para a sua equipa"), heading e descrição.
- Tags de categoria: `['Suporte', 'Operações', 'Análise', 'Automação']`.
- Section title: "Desbloqueie o futuro da sua equipa".
- Cards de features (IA Conversacional / Seguro e Privado / Rápido e Eficiente).
- Footer: "Agent Chat &copy; …".

## 7. Banco de dados

`/.env.example` e `Makefile` referenciam `agent_chat` / `agent_chat_user` como nomes de exemplo. Se o seu ambiente real usa outros nomes, basta editar `agent.env`. **Não há migrations Alembic que criem a base** — só schema dentro dela.

## 8. Identidade do utilizador (campos opcionais)

A tabela `users` tem dois campos opcionais sem validação: `company_code` (até 6 chars) e `company_name` (até 255 chars). São puramente informativos — não há regex de marca. Use livremente para o seu domínio (ex: `tenant_id`, código de filial, etc.) ou ignore.

## 9. Integrações analíticas (opcionais)

| Variável | Onde |
|---|---|
| `VITE_GA_MEASUREMENT_ID` | Google Analytics — usado em `frontend/src/utils/analytics.js` |
| `VITE_CLARITY_PROJECT_ID` | Microsoft Clarity |

Defina em `agent.env` para ativar; deixe vazio para desativar.

## 10. Checklist de customização

```
[ ] Substituir os 4 SVGs placeholder (logo-light, logo-dark, bot-avatar, app-icon) — frontend/src/assets/ e backend/app/admin/statics/ e frontend/public/
[ ] Trocar "Agent Chat" pelo nome real (ver §1 — global search & replace é seguro)
[ ] Ajustar paleta no global.css (mudar hue 250) — opcional se neutro estiver OK
[ ] Atualizar metadados sociais em frontend/index.html (canonical, og:url, og:image, JSON-LD)
[ ] Configurar agent.env com domínios e credenciais reais
[ ] Customizar copy de Home.jsx para o domínio do cliente
[ ] Customizar e-mails em backend/app/services/email.py (rodapé + assuntos se quiser)
[ ] Alterar VITE_APP_NAME e atualizar pyproject.toml (name/authors)
[ ] (Opcional) Trocar "MIT" no LICENSE pelo modelo de licença escolhido
```
