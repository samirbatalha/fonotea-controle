# 🧩 FonoTEA — Controle de Atendimentos

Sistema de controle de atendimentos fonoaudiológicos especializado em **TEA (Transtorno do Espectro Autista)**.

## ✨ Funcionalidades

- **Cadastro de pacientes** com nível de suporte (DSM-5), comorbidades, áreas de intervenção e método de CAA
- **Registro de atendimentos** com engajamento, regulação emocional, uso de CAA e evolução
- **Relatórios visuais** de frequência, áreas trabalhadas, engajamento e uso de CAA
- **Painel geral** com resumo diário e mensal
- **Prontuário individual** com histórico completo de cada paciente
- **Dados salvos no navegador** (localStorage) — funciona offline

## 🚀 Como rodar localmente

```bash
# 1. Instale as dependências
npm install

# 2. Rode o servidor de desenvolvimento
npm run dev

# 3. Acesse no navegador
# → http://localhost:5173
```

## 📦 Deploy na Vercel (gratuito)

1. Suba este repositório no GitHub
2. Acesse [vercel.com](https://vercel.com) e faça login com GitHub
3. Clique em **"Add New Project"**
4. Selecione o repositório **fonotea-controle**
5. A Vercel detecta o Vite automaticamente — clique **Deploy**
6. Pronto! Você recebe um link tipo `fonotea-controle.vercel.app`

Cada `git push` atualiza o site automaticamente.

## 🛠️ Tecnologias

- React 18
- Vite 6
- localStorage para persistência
- CSS-in-JS (inline styles)

## 📝 Observações

- Os dados ficam salvos **no navegador do usuário** (localStorage)
- Se limpar os dados do navegador, os registros são perdidos
- Para uma versão de produção com múltiplos usuários, seria necessário um backend com banco de dados

---

Desenvolvido para apoiar profissionais de fonoaudiologia no acompanhamento de pacientes com TEA 🧩
