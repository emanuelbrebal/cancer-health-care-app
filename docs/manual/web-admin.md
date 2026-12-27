# OncoMente — Manual do painel: contas, privacidade e segurança

> Público: administradores do OncoMente. As tarefas de conteúdo (livros, filmes, séries, lazer e capas) estão em
> [`web-funcionario.md`](web-funcionario.md).
>
> Versão: dezembro de 2026. Prints: a capturar com dados de demonstração (ver `tasks/manual-de-uso.md`).

---

## 1. O que o painel mostra (e o que não mostra)

- Mostra: nome, e-mail (mascarado; o completo só sob **Mostrar e-mail**), perfil, pronome de tratamento, status e
  datas da conta; estado dos consentimentos; agregados de privacidade.
- **Não mostra**: telefone, data de nascimento, foto, diário, humor, tratamentos nem conversas com o mascote.
  Esses dados não chegam ao painel (nem pela API).
- O painel **não edita** dados nem senha de outras pessoas e **não altera consentimentos**: só o titular faz isso,
  pelo app.

---

## 2. Contas

### Encontrar uma conta
Onde fica: **Usuários**

1. Pesquise pelo **nome** (qualquer trecho) ou pelo **e-mail completo**. Parte do e-mail não encontra nada, de
   propósito: o painel não revela e-mails por prefixo.
2. Use os filtros **Status** (Ativa, Suspensa) e **Perfil** (Paciente, Cuidador, Administrador).
3. Clique no ícone de olho para abrir o detalhe.

Os filtros ficam no endereço da página: ao voltar do detalhe, a lista reabre na mesma consulta.

### Suspender uma conta
Para quê: bloquear o acesso sem apagar nada (abuso, pedido do titular, investigação).

1. No detalhe da conta, clique em **Suspender conta**.
2. Escreva o **motivo** (5 a 500 caracteres). Não escreva dados de saúde: o motivo fica registrado.
3. Clique em **Suspender**.

Resultado: “Conta suspensa. As sessões foram encerradas.” A sessão da pessoa no app termina em até 15 minutos
(quando o acesso atual expira) e o login passa a mostrar “Esta conta foi suspensa pela equipe do OncoMente.
Fale com o suporte para reativá-la.” Diário, tratamentos e consentimentos continuam
guardados.

Diferença importante: quando o **próprio titular** suspende a conta pelo app, ele pode reativá-la sozinho no
login. Quando a suspensão é feita **pelo painel**, só um administrador reativa. O detalhe mostra a origem
(“pelo painel” ou “pelo próprio titular”).

### Reativar uma conta
1. No detalhe de uma conta suspensa, clique em **Reativar conta** e confirme.

Resultado: “Conta reativada.” A pessoa entra com a mesma senha e encontra os dados como estavam.

### Excluir uma conta
Use só a pedido do titular. **Não é possível desfazer.**

1. No detalhe da conta, clique em **Excluir conta**.
2. Etapa 1: leia o aviso, escreva o **motivo** (ex.: “Pedido do titular por e-mail”) e clique em **Continuar**.
3. Etapa 2: digite o **e-mail completo da conta** e clique em **Excluir**.

Resultado: a conta e todos os dados pessoais e de saúde são apagados. Fica só um registro pseudonimizado (data,
perfil e motivo), visível em **Privacidade** › **Registro de exclusões**.

### O que o painel não deixa fazer
- Suspender ou excluir **a própria conta**.
- Suspender ou excluir **contas de administrador** (e a API nunca deixa o sistema sem um administrador ativo).
- Editar nome, e-mail, telefone ou senha de outra pessoa. Para senha, oriente o uso de “Esqueci minha senha” no
  app.

### Trilha das ações
Toda suspensão, reativação e exclusão feita pelo painel fica registrada no servidor com: quem fez, quando, o
motivo e a conta afetada (pseudonimizada, sem nome nem e-mail). A consulta dessa trilha é feita direto no banco
(tabela `admin_action_logs`); não há tela para ela.

---

## 3. Consentimentos de uma conta

Onde fica: **Usuários** › detalhe da conta › seção **Consentimentos**

- Mostra as três finalidades: **Dados de saúde** (diário, tratamentos e calendário), **Mascote com IA** e
  **Notificações**, com “Concedido” ou “Não concedido” e a data da última mudança.
- **Histórico de mudanças**: cada concessão ou negativa, com data e versão do termo.
- Sem registro, vale **não concedido** (“Nunca respondeu”).
- Somente leitura: o painel não concede nem revoga em nome de ninguém.

---

## 4. Privacidade

Onde fica: **Privacidade** (menu lateral)

### Consentimentos por finalidade
- **Termo vigente**: versão e data em que entrou em vigor.
- **Contas do app**: pacientes e cuidadores (administradores ficam fora dos números).
- Para cada finalidade: percentual e quantidade de **Concedido (versão vigente)**, **Negado ou nunca respondeu** e
  **Aceite em versão antiga** (aceite que não vale até a pessoa aceitar a versão nova).
- **Aceites ativos por versão do termo**: quantos aceites há em cada versão.

Regra de privacidade dos números:
- Grupos de **1 a 4 pessoas** aparecem como **“< 5”**, para ninguém ser identificado.
- Quando um lado de um par é “< 5”, o outro aparece como **“oculto”**, porque daria para descobrir o número
  escondido subtraindo do total.

### Registro de exclusões
Lista paginada das contas excluídas: **data**, **perfil**, **motivo** e um **identificador pseudonimizado**. Não há
e-mail nem nome; o identificador é um código gerado com uma chave que só o servidor tem, e o painel não consegue
voltar à pessoa.

---

## 5. Segurança do acesso

- A sessão do painel dura enquanto houver uso; **30 minutos sem interação** a encerram.
- Trocar ou redefinir a senha encerra a sessão em todos os dispositivos.
- Não compartilhe a conta de administrador: as ações ficam registradas no nome de quem entrou.
- Mensagens de bloqueio:
  - “Muitas tentativas. Aguarde um minuto.”: limite de tentativas de login atingido.
  - “Acesso bloqueado por 15 minutos…”: 5 senhas erradas para o mesmo e-mail. Redefinir a senha libera na hora.
  - “Acesso restrito a administradores.”: a conta não é ADMIN.
  - “Conta suspensa.”: a conta de administrador foi suspensa.
