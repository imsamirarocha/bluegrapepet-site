# Como colocar o chat de encomendas no ar (grátis)

Faça no computador. Leva uns 10 a 15 minutos. O Claude te acompanha em cada passo.

## 1. Supabase (guarda as mensagens e as fotos)
1. Entre em https://supabase.com e crie uma conta (pode ser com o Google).
2. Clique em **New project**. Nome: `blue-grape-pet`. Crie uma senha do banco e guarde só com você. Região: a mais perto dos seus clientes (ex.: East US).
3. Vá em **Authentication > Sign In / Providers** e ligue **Allow anonymous sign-ins** (é assim que os clientes entram no chat sem precisar de senha).
4. Vá em **SQL Editor > New query**, cole todo o arquivo `schema.sql` e clique em **Run**.
5. Vá em **Authentication > Users > Add user** e crie o SEU login (seu e-mail e uma senha só sua).
6. Volte no **SQL Editor** e rode a última linha do `schema.sql`, trocando pelo seu e-mail. Isso faz de você a administradora.
7. Vá em **Project Settings > API** e mande pro Claude a **Project URL** e a **anon public key**. (A anon key é pública e pode ir no site. Nunca mande a **service_role**.)

## 1b. Login com Google (opcional pro cliente, mas precisa configurar uma vez)
1. Entre em https://console.cloud.google.com com a sua conta Google e crie um projeto `Blue Grape Pet`.
2. Em **APIs e serviços > Tela de consentimento OAuth**: tipo **Externo**, nome do app `Blue Grape Pet`, seu e-mail. Depois clique em **Publicar app** (se ficar em "Teste", só você consegue entrar).
3. Em **Credenciais > Criar credenciais > ID do cliente OAuth**: tipo **Aplicativo da Web**. Em **URIs de redirecionamento autorizados** coloque o endereço que o Supabase mostra em Authentication > Sign In / Providers > Google (termina em `/auth/v1/callback`).
4. Copie o **ID do cliente** e a **chave secreta** e cole no Supabase, em **Authentication > Sign In / Providers > Google**, e ligue o Google. (Essa chave secreta você cola direto no Supabase. Não precisa mandar pro Claude.)
5. Depois do passo 2 (Netlify), em **Authentication > URL Configuration** coloque o link do seu site em **Site URL** e em **Redirect URLs**.

## 2. Netlify (deixa o site no ar)
1. O Claude te manda a pasta `site-encomendas` já com a configuração.
2. Entre em https://app.netlify.com/drop, crie uma conta e arraste a pasta pra página.
3. Pronto: o Netlify te dá um link tipo `nome.netlify.app`. Dá pra trocar o nome em **Site settings**.

## 3. Usar
- **Link pros clientes:** `https://SEU-SITE.netlify.app/` (coloque na mensagem automática do Instagram, TikTok e Facebook e na bio).
- **Seu quadro:** `https://SEU-SITE.netlify.app/admin.html` (entre com o login do passo 1.5). Salve na tela inicial do celular.
- Em **Configurar**, coloque os dados da Wise antes de mandar o primeiro pagamento.
