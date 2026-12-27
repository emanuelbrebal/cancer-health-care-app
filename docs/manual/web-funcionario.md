# OncoMente — Manual do painel: conteúdo (uso diário)

> Público: equipe que alimenta o conteúdo do app. No sistema, funcionário e administrador têm o mesmo acesso
> (perfil ADMIN); este guia cobre as tarefas do dia a dia de conteúdo. Gestão de contas e privacidade estão em
> [`web-admin.md`](web-admin.md).
>
> Versão: dezembro de 2026. Prints: a capturar com dados de demonstração (ver `tasks/manual-de-uso.md`).

---

## 1. Acesso

### Entrar no painel
Para quem: equipe com conta ADMIN · Onde fica: endereço do painel (ex.: `https://admin.oncomente…`)

1. Informe **E-mail** e **Senha**.
2. Clique em **Entrar**.

Resultado: abre a tela **Início**, com atalhos para Conteúdo, Usuários, Privacidade e Minha conta.

Se algo der errado:
- “E-mail ou senha incorretos.”: confira os dados; depois de 5 tentativas em 1 minuto aparece “Muitas tentativas. Aguarde um minuto.”
- “Acesso bloqueado por 15 minutos…”: foram 5 senhas erradas para o mesmo e-mail. Espere ou use **Esqueci minha senha**, que libera o acesso na hora.
- “Acesso restrito a administradores.”: a conta é de paciente ou cuidador; peça acesso à equipe responsável.
- “Conta suspensa.”: a conta está suspensa; fale com outro administrador.

### Esqueci minha senha
1. Na tela de entrada, clique em **Esqueci minha senha** e informe o e-mail.
2. Copie o **código recebido por e-mail** e defina a nova senha (mínimo de 6 caracteres, com maiúscula, minúscula, número e símbolo).

Resultado: todas as sessões abertas são encerradas; entre de novo com a nova senha.

### Trocar a senha
Onde fica: clique no seu nome, no canto superior direito (**Minha conta**)

1. Informe a **Senha atual**, a **Nova senha** e repita a nova senha.
2. Salve. Você será desconectado de todos os dispositivos e entra de novo com a nova senha.

### Sessão
- O painel continua conectado ao recarregar a página (F5).
- **30 minutos sem interação** encerram a sessão (“Sessão encerrada após 30 minutos sem atividade.”).
- **Sair** (no menu lateral) encerra a sessão neste navegador.

---

## 2. Livros, filmes e séries

Onde fica: **Conteúdo** › abas **Livros**, **Filmes**, **Séries**

### Encontrar um item
- Use a busca por título (a lista atualiza ao parar de digitar) e os filtros **Status**, **Gênero** e **Gratuito**.
- Itens **inativos** aparecem na lista com o status, mas **não aparecem no app**.
- Os filtros ficam no endereço da página: ao editar um item e voltar, a lista reabre com os mesmos filtros.

### Cadastrar
1. Clique em **Cadastrar conteúdo**.
2. Preencha os campos obrigatórios (marcados com \*): título, gênero e os campos do tipo (autor para livro;
   ano e direção para filme; ano para série).
3. Opcional: sinopse, **Onde encontrar** (use **Adicionar local**, ex.: “Netflix, biblioteca municipal”), link
   externo e capa (ver seção 4).
4. Clique em **Salvar**.

Se algo der errado:
- “Já existe um livro com este título e autor.” (ou filme/série com o mesmo título e ano): o item já existe;
  procure-o na lista, inclusive entre os inativos.
- “Escolha um gênero ativo deste tipo.”: o gênero foi inativado; escolha outro ou reative-o em **Gêneros**.

### Editar
1. Na linha do item, clique no ícone de **Editar** (lápis).
2. Altere o que precisar e clique em **Salvar**. Só os campos alterados são enviados; sem mudança aparece
   “Nenhuma alteração para salvar.”

### Inativar e reativar
1. Na linha do item, clique no ícone de **Inativar** e confirme. O item deixa de aparecer no app na hora.
2. Para voltar, filtre **Status: Inativo** e clique no ícone de **Reativar**.

Inativar não apaga nada: dados e capa continuam guardados.

### Gêneros
Onde fica: **Conteúdo** › **Gêneros** (cada tipo de mídia tem os seus)

- **Novo gênero**, **Renomear gênero**, **Inativar gênero** e **Reativar gênero**.
- Um gênero com itens ativos não pode ser inativado: “Este gênero tem itens ativos. Mude o gênero desses itens ou
  inative-os antes.”

---

## 3. Atividades de lazer

Onde fica: **Conteúdo** › aba **Lazer**

Mesmo funcionamento da seção 2, com os campos **Nome**, **Tipo**, **Frequência**, **Sinopse** (por enquanto só
aparece no painel) e **Capa**. Filtros: **Status**, **Tipo** e **Frequência**.

---

## 4. Capa

Onde fica: campo **Capa** nos formulários de livro, filme, série e lazer

1. Clique em **Escolher imagem** (ou **Trocar imagem**) e selecione um arquivo **JPEG, PNG ou WebP de até 5 MB**.
2. Aguarde a prévia. Ela já mostra o recorte final:
   - livro, filme e série: retrato **2:3** (600 × 900);
   - lazer: paisagem **16:9** (960 × 540).
3. Clique em **Salvar** no formulário (o botão fica desabilitado enquanto a imagem é enviada).

Bom saber:
- O recorte é feito no **centro** da imagem; deixe o assunto principal no meio.
- Metadados da foto (como localização do celular) são removidos.
- Registre a fonte/licença da imagem antes de usar.
- **Remover capa** faz o app mostrar a ilustração padrão.
- Itens que vieram com o app mostram “Capa empacotada no app”; enviar uma imagem substitui essa capa.

Se algo der errado:
- “Envie uma imagem JPEG, PNG ou WebP.”: o arquivo não é imagem desses formatos (mudar a extensão não adianta).
- “A imagem pode ter até 5 MB.”: reduza a imagem antes de enviar.
