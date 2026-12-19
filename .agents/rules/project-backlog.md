---
trigger: always_on
---

# Backlog Local do Projeto

Este projeto mantém um arquivo de backlog **estritamente local** (fora do controle de versão) em:
- `.agents/backlog.local.md` (caminho absoluto: `/mnt/sda2/sandbox/cinemaratona/site/.agents/backlog.local.md`)

## Regras de Uso para Qualquer Sessão de Agente

1. **Descoberta automática:** sempre que o usuário pedir para ver, consultar, priorizar, adicionar, editar, atualizar status ou remover tarefas do backlog, leia e opere diretamente sobre `.agents/backlog.local.md`.
2. **Nunca enviar ao GitHub:** `.agents/backlog.local.md` está listado em `.gitignore` e **jamais** deve ser adicionado ao Git (`git add -f` é proibido).
3. **Formato padronizado:** ao criar novas tarefas, siga a numeração sequencial `[BL-00X]`, incluindo **Status** (`[ ]` Pendente, `[~]` Em andamento, `[x]` Concluído), **Prioridade**, **Criado em**, **Contexto**, **Escopo sugerido** e **Critérios de aceite**. Ao concluir uma tarefa, mova-a para a seção `## Tarefas Concluídas` com a data de conclusão.
