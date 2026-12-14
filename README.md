# IP-G04-APP — AssetLog (Frontend)

Aplicação web (Single Page Application) do sistema **AssetLog** (*Sistema de Pedidos de Material Informático*), desenvolvida em **React 19**, **Vite 8**, CSS puro e **Lucide React**.

---

## Pré-requisitos

Certifique-se de que tem instalados os seguintes componentes antes de começar:

- [Node.js](https://nodejs.org/) versão **20.19+** ou **22.12+** (LTS recomendado)
- **npm** (incluído com o Node.js)
- [Git](https://git-scm.com/)
- Backend **`IP-G04-API`** configurado e em execução (por omissão em `https://localhost:7223`)

---

## 1. Instalação

1. **Clonar o repositório:**
   ```bash
   git clone https://github.com/ricardoarf2005/IP-G04-APP.git
   cd IP-G04-APP
   ```

2. **Instalar as dependências:**
   ```bash
   npm install
   ```

---

## 2. Ligação ao Backend (`IP-G04-API`)

Em ambiente de desenvolvimento, o Vite está configurado com um proxy em `vite.config.js` que encaminha automaticamente todos os pedidos `/api/*` para o backend:

```js
server: {
  proxy: {
    '/api': {
      target: 'https://localhost:7223',
      changeOrigin: true,
      secure: false,
    },
  },
}
```

- Garanta que o projeto **`IP-G04-API`** está a correr com o perfil `https` (`https://localhost:7223`).
- Se estiver a executar a API noutro endereço ou porta (por exemplo, `http://localhost:5093`), atualize o valor de `target` em `vite.config.js`.

---

## 3. Execução

Para iniciar o servidor de desenvolvimento:

```bash
npm run dev
```

Por omissão, a aplicação fica disponível em:

- **Frontend:** `http://localhost:5173` *(verifique o URL exato apresentado no terminal caso a porta 5173 já esteja em uso)*

---

## 4. Outros Comandos Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite com *Hot Module Replacement* (HMR). |
| `npm run build` | Compila a aplicação para produção na pasta `dist/`. |
| `npm run preview` | Inicia um servidor local para pré-visualizar a build de produção gerada em `dist/`. |
| `npm run lint` | Executa a análise estática de código com ESLint. |

---

## 5. Credenciais de Teste

Com a API (`IP-G04-API`) em execução, pode iniciar sessão com qualquer um dos utilizadores base criados automaticamente no arranque do backend (palavra-passe **`123`** para todos):

| Nome | E-mail | Perfil | Departamento |
| :--- | :--- | :--- | :--- |
| admin | `admin@example.com` | `MANAGER` | `IT` |
| Beatriz Neves | `beatriz_neves@natixis.com` | `MANAGER` | `IT` |
| Joana Araújo | `joana_araujo@natixis.com` | `EMPLOYEE` | `IT` |
| Ricardo Fernandes | `ricardo_fernandes@natixis.com` | `EMPLOYEE` | `HR` |
| Francisca Andrade | `francisca_andrade@natixis.com` | `TRAINEE` | `DEV` |
