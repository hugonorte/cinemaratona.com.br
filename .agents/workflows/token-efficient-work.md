# Workflow: Token-Efficient Work

Este workflow é OBRIGATÓRIO para garantir eficiência de tokens.

## 1. Descoberta Focada

Use `grep_search` para encontrar o que precisa em vez de navegar nos diretórios ou abrir arquivos inteiros.
Exemplos de buscas úteis:
- Encontrar Resolvers GraphQL: `grep_search (Pattern: "function __invoke", Path: "app/GraphQL/")`
- Encontrar Models: `grep_search (Pattern: "class .* extends Model", Path: "app/Models/")`
- Encontrar testes: `grep_search (Pattern: "public function test_", Path: "tests/")`

## 2. Leitura Parcial

Quando abrir um arquivo, use os argumentos `StartLine` e `EndLine` na tool `view_file`.
Se você achou o que precisava na linha 45, leia de 30 a 60.

## 3. Modificações Cirúrgicas

Use `replace_file_content` ou `multi_replace_file_content` indicando exatamente o bloco de código que vai mudar. Não gere milhares de linhas de código que não mudaram.

## 4. Testes e Validação

Em um projeto Laravel, rode os testes isolando apenas a classe ou método que você alterou para não inundar o terminal com logs desnecessários.
```bash
php artisan test --filter NomeDoTeste
```

## 5. Resumo da Tarefa (Artefato)

Se a tarefa for longa e tiver várias etapas, atualize o artefato `task.md` para manter controle do que foi feito e do que falta fazer. Isso evita que você perca o contexto na conversa.
