# Integração oficial do Instagram — plano de implementação

## Decisão técnica

Usar **Instagram API com Instagram Login (Business Login for Instagram)** para conectar a conta profissional do Mundo Útil. Essa modalidade permite conectar contas profissionais de empresas e criadores sem exigir uma Página do Facebook vinculada.

Documentação oficial consultada:
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login
- https://developers.facebook.com/documentation/instagram-platform/content-publishing
- https://developers.facebook.com/documentation/instagram-platform/app-review

## Permissões mínimas

Para a primeira entrega, solicitar somente:
- `instagram_business_basic` — identificar a conta profissional autorizada.
- `instagram_business_content_publishing` — permitir publicação de conteúdo após autorização explícita.

Não solicitar permissões de mensagens, comentários, insights, anúncios ou marcação de produtos nesta primeira versão. Elas só serão adicionadas se houver um caso de uso aprovado.

## Fluxo oficial

1. O proprietário autenticado inicia a conexão no painel.
2. O Worker cria um `state` aleatório, de uso único, vinculado à sessão do proprietário e com validade curta; guarda somente o hash/registro necessário no D1.
3. O navegador é redirecionado para `https://www.instagram.com/oauth/authorize` com o Instagram App ID, redirect URI exato, `response_type=code`, escopos mínimos e `state`.
4. O callback valida e consome o `state` antes de aceitar o código. Erros ou cancelamento não criam conexão.
5. O Worker troca o código em `https://api.instagram.com/oauth/access_token` usando o App Secret exclusivamente no servidor.
6. O Worker troca o token curto por token longo em `https://graph.instagram.com/access_token`; tokens longos têm validade indicada pela Meta de aproximadamente 60 dias.
7. O Worker consulta a identidade da conta autorizada, valida as permissões concedidas e armazena o token cifrado no servidor, nunca no navegador, HTML, logs ou resposta da API.
8. O painel mostra conta, permissões e vencimento sem revelar token. Deve existir desconexão/revogação e tratamento de token expirado.
9. Uma rotina agendada monitora vencimento e tenta refresh somente quando elegível; falhas geram alerta, sem repetir chamadas indefinidamente.

## Segurança obrigatória

- App Secret e chave de criptografia somente em secrets do Cloudflare Worker.
- Nunca enviar segredo ou token ao cliente, logs, GitHub, mensagens ou parâmetros de URL.
- Callback HTTPS exato cadastrado no Meta App Dashboard.
- `state` imprevisível, curto, de uso único, vinculado ao proprietário e protegido contra CSRF/replay.
- Validar origem, método, sessão e expiração; limitar tentativas.
- Não aceitar tokens enviados pelo navegador nem IDs/permissões forjados pelo usuário.
- Não publicar automaticamente na primeira conexão. A publicação exige conexão válida, permissão concedida e aprovação explícita do conteúdo/agendamento pelo proprietário.
- Não armazenar mídia privada sem necessidade. Para publicação, a Meta exige mídia acessível publicamente durante a tentativa; avaliar hospedagem temporária segura antes de habilitar essa etapa.

## Acesso e revisão da Meta

- Para uso apenas na conta empresarial própria, a documentação indica Standard Access e que App Review não é necessário.
- Para atender contas profissionais de outras empresas como provedor de tecnologia, Advanced Access e App Review são necessários.
- O aplicativo precisa ter o produto Instagram e as configurações de Business Login concluídas no Meta App Dashboard.
- O usuário deverá criar/configurar o aplicativo e concluir qualquer verificação exigida pela Meta. Credenciais nunca devem ser enviadas pelo chat.

## Etapas de entrega

1. Configuração do produto e URI de callback no Meta App Dashboard.
2. Implementar estado OAuth de uso único e callback no Worker.
3. Implementar troca/refresh de token, criptografia em repouso e desconexão.
4. Adicionar UI de conectar/estado/desconectar.
5. Testes de segurança e implantação.
6. Conectar a conta profissional do Mundo Útil com autorização explícita.
7. Teste de publicação controlado, somente após revisão humana do conteúdo.

## Limites da primeira versão

Instagram Login não fornece acesso à API de anúncios nem marcação de produtos. A publicação de mídia usa os endpoints de criação de contêiner e `media_publish`; mídia precisa estar hospedada em URL pública acessível pela Meta. Nenhuma publicação será habilitada antes de testar autorização, permissões, armazenamento de token e fluxo de aprovação.
