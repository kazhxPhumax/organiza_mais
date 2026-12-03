# Guia de Ativação — Integração Gmail + Organiza+

A integração do Gmail com o Organiza+ utiliza **Google OAuth 2.0 oficial**, **Gmail API v1** (somente leitura) e **IA contextual (Google Gemini API + Motor NLP em Português)**.

## 1. Pré-requisitos no Google Cloud Console

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie ou selecione um projeto.
2. No menu **APIs e serviços > Biblioteca**, pesquise e ative a **Gmail API**.
3. Vá em **APIs e serviços > Tela de permissão OAuth**:
   - Escolha **Externo** (ou Interno, se usar Google Workspace).
   - Em **Escopos**, adicione somente os escopos mínimos necessários:
     - `https://www.googleapis.com/auth/gmail.readonly`
     - `https://www.googleapis.com/auth/userinfo.email`
   - Enquanto o app estiver em modo *Teste*, adicione os e-mails Gmail que farão login em **Usuários de teste**.
4. Vá em **APIs e serviços > Credenciais > Criar credenciais > ID do cliente OAuth**:
   - Tipo de aplicativo: **Aplicativo da Web**.
   - Em **Origens JavaScript autorizadas**, adicione a URL onde o Organiza+ está rodando (ex.: `http://localhost:8080`).
   - Se for usar o backend opcional (`backend/server.js`), adicione também em **URIs de redirecionamento autorizados**: `http://localhost:3001/api/auth/google/callback`.

## 2. Como rodar o Organiza+ (Modo Direto no Navegador)

> **Importante:** o Google OAuth 2.0 não funciona quando o `index.html` é aberto diretamente via `file://`. Sirva a pasta `Organiza+` em um servidor HTTP local (`http://localhost:8080`).

1. Inicie um servidor HTTP estático na pasta `Organiza+` (por exemplo: `npx serve . -l 8080`, `python -m http.server 8080`, ou Live Server do VS Code na porta `8080`).
2. Abra `http://localhost:8080`, entre na sua conta do Organiza+ e acesse **Configurações > Conectar Gmail** ou a aba **Gmail IA** no menu lateral.
3. Clique em **Configurar API / OAuth**, cole seu **Google OAuth Client ID** e, opcionalmente, sua chave da **Gemini API** (sem chave Gemini, o Organiza+ usa o motor NLP local inteligente em Português).
4. Clique em **Conectar Gmail** e autorize a leitura somente-leitura na tela oficial do Google.

## 3. Como rodar com o Backend Opcional (Refresh Token + Gemini no Servidor)

Para renovação automática de tokens (`offline` access) e proteção da chave da Gemini API no servidor:

```bash
cd Organiza+/backend
npm install
cp .env.example .env
# Preencha GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TOKEN_ENCRYPTION_SECRET e GEMINI_API_KEY
npm start
```

Depois, em **Gmail IA > Configurar API / OAuth**, selecione **Backend Organiza+ (OAuth Code + Refresh Token)** e informe `http://localhost:3001`.
