---
trigger: always_on
---

# Premissas Obrigatórias de Desenvolvimento e Manutenção

As premissas abaixo são **obrigatórias** em todo e qualquer desenvolvimento, correção de bug ou manutenção neste projeto, sem exceção:

1. **TDD rigorosamente:**
   - Toda nova funcionalidade, ajuste de comportamento ou correção de bug deve seguir o ciclo **Red → Green → Refactor**: escrever primeiro o(s) teste(s) que falham, executar para confirmar a falha, implementar o código mínimo necessário para fazer os testes passarem e reexecutar a suíte de testes.
   - Nunca entregar alteração de comportamento sem testes automatizados correspondentes passando.

2. **Seguir rigorosamente o padrão de código já existente:**
   - Respeitar a estrutura, nomenclatura, assinaturas, organização de arquivos, estilo de tipagem, tratamento de erros e convenções já adotadas em classes, métodos, funções, middlewares, resolvers, serviços, scripts e testes do código legado/existente.
   - Antes de criar ou alterar código, consultar exemplos equivalentes já prontos no projeto e reproduzir o mesmo padrão.

3. **Não fazer refatorações não solicitadas:**
   - Alterar estritamente o necessário para atender ao pedido atual.
   - Não renomear, reorganizar, reformatar ou reescrever arquivos, módulos, assinaturas ou trechos de código não relacionados à tarefa, salvo quando explicitamente solicitado pelo usuário.
