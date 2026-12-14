# Regras de Negócio - Cinemaratona

Este documento detalha as regras de negócio centrais do projeto Cinemaratona. Qualquer funcionalidade desenvolvida deve respeitar estas diretrizes.

## 1. Visão Geral da Plataforma
A Cinemaratona é uma rede social focada no compartilhamento de filmes assistidos. O objetivo é permitir que os usuários mantenham um diário dos filmes que assistiram, podendo optar por compartilhar com seus amigos ou manter apenas como registro privado.

## 2. Entidades Principais e Regras

### 2.1 Filmes (Movies)
- Representam os filmes disponíveis no catálogo (podem ser importados de uma API externa como TMDB ou cadastrados).
- Devem possuir título, sinopse, capa (poster), ano de lançamento, etc.

### 2.2 Usuários (Users)
- Usuários devem se autenticar para interagir com a plataforma.
- Podem ter "Amigos" (relacionamento bidirecional).
- O feed de um usuário é composto pelas atividades de filmes assistidos (com visibilidade pública ou 'apenas amigos') dos seus amigos.

### 2.3 Registro de Filmes Assistidos (Watch / Rating / Review)
Quando um usuário marca um filme como assistido, as seguintes regras se aplicam rigorosamente:

1. **Nota (Rating) é Obrigatória:** 
   - O usuário deve obrigatoriamente atribuir uma nota ao filme. A escala de notas deve ser de 1 a 5 (podendo aceitar meias estrelas, dependendo da definição de UI).
   
2. **Review (Avaliação em texto) é Opcional:**
   - O usuário pode escrever um texto sobre o filme, mas o campo não é obrigatório para registrar a atividade.

3. **Controle de Privacidade (Visibility):**
   - **Privado:** Apenas o próprio usuário pode ver o filme na sua lista. Não aparece no feed de ninguém.
   - **Amigos:** Apenas amigos confirmados podem ver a atividade no feed.
   - **Público:** Qualquer pessoa pode ver a atividade no perfil do usuário.

## 3. Comportamentos do Sistema

### 3.1 Feed
- O feed não deve exibir atividades marcadas como "Privado".
- A ordenação do feed deve ser cronológica, do mais recente para o mais antigo.

### 3.2 Relacionamento de Amizade
- Pode exigir um pedido e uma aprovação (Solicitação de Amizade pendente/aceita).
