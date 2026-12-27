# Guia de Implantação Hostinger - ARL CLIMA (Firebase Edition)

Este aplicativo foi migrado para uma arquitetura **Firebase**, o que significa que o banco de dados e a autenticação rodam na nuvem do Google. Para rodar na Hostinger, você deve tratá-lo como um **SPA (Single Page Application)**.

## 1. Gerar o Build
No ambiente de desenvolvimento ou no seu PC:
1. Certifique-se de que o arquivo `firebase-applet-config.json` está na raiz.
2. Execute o comando: `npm run build`
3. Isso criará uma pasta chamada `dist`.

## 2. Upload para Hostinger
1. Acesse o **Gerenciador de Arquivos** da Hostinger.
2. Vá para a pasta `public_html`.
3. Envie todo o **conteúdo** da pasta `dist` para dentro da `public_html`.

## 3. Configuração do .htaccess (SPA Routing)
Crie um arquivo `.htaccess` na `public_html` com o seguinte conteúdo para garantir que todas as rotas funcionem (evitando erro 404 ao atualizar a página):

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

## 4. Configuração no Console do Firebase (Obrigatório)
Para que o login e o banco de dados funcionem no seu domínio próprio:
1. Vá ao [Console do Firebase](https://console.firebase.google.com/).
2. Selecione seu projeto.
3. Vá em **Authentication > Settings > Authorized Domains**.
4. Adicione o seu domínio (ex: `seudominio.com.br`).

## 5. Google Login (Whitelist)
Se você estiver usando Google Login:
1. No Console do Google Cloud (APIs & Services > Credentials), edite o seu **OAuth 2.0 Client ID**.
2. Adicione seu domínio em **Authorized JavaScript origins** e **Authorized redirect URIs**.

---
**Nota:** O banco de dados agora é o Firestore. Você não precisa configurar MySQL na Hostinger para este aplicativo, tornando a hospedagem muito mais leve e rápida.
